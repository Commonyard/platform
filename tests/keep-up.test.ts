import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import { codeLine } from '../core/code.ts';
import type { Database } from '../db/database.ts';
import { setBlocked, setRunning } from '../db/manage.ts';
import { myPast, myWork } from '../db/reading.ts';
import { reserve } from '../db/reservations.ts';
import { readBody, readMessage } from '../github/message.ts';
import { PretendGithub } from '../github/pretend.ts';
import { findDue, heard, lookAt } from '../worker/keep-up.ts';
import { updateMembers } from '../worker/members.ts';
import { emptyDatabase, person, project } from './helpers.ts';

let db: Database;
let github: PretendGithub;
before(async () => { db = await emptyDatabase(); });
after(() => db.close());
beforeEach(async () => {
  github = new PretendGithub();
  await db.query("update reservations set ended_at = now(), end_reason = 'cancelled' where ended_at is null");
  await db.query('delete from project_members');
});

const start = Date.now();
const at = (minutes: number) => new Date(start + minutes * 60_000);
async function takeOne() {
  const [who, place] = [await person(db), await project(db)];
  const answer = await reserve(db, who, place.tasks[0]!, at(0));
  assert.ok(answer.ok);
  const { github_id: authorId, github_login: login } = (await db.query<{ github_id: number; github_login: string }>('select github_id, github_login from people where id = $1', [who])).rows[0]!;
  const send = () => github.open(place.repo, { repoId: place.repoId, authorId, description: codeLine(answer.reservation.code) }, at(1));
  const state = async () => (await myWork(db, who))[0]?.state ?? (await myPast(db, who))[0]?.reason;
  return { who, place, login, send, state };
}

test('I14 only a message signed by GitHub is read', () => {
  const body = Buffer.from(JSON.stringify({ action: 'opened', repository: { id: 42 } }));
  const sign = (key: string, text = body) => `sha256=${createHmac('sha256', key).update(text).digest('hex')}`;
  assert.deepEqual(readMessage(body, sign('secret'), 'secret'), { ok: true, repoId: 42 });
  for (const wrong of [null, '', 'sha256=', sign('autre'), sign('secret').slice(0, -1), sign('secret').replace('sha256', 'sha1'), sign('secret', Buffer.from('{}'))]) {
    assert.deepEqual(readMessage(body, wrong, 'secret'), { ok: false });
  }
  for (const text of ['', 'null', '[]', '{}', '{"repository":null}', '{"repository":{"id":"42"}}', '{"repository":{"id":1.5}}', 'pas du json']) {
    assert.deepEqual(readMessage(Buffer.from(text), sign('secret', Buffer.from(text)), 'secret'), { ok: true, repoId: null });
  }
});

test('a message that is too long is dropped without reading it all', async () => {
  const stream = (count: number) => new Response('x'.repeat(count)).body;
  assert.equal((await readBody(stream(100), 100))?.length, 100);
  assert.equal(await readBody(stream(101), 100), null);
  assert.equal((await readBody(null))?.length, 0);
});

test('I14 a message moves the task of its project, and nothing else', async () => {
  const [one, other] = [await takeOne(), await takeOne()];
  one.send();
  other.send();
  await heard(db, github, 987_654_321, at(2)); // a repository we do not know
  assert.equal(await one.state(), 'reserved');
  await heard(db, github, one.place.repoId, at(2));
  assert.equal(await one.state(), 'checking');
  assert.equal(await other.state(), 'reserved');
  await heard(db, github, one.place.repoId, at(300)); // hours later: the other project was not read, so nobody loses anything there
  assert.equal(await other.state(), 'reserved');
});

test('I14 the same message twice at the same time counts once', async () => {
  const { place, send, state } = await takeOne();
  const pull = send();
  await Promise.all([heard(db, github, place.repoId, at(2)), heard(db, github, place.repoId, at(2))]);
  assert.equal(await state(), 'checking');
  github.finish(pull, 'success');
  await Promise.all([heard(db, github, place.repoId, at(3)), heard(db, github, place.repoId, at(3))]);
  assert.equal(await state(), 'review');
});

test('I14 a lost message is caught up by a visit, without asking GitHub at every visit', async () => {
  const { place, send, state } = await takeOne();
  await project(db); // nobody works there: never due
  send();
  assert.deepEqual(await findDue(db, true, at(2)), { ids: [place.id], expired: false });
  assert.deepEqual(await findDue(db, true, at(6)), { ids: [], expired: false }); // another visitor already asked
  assert.deepEqual(await findDue(db, false, at(6)), { ids: [place.id], expired: false }); // GitHub cannot call us: ask more often
  await lookAt(db, github, [place.id], at(6));
  assert.equal(await state(), 'checking');
});

test('ten visitors at once ask GitHub only once', async () => {
  const { place } = await takeOne();
  const found = await Promise.all(Array.from({ length: 10 }, () => findDue(db, true, at(2))));
  assert.deepEqual(found.flatMap((d) => d.ids), [place.id]);
});

test('when time is over, the first visit frees the task', async () => {
  const { place, state } = await takeOne();
  await findDue(db, true, at(239));
  const due = await findDue(db, true, at(241));
  assert.deepEqual(due, { ids: [place.id], expired: true });
  await lookAt(db, github, due.ids, at(241));
  assert.equal(await state(), 'expired');
  assert.deepEqual(await findDue(db, true, at(400)), { ids: [], expired: false });

  const alone = await takeOne(); // GitHub is not configured on this site
  await lookAt(db, null, [alone.place.id], at(241));
  assert.equal(await alone.state(), 'expired');
});

test('a blocked person loses access even in a stopped project, and one failure does not stop the others', async () => {
  const owner = await person(db, 'Alex');
  const [one, two] = [await takeOne(), await takeOne()];
  for (const { place } of [one, two]) await updateMembers(db, github, { id: place.id, repo_name: place.repo });
  assert.equal(github.members.size, 2);
  await setRunning(db, owner, one.place.id, false, at(1));
  for (const { who } of [one, two]) await setBlocked(db, owner, who, true, at(1));
  const due = await findDue(db, true, at(2));
  assert.deepEqual(due.ids.sort((a, b) => a - b), [one.place.id, two.place.id]);

  const remove = github.remove.bind(github);
  github.remove = async (repo, login) => { if (repo === one.place.repo) throw new Error('no answer'); await remove(repo, login); };
  const complain = console.error;
  console.error = () => {};
  await lookAt(db, github, due.ids, at(2));
  console.error = complain;
  assert.deepEqual([...github.members.keys()], [`${one.place.repo} ${one.login}`]);
  github.remove = remove;
  await lookAt(db, github, (await findDue(db, true, at(8))).ids, at(8));
  assert.equal(github.members.size, 0);
});

test('someone who just accepted the invitation does not wait long', async () => {
  const { place, login } = await takeOne();
  await updateMembers(db, github, { id: place.id, repo_name: place.repo });
  await findDue(db, true, at(1));
  github.members.set(`${place.repo} ${login}`, 'joined');
  const due = await findDue(db, true, at(1.5));
  assert.deepEqual(due, { ids: [place.id], expired: false });
  await lookAt(db, github, due.ids, at(1.5));
  assert.deepEqual((await db.query('select state from project_members')).rows, [{ state: 'joined' }]);
  assert.deepEqual((await findDue(db, true, at(3))).ids, []);
});
