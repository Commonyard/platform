import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, test } from 'node:test';
import { finishSignIn, safeReturn, sameAttempt, startSignIn, type GithubApp } from '../github/sign-in.ts';

// A simulated GitHub that checks what GitHub checks.
let server: Server;
let app: GithubApp;
let challenge = '';
let user: unknown = { id: 42, login: 'nadia-dev', email: 'never-kept@example.com' };
let calls: string[] = [];
const back = 'https://site.example/connexion/retour';

before(async () => {
  server = createServer(async (request, response) => {
    let text = '';
    for await (const part of request) text += part;
    const body = text ? JSON.parse(text) : {};
    const { authorization } = request.headers;
    calls.push(`${request.method} ${request.url}`);
    const answer = (status: number, data?: unknown) => response.writeHead(status).end(data === undefined ? '' : JSON.stringify(data));
    if (request.url === '/login/oauth/access_token') {
      const good = body.code === 'good' && body.client_secret === 'secret' && body.redirect_uri === back
        && createHash('sha256').update(body.code_verifier).digest('base64url') === challenge;
      return answer(200, good ? { access_token: 'token' } : { error: 'bad_verification_code' });
    }
    if (request.url === '/user') return authorization === 'Bearer token' ? answer(200, user) : answer(401, {});
    if (request.url === '/applications/client/token') return answer(body.access_token === 'token' && authorization?.startsWith('Basic ') ? 204 : 404);
    answer(404);
  }).listen(0, '127.0.0.1');
  await new Promise((ready) => server.once('listening', ready));
  const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  app = { clientId: 'client', clientSecret: 'secret', site: address, api: address };
});
after(() => { server.close(); });
beforeEach(() => { calls = []; });

const start = () => {
  const started = startSignIn(app, back);
  challenge = new URL(started.address).searchParams.get('code_challenge')!;
  return started;
};

test('signing in reads the identity, then gives the access back', async () => {
  const { address, attempt } = start();
  const asked = new URL(address).searchParams;
  assert.equal(asked.get('redirect_uri'), back);
  assert.equal(asked.get('scope'), null);
  assert.ok(!address.includes(attempt.verifier) && !address.includes('secret'));
  assert.deepEqual(await finishSignIn(app, 'good', attempt, back), { id: 42, login: 'nadia-dev' });
  assert.deepEqual(calls, ['POST /login/oauth/access_token', 'GET /user', 'DELETE /applications/client/token']);
});

test('a wrong code, another browser or a strange answer is refused', async () => {
  const { attempt } = start();
  await assert.rejects(finishSignIn(app, 'wrong', attempt, back));
  await assert.rejects(finishSignIn(app, 'good', { ...attempt, verifier: 'other' }, back));
  assert.equal(sameAttempt(attempt, attempt.state), true);
  for (const state of [null, '', 'x', `${attempt.state}x`]) assert.equal(sameAttempt(attempt, state), false);
  const normal = user;
  user = { id: '42', login: 'nadia-dev' };
  await assert.rejects(finishSignIn(app, 'good', attempt, back));
  assert.ok(calls.includes('DELETE /applications/client/token')); // given back even then
  user = normal;
});

test('after signing in, people stay on this site', () => {
  for (const good of ['/', '/compte', '/projets/un-projet/taches/3?a=b']) assert.equal(safeReturn(good), good);
  for (const wrong of [undefined, null, '', 'compte', 'https://evil.example', '//evil.example', '/\\evil.example', '/a\\b', '/\t/evil.example', '/x/..//evil.example', ['/a']]) {
    assert.equal(safeReturn(wrong), '/', String(wrong));
  }
});
