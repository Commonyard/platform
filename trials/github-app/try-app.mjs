// Temporary trial, see README.md. No dependencies.
import { createSign, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const ORG = 'Commonyard';
const API = process.env.TRIAL_API ?? 'https://api.github.com';
const PORT = 4180;
const HERE = `http://127.0.0.1:${PORT}`;
const STORE = process.env.TRIAL_STORE ?? join(homedir(), '.commonyard', 'trial-app.json');
const ACTIONS_APP = 15368; // GitHub Actions: only its result counts as a check.
const PERMISSIONS = {
  administration: 'write', contents: 'write', workflows: 'write', pull_requests: 'write', checks: 'read',
};

const load = () => { try { return JSON.parse(readFileSync(STORE, 'utf8')); } catch { return null; } };
function save(app) {
  mkdirSync(dirname(STORE), { recursive: true, mode: 0o700 });
  writeFileSync(STORE, JSON.stringify(app, null, 2), { mode: 0o600 });
}
const wait = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
const base64 = (text) => Buffer.from(text).toString('base64');

async function call(token, method, path, body) {
  const response = await fetch(API + path, {
    method,
    headers: {
      accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28',
      'user-agent': 'commonyard-trial', ...(token && { authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  return { ok: response.ok, status: response.status, data };
}
async function must(token, method, path, body) {
  const r = await call(token, method, path, body);
  if (r.ok) return r.data;
  const details = r.data?.errors ? ` ${JSON.stringify(r.data.errors)}` : '';
  throw new Error(`${method} ${path}: ${r.status} ${r.data?.message ?? ''}${details}`);
}

function appToken({ id, pem }) {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const text = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iat: now - 60, exp: now + 540, iss: String(id) })}`;
  return `${text}.${createSign('RSA-SHA256').update(text).sign(pem, 'base64url')}`;
}
async function installation(app) {
  const list = await must(appToken(app), 'GET', '/app/installations');
  return list.find((i) => i.account.login.toLowerCase() === ORG.toLowerCase());
}
const installToken = async (app, id, limits) =>
  (await must(appToken(app), 'POST', `/app/installations/${id}/access_tokens`, limits)).token;

const WORKFLOW = `name: Check
on: pull_request
permissions:
  contents: read
jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - run: "! grep -rq WRONG work"
`;
const pullRequestRule = {
  type: 'pull_request',
  parameters: {
    required_approving_review_count: 0, dismiss_stale_reviews_on_push: false, require_code_owner_review: false,
    require_last_push_approval: false, required_review_thread_resolution: false,
  },
};
const ruleset = (name, rules, bypass_actors) => ({
  name, target: 'branch', enforcement: 'active', bypass_actors, rules,
  conditions: { ref_name: { include: ['~DEFAULT_BRANCH'], exclude: [] } },
});

async function trial(app, installationId) {
  let failures = 0;
  const result = (ok, text) => { if (!ok) failures++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };

  // This key can only do repository administration, and is used for the creation alone.
  const creator = await installToken(app, installationId, { permissions: { administration: 'write' } });
  const name = `trial-${new Date().toISOString().slice(0, 10)}-${randomBytes(2).toString('hex')}`;
  const repo = await must(creator, 'POST', `/orgs/${ORG}/repos`, {
    name, description: 'Temporary trial, will be deleted.', private: false, auto_init: true, license_template: 'agpl-3.0',
  });
  save({ ...app, trials: [...(app.trials ?? []), { id: repo.id, name }] });
  result(true, `created ${repo.html_url}`);

  // From here on, the key only works on this one repository.
  const token = await installToken(app, installationId, { repository_ids: [repo.id] });
  const at = `/repos/${ORG}/${name}`;
  const put = (path, text, branch) =>
    ({ method: 'PUT', url: `${at}/contents/${path}`, body: { message: `Add ${path}`, content: base64(text), branch } });
  const send = (r) => must(token, r.method, r.url, r.body);
  const refused = async (r, text) => {
    const answer = await call(token, r.method, r.url, r.body);
    result([403, 405, 409, 422].includes(answer.status), `${text} (${answer.status} ${answer.data?.message ?? ''})`);
  };

  await send(put('work/README.md', 'Work goes here.\n', 'main'));
  await send(put('.github/workflows/check.yml', WORKFLOW, 'main'));
  result(true, 'added the starting files, including the automatic check');

  await must(token, 'POST', `${at}/rulesets`, ruleset('only-commonyard', [
    { type: 'update', parameters: { update_allows_fetch_and_merge: false } },
  ], [{ actor_type: 'Integration', actor_id: app.id, bypass_mode: 'pull_request' }]));
  await must(token, 'POST', `${at}/rulesets`, ruleset('checks-without-exception', [
    { type: 'deletion' }, { type: 'non_fast_forward' }, pullRequestRule,
    {
      type: 'required_status_checks',
      parameters: {
        strict_required_status_checks_policy: false,
        required_status_checks: [{ context: 'check', integration_id: ACTIONS_APP }],
      },
    },
  ], []));
  const active = (await must(token, 'GET', `${at}/rules/branches/main`)).map((r) => r.type).sort().join(', ');
  result(active === 'deletion, non_fast_forward, pull_request, required_status_checks, update', `rules on main: ${active}`);

  await refused(put('work/direct.txt', 'x', 'main'), 'the app cannot write to main directly');

  async function propose(branch, text) {
    const main = await must(token, 'GET', `${at}/git/ref/heads/main`);
    await must(token, 'POST', `${at}/git/refs`, { ref: `refs/heads/${branch}`, sha: main.object.sha });
    await send(put(`work/${branch}.txt`, text, branch));
    return must(token, 'POST', `${at}/pulls`, { title: branch, head: branch, base: 'main', body: 'Temporary trial.' });
  }
  const merge = (pull, sha = pull.head.sha) => ({ method: 'PUT', url: `${at}/pulls/${pull.number}/merge`, body: { sha } });
  async function check(pull) {
    for (let i = 0; i < 60; i++) {
      const { check_runs: runs } = await must(token, 'GET', `${at}/commits/${pull.head.sha}/check-runs`);
      const run = runs.find((r) => r.name === 'check');
      if (run?.status === 'completed') return run.conclusion;
      await wait(5);
    }
    return 'no result after 5 minutes';
  }

  const good = await propose('good', 'Good work.\n');
  await refused(merge(good), 'no merge before the check has finished');
  console.log('     waiting for GitHub to run the checks...');
  const bad = await propose('bad', 'WRONG\n');
  const mine = await propose('try-to-merge-me', 'Good work too.\n');

  const goodCheck = await check(good);
  result(goodCheck === 'success', `good work passes the check (${goodCheck})`);
  const badCheck = await check(bad);
  result(badCheck === 'failure', `bad work fails the check (${badCheck})`);
  await refused(merge(bad), 'no merge when the check failed');
  await refused(merge(good, bad.head.sha), 'no merge of a version nobody reviewed');
  const merged = await call(token, 'PUT', merge(good).url, merge(good).body);
  result(merged.data?.merged === true, `the app can merge good work (${merged.status} ${merged.data?.message ?? ''})`);
  const mineCheck = await check(mine);
  result(mineCheck === 'success', `the last pull request is ready for you (${mineCheck})`);

  console.log(failures ? `\n${failures} test(s) failed.` : '\nAll automatic tests passed.');
  console.log(`\nLast test, by hand: open ${mine.html_url}`);
  console.log('Try to merge it. GitHub must refuse, even though you own the organization.');
  console.log('Copy the lines above into the chat. They contain no key.');
  return failures;
}

async function clean(app) {
  const found = await installation(app);
  if (!found) throw new Error('The app is not installed, delete the trial repositories by hand.');
  const token = await installToken(app, found.id);
  for (const { id, name } of app.trials ?? []) {
    const repo = await call(token, 'GET', `/repositories/${id}`);
    if (repo.status === 404) { console.log(`already gone: ${name}`); continue; }
    // Only delete what this trial created and nobody renamed.
    if (!repo.ok || repo.data.name !== name || !name.startsWith('trial-')) { console.log(`left alone: ${name}`); continue; }
    await must(token, 'DELETE', `/repos/${ORG}/${name}`);
    console.log(`deleted: ${name}`);
  }
}

function setUp() {
  const state = randomBytes(24).toString('hex');
  const manifest = {
    name: 'Commonyard trial', url: `https://github.com/${ORG}`, public: false,
    hook_attributes: { url: 'https://example.com/unused', active: false },
    redirect_url: `${HERE}/created`, setup_url: `${HERE}/installed`, default_permissions: PERMISSIONS,
  };
  const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const page = (res, status, body) => res.writeHead(status, { 'content-type': 'text/html; charset=utf-8' })
    .end(`<!doctype html><title>Commonyard trial</title><body style="font:18px/1.5 system-ui;max-width:34em;margin:4em auto">${body}`);
  let started = false;

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, HERE);
    try {
      if (url.pathname === '/') {
        return page(res, 200, `<h1>Create the trial app</h1><p>GitHub will show you its permissions before anything is created.</p>
          <form method="post" action="https://github.com/organizations/${ORG}/settings/apps/new?state=${state}">
          <input type="hidden" name="manifest" value="${escape(JSON.stringify(manifest))}">
          <button style="font:inherit;padding:.6em 1.2em">Continue on GitHub</button></form>`);
      }
      if (url.pathname === '/created') {
        const given = Buffer.from(url.searchParams.get('state') ?? ''), expected = Buffer.from(state);
        const code = url.searchParams.get('code') ?? '';
        if (given.length !== expected.length || !timingSafeEqual(given, expected) || !/^[\w-]+$/.test(code)) {
          return page(res, 400, '<p>This link does not come from this trial. Start again from the terminal.</p>');
        }
        const app = await must(null, 'POST', `/app-manifests/${code}/conversions`);
        save({ id: app.id, pem: app.pem, page: app.html_url, trials: [] });
        console.log('App created. Now install it on Commonyard.');
        return res.writeHead(302, { location: `${app.html_url}/installations/new` }).end();
      }
      if (url.pathname === '/installed') {
        const app = load();
        const found = app && await installation(app);
        if (!found) return page(res, 400, '<p>The app is not installed on Commonyard yet.</p>');
        page(res, 200, '<h1>Installed</h1><p>The trial is running. Go back to the terminal.</p>');
        if (started) return;
        started = true;
        server.close();
        return void run(() => trial(app, found.id));
      }
      page(res, 404, '<p>Not found.</p>');
    } catch (error) {
      console.error(error.message);
      page(res, 500, '<p>Something went wrong. Look at the terminal.</p>');
    }
  });
  server.listen(PORT, '127.0.0.1', () => console.log(`Open ${HERE}`));
}

async function run(action) {
  try {
    if (await action()) process.exitCode = 1;
  } catch (error) {
    console.error(`\nStopped: ${error.message}`);
    process.exitCode = 1;
  }
}

const app = load();
if (process.argv[2] === '--clean') {
  if (app) await run(() => clean(app)); else console.log('Nothing to clean.');
} else if (app) {
  await run(async () => {
    const found = await installation(app);
    if (found) return trial(app, found.id);
    console.log(`The app exists but is not installed.\nInstall it on Commonyard, then run this command again: ${app.page}/installations/new`);
  });
} else setUp();
