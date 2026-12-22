import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { codeLine } from '../core/code.ts';
import { TIME_TO_START } from '../core/reservation.ts';
import type { Database } from '../db/database.ts';
import { myPast, myWork } from '../db/reading.ts';
import { giveBack, reserve } from '../db/reservations.ts';
import { PretendGithub } from '../github/pretend.ts';
import { round } from '../worker/follow.ts';
import { emptyDatabase, person, project } from './helpers.ts';

let db: Database;
let github: PretendGithub;
before(async () => { db = await emptyDatabase(); });
after(() => db.close());
beforeEach(() => { github = new PretendGithub(); });

const at = (hours: number) => new Date(Date.now() + hours * 60 * 60 * 1000);
async function start(taskIndex = 0) {
  const [who, place] = [await person(db), await project(db)];
  const githubId = (await db.query<{ github_id: number }>('select github_id from people where id = $1', [who])).rows[0]!.github_id;
  const answer = await reserve(db, who, place.tasks[taskIndex]!);
  assert.ok(answer.ok);
  const { code, id } = answer.reservation;
  const send = (change: object = {}, now?: Date) =>
    github.open(place.repo, { repoId: place.repoId, authorId: githubId, description: `Fait.\n\n${codeLine(code)}`, ...change }, now);
  const state = async () => (await myWork(db, who))[0]?.state ?? (await myPast(db, who))[0]?.reason;
  return { who, place, code, id, githubId, send, state };
}

test('from the pull request to the review', async () => {
  const { send, state, who } = await start();
  await round(db, github);
  assert.equal(await state(), 'reserved');
  const pull = send();
  await round(db, github);
  assert.equal(await state(), 'checking');
  assert.equal((await myWork(db, who))[0]?.pullNumber, pull.number);
  github.finish(pull, 'success');
  await round(db, github);
  assert.equal(await state(), 'review');
  await round(db, github); // once more: nothing moves
  assert.equal(await state(), 'review');
});

test('failed checks, then a corrected version', async () => {
  const { send, state, who } = await start();
  const pull = send();
  github.finish(pull, 'failure');
  await round(db, github);
  assert.equal(await state(), 'correction');
  assert.deepEqual((await myWork(db, who))[0]?.problems, [{ kind: 'check', name: 'check' }]);
  github.push(pull);
  await round(db, github);
  assert.equal(await state(), 'checking');
  assert.deepEqual((await myWork(db, who))[0]?.problems, []);
  github.finish(pull, 'success');
  await round(db, github);
  assert.equal(await state(), 'review');
  // Code changed after everything passed: start again.
  github.push(pull);
  await round(db, github);
  assert.equal(await state(), 'checking');
});

test('I09 touching the files that judge the work is refused, even when checks are green', async () => {
  const { send, state, who } = await start();
  const pull = send({ files: [{ path: 'src/a.js' }, { path: '.github/workflows/check.yml' }] });
  github.finish(pull, 'success');
  await round(db, github);
  assert.equal(await state(), 'correction');
  assert.deepEqual((await myWork(db, who))[0]?.problems, [{ kind: 'protected', name: '.github/workflows/check.yml' }]);
});

test("someone else's pull request, another branch or another repository is ignored", async () => {
  const { send, state, place, githubId } = await start();
  const other = await start();
  send({ authorId: other.githubId });
  send({ base: 'autre' });
  send({ repoId: place.repoId + 1000 });
  send({ description: 'sans code' });
  send({ open: false });
  // The right code and author, but in another project.
  github.open(other.place.repo, { repoId: other.place.repoId, authorId: githubId, description: send({ base: 'x' }).description });
  await round(db, github);
  assert.equal(await state(), 'reserved');
});

test('only the first pull request counts, and closing it frees the task', async () => {
  const { send, state, who } = await start();
  const first = send();
  await round(db, github);
  send();
  await round(db, github);
  assert.equal((await myWork(db, who))[0]?.pullNumber, first.number);
  Object.assign(first, { open: false, updatedAt: new Date() });
  await round(db, github);
  assert.equal(await state(), 'cancelled');
});

test('a task given back, taken again, with the same pull request', async () => {
  const { send, state, who, id, place } = await start();
  const pull = send();
  await round(db, github);
  await giveBack(db, who, id);
  const again = await reserve(db, who, place.tasks[0]!);
  assert.ok(again.ok);
  await round(db, github);
  assert.equal(await state(), 'reserved'); // the old code no longer counts
  Object.assign(pull, { description: codeLine(again.reservation.code), updatedAt: new Date() });
  await round(db, github);
  assert.equal(await state(), 'checking');
});

test('I06 work sent in time but seen late still counts', async () => {
  const { send, state } = await start();
  await round(db, github, at(5));
  assert.equal(await state(), 'expired');
  const pull = send({}, at(3));
  pull.updatedAt = at(5);
  await round(db, github, at(5.1));
  assert.equal(await state(), 'checking');
});

test('I06 but not when it was sent too late, or when someone else has the task', async () => {
  const late = await start();
  await round(db, github, at(5));
  late.send({}, at(4.5));
  await round(db, github, at(5.1));
  assert.equal(await late.state(), 'expired');

  const taken = await start();
  await round(db, github, at(5));
  assert.ok((await reserve(db, await person(db), taken.place.tasks[0]!, at(5))).ok);
  taken.send({}, at(3)).updatedAt = at(5);
  await round(db, github, at(5.1));
  assert.equal(await taken.state(), 'expired');
});

test('I08 when GitHub is down nobody loses a task, and the site catches up', async () => {
  const { send, state } = await start();
  send({}, at(TIME_TO_START / 3_600_000 - 1));
  github.broken = true;
  const complain = console.error;
  console.error = () => {};
  await round(db, github, at(6));
  console.error = complain;
  assert.equal(await state(), 'reserved');
  github.broken = false;
  await round(db, github, at(6));
  assert.equal(await state(), 'checking');
});

test('people only give back their own task', async () => {
  const { who, id, state } = await start();
  assert.equal(await giveBack(db, await person(db), id), false);
  assert.equal(await state(), 'reserved');
  assert.equal(await giveBack(db, who, id), true);
  assert.equal(await state(), 'cancelled');
  assert.equal(await giveBack(db, who, id), false);
});
