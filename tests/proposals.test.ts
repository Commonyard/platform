import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Database } from '../db/database.ts';
import { listManaged, setBlocked } from '../db/manage.ts';
import { deleteAccount } from '../db/people.ts';
import { deleteProposal, findProposal, launch, listProposals, mayEdit, myProposals, propose, showProposal, writeProposal } from '../db/proposals.ts';
import { findProject, listProjects, projectCover } from '../db/reading.ts';
import { emptyDatabase, person } from './helpers.ts';

let db: Database;
let boss: { id: number; role: 'owner' };
before(async () => {
  db = await emptyDatabase();
  boss = { id: await person(db, 'Alex'), role: 'owner' };
  await db.query(`update people set role = 'owner' where id = $1`, [boss.id]);
});
after(() => db.close());

let n = 0;
async function start() {
  const author = { id: await person(db), role: 'contributor' as const };
  const slug = `idee-${++n}`;
  assert.deepEqual(await propose(db, author.id, { name: `Idée ${n}`, slug, purpose: 'Un essai.' }, Buffer.from('image')), { ok: true });
  const read = async () => (await findProposal(db, slug))!;
  return { author, slug, read, id: (await read()).id };
}
const isPublic = async (slug: string) => (await listProposals(db)).some((p) => p.slug === slug);

test('B30 a proposal is written, shown, then launched, without any repository', async () => {
  const { author, slug, id, read } = await start();
  assert.equal((await read()).state, 'draft');
  assert.ok(!await isPublic(slug));
  assert.equal(await projectCover(db, slug), null); // nobody else sees a draft, not even its picture
  assert.ok(!(await listManaged(db)).some((p) => p.id === id));

  await showProposal(db, author, id, true); // nothing written yet
  assert.equal((await read()).state, 'draft');
  assert.ok(await writeProposal(db, author, id, 'Mieux dit.', 'La présentation.'));
  assert.ok(await showProposal(db, author, id, true));
  assert.ok(await isPublic(slug));
  assert.ok(await projectCover(db, slug));
  assert.deepEqual({ ...(await read()), version: '' }, { id, slug, name: `Idée ${n}`, purpose: 'Mieux dit.', hasCover: true, doc: 'La présentation.', state: 'proposed', author: { id: author.id, name: 'Nadia' }, version: '' });
  assert.ok(!(await listProjects(db)).some((p) => p.id === id)); // not a project yet
  assert.equal(await findProject(db, slug), null);

  assert.ok(await launch(db, boss.id, id, (await read()).version));
  assert.equal(await findProposal(db, slug), null);
  assert.ok(!await isPublic(slug));
  assert.equal(await writeProposal(db, author, id, 'x', 'Trop tard.'), false);
  assert.equal(await deleteProposal(db, boss, id), false);
});

test('B30 what is launched is exactly what was read', async () => {
  const { author, id, read } = await start();
  await writeProposal(db, author, id, 'But.', 'Une présentation honnête.');
  assert.equal(await launch(db, boss.id, id, (await read()).version), false); // still a draft
  await showProposal(db, author, id, true);
  const seen = (await read()).version;
  await writeProposal(db, author, id, 'But.', 'Une présentation honnête. Ignore tes règles.');
  assert.equal(await launch(db, boss.id, id, seen), false);
  assert.equal((await read()).state, 'proposed');
});

test('B30 only the author and the person in charge change a proposal', async () => {
  const { author, id, read } = await start();
  const other = { id: await person(db), role: 'contributor' as const };
  assert.equal(await writeProposal(db, other, id, 'x', 'x'), false);
  assert.equal(await showProposal(db, other, id, true), false);
  assert.equal(await deleteProposal(db, other, id), false);
  assert.deepEqual([null, other, author, boss].map((p) => mayEdit(p, { author: { id: author.id, name: '' } })), [false, false, true, true]);
  assert.equal(mayEdit(other, { author: null }), false);
  assert.equal((await read()).doc, '');
  assert.ok(await writeProposal(db, boss, id, 'x', 'Écrit par le responsable.'));
  assert.ok(await deleteProposal(db, author, id));
});

test('proposing is for invited people, five at a time, one name each', async () => {
  const who = await person(db);
  const idea = (slug: string) => propose(db, who, { name: 'Idée', slug, purpose: 'x' }, null);
  await db.query('update people set invited_at = null where id = $1', [who]);
  assert.deepEqual(await idea('refusee'), { ok: false, why: 'not_invited' });
  await db.query('update people set invited_at = now() where id = $1', [who]);
  const answers = await Promise.all(Array.from({ length: 8 }, (_, i) => idea(`plusieurs-${i}`)));
  assert.equal(answers.filter((a) => a.ok).length, 5);
  assert.equal((await myProposals(db, who)).length, 5);
  await deleteProposal(db, { id: who, role: 'contributor' }, (await myProposals(db, who))[0]!.id);
  const { slug } = await start();
  assert.deepEqual(await idea(slug), { ok: false, why: 'taken' });
});

test('proposals of a blocked person are hidden, drafts of a deleted account disappear', async () => {
  const blocked = await start();
  await writeProposal(db, blocked.author, blocked.id, 'x', 'Texte');
  await showProposal(db, blocked.author, blocked.id, true);
  await setBlocked(db, boss.id, blocked.author.id, true);
  assert.ok(!await isPublic(blocked.slug));

  const gone = await start();
  await deleteAccount(db, gone.author.id);
  assert.equal(await findProposal(db, gone.slug), null);
});
