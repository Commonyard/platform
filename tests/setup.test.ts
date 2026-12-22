import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { githubApp } from '../github/app.ts';
import type { Github } from '../github/client.ts';

// A simulated GitHub that keeps what it is given, and checks which access is used.
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs1', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
type Json = Record<string, any>;
const repos: Record<string, Json> = {};
const files: Record<string, { sha: string; content: string }> = {};
const members = new Map<string, 'pending' | 'joined'>();
let rulesets: Json[] = [];
let writes = 0;
let server: Server;
let github: Github;

before(async () => {
  server = createServer(async (request, response) => {
    let text = '';
    for await (const part of request) text += part;
    const body = text ? JSON.parse(text) as Json : {};
    const path = request.url!.split('?')[0]!;
    const { method } = request;
    const answer = (status: number, data?: unknown) => response.writeHead(status).end(data === undefined ? undefined : JSON.stringify(data));
    if (path.endsWith('/installation')) return answer(200, { id: 5 });
    if (path.endsWith('/access_tokens')) return answer(201, { token: `${Object.keys(body.permissions).sort().join('+')}@${body.repositories?.[0] ?? 'all'}`, expires_at: '2099-01-01T00:00:00Z' });
    const key = request.headers.authorization!.slice(7);
    const needs = (wanted: string) => { if (key !== wanted) { answer(403, {}); return false; } return true; };
    if (path === '/orgs/Commonyard/repos') {
      if (!needs('administration@all')) return;
      repos[`Commonyard/${body.name}`] = { id: 77, description: body.description, body };
      return answer(201, {});
    }
    const [, repo, rest] = /^\/repos\/([^/]+\/[^/]+)(.*)$/.exec(path)!;
    if (!repos[repo!]) return answer(404, {});
    const name = repo!.split('/')[1]!;
    if (rest === '') return answer(200, repos[repo!]);
    if (rest!.startsWith('/contents/')) {
      if (!needs(`contents+workflows@${name}`)) return;
      const file = rest!.slice('/contents/'.length);
      if (method === 'GET') return files[file] ? answer(200, files[file]) : answer(404, {});
      if (files[file] && files[file].sha !== body.sha) return answer(409, {});
      writes++;
      files[file] = { sha: `sha${writes}`, content: `${body.content.slice(0, 60)}\n${body.content.slice(60)}` }; // GitHub cuts long lines
      return answer(200, {});
    }
    if (!needs(`administration@${name}`)) return;
    if (rest === '/actions/permissions/workflow') return answer(204);
    if (rest === '/rulesets' && method === 'GET') return answer(200, rulesets.map(({ id, name: n }) => ({ id, name: n })));
    if (rest === '/rulesets') { rulesets.push({ id: rulesets.length + 1, ...body }); return answer(201, {}); }
    const rule = /^\/rulesets\/(\d+)$/.exec(rest!);
    if (rule) {
      const at = rulesets.findIndex((r) => r.id === Number(rule[1]));
      if (method === 'PUT') rulesets[at] = { id: rulesets[at]!.id, ...body };
      return answer(200, rulesets[at]);
    }
    if (rest === '/invitations') return answer(200, [...members].filter(([, s]) => s === 'pending').map(([login], i) => ({ id: i + 1, invitee: { login } })));
    if (rest!.startsWith('/invitations/')) { members.delete('Nadia-Dev'); return answer(204); }
    const login = rest!.slice('/collaborators/'.length);
    if (method === 'PUT') { if (members.get(login) === 'joined') return answer(204); members.set(login, 'pending'); return answer(201, {}); }
    if (method === 'DELETE') return answer(members.delete(login) ? 204 : 404, members.has(login) ? undefined : {});
    return members.get(login) === 'joined' ? answer(204) : answer(404, {});
  }).listen(0, '127.0.0.1');
  await new Promise((ready) => server.once('listening', ready));
  github = githubApp({ appId: '12', privateKey, organization: 'Commonyard', api: `http://127.0.0.1:${(server.address() as AddressInfo).port}` });
});
after(() => { server.close(); });
const repo = 'Commonyard/essai';

test('creates a repository once, and recognises its own', async () => {
  assert.equal(await github.ensureRepo(repo, 'Un essai', 'commonyard:1'), 77);
  assert.deepEqual([repos[repo]!.body.private, repos[repo]!.body.license_template], [false, 'agpl-3.0']);
  assert.equal(await github.ensureRepo(repo, 'Un essai', 'commonyard:1'), 77);
  assert.equal(await github.ensureRepo(repo, 'Un essai', 'commonyard:11'), null);
});

test('writes only what changed', async () => {
  const list = [{ path: 'README.md', text: 'é'.repeat(100) }, { path: '.github/workflows/check.yml', text: 'on: pull_request' }];
  await github.writeFiles(repo, list);
  await github.writeFiles(repo, list);
  assert.equal(writes, 2);
  await github.writeFiles(repo, [{ path: 'README.md', text: 'autre' }]);
  assert.equal(writes, 3);
});

test('protects main, and notices when a rule is weakened', async () => {
  assert.equal(await github.isProtected(repo, ['check']), false);
  await github.protect(repo, ['check']);
  await github.protect(repo, ['check']);
  assert.equal(rulesets.length, 2);
  assert.equal(await github.isProtected(repo, ['check']), true);
  assert.equal(await github.isProtected(repo, ['check', 'autre']), false);
  const good = structuredClone(rulesets);
  const weaken: ((r: Json[]) => void)[] = [
    (r) => { r[0]!.enforcement = 'disabled'; },
    (r) => { r[0]!.bypass_actors.push({ actor_type: 'OrganizationAdmin', actor_id: 1, bypass_mode: 'always' }); },
    (r) => { r[1]!.bypass_actors.push({ actor_type: 'Integration', actor_id: 12, bypass_mode: 'always' }); },
    (r) => { r[1]!.rules.pop(); },
    (r) => { r[1]!.conditions.ref_name.exclude.push('refs/heads/main'); },
  ];
  for (const change of weaken) {
    rulesets = structuredClone(good);
    change(rulesets);
    assert.equal(await github.isProtected(repo, ['check']), false, change.toString());
  }
});

test('invites and removes people', async () => {
  assert.equal(await github.invite(repo, 'Nadia-Dev'), 'pending');
  assert.equal(await github.hasJoined(repo, 'Nadia-Dev'), false);
  members.set('Nadia-Dev', 'joined');
  assert.equal(await github.invite(repo, 'Nadia-Dev'), 'joined');
  assert.equal(await github.hasJoined(repo, 'Nadia-Dev'), true);
  await github.remove(repo, 'Nadia-Dev');
  members.set('Nadia-Dev', 'pending');
  await github.remove(repo, 'nadia-dev'); // GitHub ignores capitals
  assert.equal(members.size, 0);
});
