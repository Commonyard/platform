import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { githubApp } from '../github/app.ts';
import type { Github } from '../github/client.ts';

const { publicKey, privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
});
let server: Server;
let github: Github;
let tokens = 0;
let asked: unknown;

const pull = (n: number) => ({
  id: 9000 + n, number: n, state: n % 2 ? 'open' : 'closed', body: null, created_at: '2027-01-01T10:00:00Z',
  updated_at: new Date(Date.UTC(2027, 0, 2) - n * 60_000).toISOString(), merged_at: n === 1 ? '2027-01-01T11:00:00Z' : null, user: n === 3 ? null : { id: 42 },
  head: { sha: `sha${n}` }, base: { ref: 'main', repo: { id: 7 } },
});

before(async () => {
  server = createServer(async (request, response) => {
    let text = '';
    for await (const part of request) text += part;
    const url = new URL(request.url!, 'http://x');
    const token = request.headers.authorization!.slice('Bearer '.length);
    const page = Number(url.searchParams.get('page') ?? 1);
    const answer = (status: number, data: unknown) => response.writeHead(status).end(JSON.stringify(data));
    if (url.pathname === '/orgs/Commonyard/installation' || url.pathname === '/app/installations/5/access_tokens') {
      const [head, body, signature] = token.split('.');
      if (!createVerify('RSA-SHA256').update(`${head}.${body}`).verify(publicKey, signature!, 'base64url')) return answer(401, {});
      if (request.method === 'GET') return answer(200, { id: 5 });
      tokens++;
      asked = JSON.parse(text);
      return answer(201, { token: 'reader', expires_at: new Date(Date.now() + 3_600_000).toISOString() });
    }
    if (token !== 'reader') return answer(401, {});
    if (url.pathname === '/repos/Commonyard/essai/pulls') {
      return answer(200, Array.from({ length: 250 }, (_, i) => pull(i + 1)).slice((page - 1) * 100, page * 100));
    }
    if (url.pathname === '/repos/Commonyard/essai/pulls/1/files') return answer(200, page === 1 ? [{ filename: 'b.js', previous_filename: 'checks/b.js' }] : []);
    if (url.pathname === '/repos/Commonyard/essai/pulls/2/files') return answer(200, Array(100).fill({ filename: 'a.js' }));
    if (url.pathname === '/repos/Commonyard/essai/commits/sha1/check-runs') {
      return answer(200, { check_runs: [{ id: 1, name: 'check', status: 'completed', conclusion: 'success', app: { id: 15368 } }] });
    }
    answer(404, {});
  }).listen(0, '127.0.0.1');
  await new Promise((ready) => server.once('listening', ready));
  github = githubApp({ appId: '1', privateKey, organization: 'Commonyard', api: `http://127.0.0.1:${(server.address() as AddressInfo).port}` });
});
after(() => { server.close(); });

test('reads every page, and stops at what it already knows', async () => {
  const all = await github.pullsSince('Commonyard/essai', null);
  assert.equal(all.length, 250);
  assert.deepEqual(all[0], { id: 9001, number: 1, headSha: 'sha1', open: true, merged: true, createdAt: new Date('2027-01-01T10:00:00Z'), repoId: 7, base: 'main', authorId: 42, description: null });
  assert.equal(all[2]?.authorId, 0); // deleted GitHub account
  assert.equal((await github.pullsSince('Commonyard/essai', new Date(Date.UTC(2027, 0, 2) - 5 * 60_000))).length, 5);
});

test('reads files and checks, with one access that only allows reading', async () => {
  assert.deepEqual(await github.changedFiles('Commonyard/essai', 1), [{ path: 'b.js', previousPath: 'checks/b.js' }]);
  assert.equal(await github.changedFiles('Commonyard/essai', 2), null);
  assert.deepEqual(await github.checkRuns('Commonyard/essai', 'sha1'), [{ id: 1, name: 'check', appId: 15368, status: 'completed', conclusion: 'success' }]);
  assert.equal(tokens, 1);
  assert.deepEqual(asked, { permissions: { pull_requests: 'read', checks: 'read', actions: 'read', contents: 'read' } });
  await assert.rejects(github.checkRuns('Commonyard/essai', 'inconnu'), /404/);
});
