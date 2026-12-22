import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Database } from '../db/database.ts';
import { closeSession, deleteAccount, openSession, readName, readSession, rename, signIn } from '../db/people.ts';
import { invitePerson } from '../db/manage.ts';
import { findPerson, findProject, findTask, latestAccepted, listProjects, listTasks } from '../db/reading.ts';
import { applyEvent, reserve } from '../db/reservations.ts';
import { findProposal, listProposals } from '../db/proposals.ts';
import { addSamples, SAMPLE_PEOPLE } from '../db/samples.ts';
import { emptyDatabase, project } from './helpers.ts';

let db: Database;
before(async () => { db = await emptyDatabase(); });
after(() => db.close());
const OWNER = 900;
const enter = async (id: number, login = `compte${id}`) => {
  const { personId, isNew } = await signIn(db, { id, login }, OWNER);
  return { personId, isNew, ...(await openSession(db, personId)) };
};

test('I04 signing in twice gives the same person, and keeps the chosen name', async () => {
  const first = await enter(101, 'nadia-dev');
  assert.equal(first.isNew, true);
  await rename(db, first.personId, 'Nadia');
  const again = await enter(101, 'nadia-nouveau');
  assert.deepEqual([again.personId, again.isNew], [first.personId, false]);
  assert.deepEqual(await readSession(db, again.token),
    { id: first.personId, role: 'contributor', blocked: false, displayName: 'Nadia', githubLogin: 'nadia-nouveau' });
});

test('the person in charge is recognised by their GitHub number', async () => {
  assert.equal((await readSession(db, (await enter(OWNER)).token))?.role, 'owner');
  // Same login, other account: not the owner.
  assert.equal((await readSession(db, (await enter(901, `compte${OWNER}`)).token))?.role, 'contributor');
});

test('sessions end, and the token itself is never stored', async () => {
  const { token, expiresAt } = await enter(102);
  assert.equal(await readSession(db, `${token}x`), null);
  assert.equal(await readSession(db, token, expiresAt), null);
  assert.ok(!JSON.stringify((await db.query('select * from sessions')).rows).includes(token));
  await closeSession(db, token);
  assert.equal(await readSession(db, token), null);
});

test('U12 names', () => {
  assert.equal(readName('  Zoé \n  B. '), 'Zoé B.');
  assert.equal(readName('<b>Tom</b>'), '<b>Tom</b>'); // plain text: the pages show it as it is
  assert.equal(readName('é'.repeat(40))?.length, 40);
  for (const wrong of ['', '   ', 'x'.repeat(41), 'a\u202Eb', 'a\u0000b', null, 12]) assert.equal(readName(wrong), null, JSON.stringify(wrong));
});

test('U13 a deleted account leaves its work and nothing else', async () => {
  const { id: projectId, tasks } = await project(db);
  const { personId, token } = await enter(103, 'secret-login');
  await rename(db, personId, 'Prénom Unique');
  assert.deepEqual(await reserve(db, personId, tasks[0]!), { ok: false, why: 'not_invited' });
  await invitePerson(db, personId, personId);
  const done = await reserve(db, personId, tasks[0]!);
  assert.ok(done.ok);
  for (const event of ['pull_received', 'checks_passed', 'accepted'] as const) {
    await db.transaction((sql) => applyEvent(sql, done.reservation.id, event, null));
  }
  assert.ok((await reserve(db, personId, tasks[1]!)).ok);
  assert.equal((await findPerson(db, personId))?.work.length, 1);

  await deleteAccount(db, personId);
  assert.equal(await readSession(db, token), null);
  assert.equal(await findPerson(db, personId), null);
  assert.deepEqual((await listTasks(db, projectId)).slice(0, 2).map((t) => t.state), ['accepted', 'free']);
  assert.equal((await latestAccepted(db, projectId))[0]?.person.name, 'Compte supprimé');
  for (const table of ['people', 'sessions', 'reservations', 'journal', 'blocked_accounts']) {
    const text = JSON.stringify((await db.query(`select * from ${table}`)).rows);
    assert.ok(!text.includes('Prénom Unique') && !text.includes('secret-login'), table);
  }
  const back = await enter(103, 'secret-login');
  assert.deepEqual([back.isNew, back.personId === personId], [true, false]);
});

test('a blocked person cannot come back with a new account', async () => {
  const { personId } = await enter(104);
  await db.query('update people set blocked_at = now() where id = $1', [personId]);
  await deleteAccount(db, personId);
  const { token } = await enter(104);
  assert.equal((await readSession(db, token))?.blocked, true);
});

test('I03 only open projects are public', async () => {
  const { id } = await project(db, 2);
  const slug = (await db.query<{ slug: string }>('select slug from projects where id = $1', [id])).rows[0]!.slug;
  assert.deepEqual(await findProject(db, slug), { id, slug, name: 'Projet', purpose: 'Essai', hasCover: false, total: 2, accepted: 0, free: 2, active: 0 });
  assert.equal((await findTask(db, id, 1))?.holder, null);
  assert.equal(await findTask(db, id, 99), null);
  await db.query(`update projects set state = 'paused' where id = $1`, [id]);
  assert.equal(await findProject(db, slug), null);
  assert.ok((await listProjects(db)).every((p) => p.id !== id));
});

test('the sample projects follow the same rules as real ones', async () => {
  const samples = await emptyDatabase();
  try {
    await addSamples(samples);
    const projects = await listProjects(samples);
    assert.equal(projects.length, 3);
    const [proposal, ...others] = await listProposals(samples);
    assert.ok(proposal && others.length === 0 && (await findProposal(samples, proposal.slug))?.doc);
    for (const p of projects) {
      assert.ok(p.hasCover && p.accepted > 0 && p.active > 0 && p.free > 0);
      assert.equal(p.accepted + p.active + p.free, p.total);
    }
    assert.equal((await signIn(samples, SAMPLE_PEOPLE[0]!, null)).isNew, false);
  } finally {
    await samples.close();
  }
});
