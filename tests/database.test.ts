import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { TIME_TO_START } from '../core/reservation.ts';
import { migrate, type Database } from '../db/database.ts';
import { addTasks } from '../db/projects.ts';
import { applyEvent, expireAll, reserve, type Reservation } from '../db/reservations.ts';
import { emptyDatabase, person, project, server, startTwice } from './helpers.ts';

let db: Database;
before(async () => { db = await emptyDatabase(); });
after(() => db.close());

const event = (id: number, name: Parameters<typeof applyEvent>[2], now?: Date) =>
  db.transaction((sql) => applyEvent(sql, id, name, null, now));
const state = async (task: number) =>
  (await db.query<{ state: string }>('select state from task_states where task_id = $1', [task])).rows[0]!.state;
async function reserved(who: number, task: number): Promise<Reservation> {
  const answer = await reserve(db, who, task);
  assert.ok(answer.ok, JSON.stringify(answer));
  return answer.reservation;
}

test('migrations run only once', async () => assert.deepEqual(await migrate(db), []));

test('a task goes from free to accepted, and can never be taken again', async () => {
  const [nadia, tom, { tasks: [task] }] = [await person(db), await person(db, 'Tom'), await project(db)];
  assert.equal(await state(task!), 'free');
  const { id } = await reserved(nadia, task!);
  assert.equal(await state(task!), 'reserved');
  assert.deepEqual(await reserve(db, tom, task!), { ok: false, why: 'taken' });
  for (const [name, expected] of [['pull_received', 'checking'], ['checks_failed', 'correction'], ['code_changed', 'checking'],
    ['checks_passed', 'review'], ['accepted', 'accepted']] as const) {
    assert.ok(await event(id, name), name);
    assert.equal(await state(task!), expected);
  }
  assert.deepEqual(await reserve(db, tom, task!), { ok: false, why: 'taken' });
  assert.equal(await event(id, 'cancelled'), null);
  assert.equal(await state(task!), 'accepted');
});

test('an impossible event changes nothing and is noted', async () => {
  const { tasks: [task] } = await project(db);
  const { id } = await reserved(await person(db), task!);
  assert.equal(await event(id, 'accepted'), null);
  assert.equal(await state(task!), 'reserved');
  const { rows } = await db.query<{ action: string }>('select action from journal where subject = $1 order by id', [`reservation:${id}`]);
  assert.deepEqual(rows.map((r) => r.action), ['reserved', 'event_refused']);
});

test('one unstarted task, three in progress', async () => {
  const [nadia, { tasks }] = [await person(db), await project(db)];
  const first = await reserved(nadia, tasks[0]!);
  assert.deepEqual(await reserve(db, nadia, tasks[1]!), { ok: false, why: 'unfinished' });
  await event(first.id, 'pull_received');
  await event((await reserved(nadia, tasks[1]!)).id, 'pull_received');
  await event((await reserved(nadia, tasks[2]!)).id, 'pull_received');
  assert.deepEqual(await reserve(db, nadia, tasks[3]!), { ok: false, why: 'too_many' });
  await event(first.id, 'cancelled');
  await reserved(nadia, tasks[3]!);
});

test('a late task becomes free, work already sent does not expire', async () => {
  const [nadia, tom, { tasks }] = [await person(db), await person(db, 'Tom'), await project(db)];
  await reserved(nadia, tasks[0]!);
  await event((await reserved(tom, tasks[1]!)).id, 'pull_received');
  assert.equal(await expireAll(db, new Date(Date.now() + TIME_TO_START - 60_000)), 0);
  assert.ok(await expireAll(db, new Date(Date.now() + TIME_TO_START + 60_000)) >= 1);
  assert.equal(await state(tasks[0]!), 'free');
  assert.equal(await state(tasks[1]!), 'checking');
  await reserved(nadia, tasks[0]!);
});

test('blocked people and closed projects', async () => {
  const [nadia, { id, tasks }] = [await person(db), await project(db)];
  await db.query('update people set blocked_at = now() where id = $1', [nadia]);
  assert.deepEqual(await reserve(db, nadia, tasks[0]!), { ok: false, why: 'not_allowed' });
  const tom = await person(db, 'Tom');
  await db.query(`update projects set state = 'paused' where id = $1`, [id]);
  assert.deepEqual(await reserve(db, tom, tasks[0]!), { ok: false, why: 'project_closed' });
  assert.deepEqual(await reserve(db, tom, 999_999), { ok: false, why: 'unknown_task' });
});

test('U08 tasks are added all together or not at all', async () => {
  const [nadia, { id }] = [await person(db), await project(db, 1)];
  const task = (number: number) => ({ number, title: 'Rue', brief: 'Construis-la' });
  const count = async () => (await db.query<{ n: number }>('select count(*)::int as n from tasks where project_id = $1', [id])).rows[0]!.n;
  assert.deepEqual(await addTasks(db, id, nadia, [task(2), task(1)]), { ok: false, why: 'number_used' });
  assert.equal(await count(), 1);
  assert.deepEqual(await addTasks(db, id, nadia, [task(2), task(3)]), { ok: true, added: 2 });
  assert.equal(await count(), 3);
});

test('U02 the database refuses what the site must never do', async () => {
  const [nadia, { id, tasks }] = [await person(db), await project(db)];
  const { id: reservation } = await reserved(nadia, tasks[0]!);
  const refused: [string, unknown[]][] = [
    [`insert into projects (slug, name, purpose, repo_id, state) values ('pas-verifie', 'P', 'x', 987654, 'open')`, []],
    [`update projects set setup_step = 'files' where id = $1`, [id]],
    [`update reservations set status = 'checking' where id = $1`, [reservation]],
    [`update reservations set ended_at = now() where id = $1`, [reservation]],
    [`update people set deleted_at = now() where id = $1`, [nadia]],
    [`insert into contributions (reservation_id, pull_id, pull_number, head_sha, approved_sha) values ($1, 1, 1, 'a', 'b')`, [reservation]],
    [`update journal set action = 'x'`, []],
    [`delete from journal`, []],
  ];
  for (const [text, values] of refused) await assert.rejects(db.query(text, values), text);
});

// These need several connections at once, so they need a real server.
test('I05 twenty people want the same task: one gets it', { skip: !server }, async () => {
  const { tasks: [task] } = await project(db);
  const people = await Promise.all(Array.from({ length: 20 }, () => person(db)));
  const answers = await Promise.all(people.map((p) => reserve(db, p, task!)));
  assert.equal(answers.filter((a) => a.ok).length, 1);
  assert.ok(answers.every((a) => a.ok || a.why === 'taken'));
});

test('I05 one person clicks everywhere at once: one task', { skip: !server }, async () => {
  const [nadia, { tasks }] = [await person(db), await project(db)];
  const answers = await Promise.all(tasks.map((t) => reserve(db, nadia, t)));
  assert.equal(answers.filter((a) => a.ok).length, 1);
});

test('two servers starting together prepare the database once', { skip: !server }, async () => {
  const ran = await startTwice();
  assert.equal(ran.filter((files) => files.length > 0).length, 1);
  assert.equal(new Set(ran.flat()).size, ran.flat().length);
});
