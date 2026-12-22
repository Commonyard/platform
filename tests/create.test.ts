import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { protectedChanges } from '../core/pull.ts';
import { readProject, slugOf } from '../core/project.ts';
import { readTasks } from '../core/tasks.ts';
import { t } from '../app/texts/fr.ts';
import type { Database } from '../db/database.ts';
import { findManaged, invitePerson, listPeople, saveProject, setBlocked, setRunning } from '../db/manage.ts';
import { findProject, myPast, myWork } from '../db/reading.ts';
import { reserve } from '../db/reservations.ts';
import { PretendGithub } from '../github/pretend.ts';
import { continueCreation, startingFiles } from '../worker/create.ts';
import { round } from '../worker/follow.ts';
import { emptyDatabase, person, project } from './helpers.ts';

let db: Database;
let github: PretendGithub;
let owner: number;
before(async () => { db = await emptyDatabase(); owner = await person(db, 'Responsable'); });
after(() => db.close());
beforeEach(() => { github = new PretendGithub(); });

let n = 0;
async function saved() {
  const slug = `nouveau-${++n}`;
  assert.equal(await saveProject(db, owner, { name: 'Nouveau', slug, purpose: 'Pour essayer.', rules: '- Reste simple.' }, null), true);
  const id = (await findManaged(db, slug))!.id;
  return { id, slug, repo: `Commonyard/${slug}`, go: () => continueCreation(db, github, id, 'Commonyard', 'https://site.example/') };
}

test('U11 I01 a new project is created, protected, then opened', async () => {
  const { slug, repo, go } = await saved();
  assert.equal(await findProject(db, slug), null);
  assert.deepEqual(await go(), { ok: true });
  assert.ok(await findProject(db, slug));
  const { files, checks } = github.repos.get(repo)!;
  assert.deepEqual([...files.keys()].sort(), ['.claude/skills/assembler/SKILL.md', '.claude/skills/decouper-en-taches/SKILL.md', '.claude/skills/faire-une-tache/SKILL.md',
    '.claude/skills/preparer-le-projet/SKILL.md', '.claude/skills/relire-un-travail/SKILL.md',
    '.github/workflows/check.yml', '.gitignore', 'CLAUDE.md', 'PROJET.md', 'README.md', 'checks/run.mjs']);
  assert.match(files.get('CLAUDE.md')!, /- Reste simple\.\n$/);
  assert.match(files.get('README.md')!, new RegExp(`https://site.example/projets/${slug}\\)`));
  assert.ok(![...files.values()].some((text) => /\{\{\w+\}\}/.test(text)));
  assert.deepEqual(checks, ['check']);
  assert.deepEqual(await go(), { ok: true }); // nothing left to do
});

test('U11 I01 stopped at any step, it continues with the same repository', async () => {
  const quiet = console.error;
  console.error = () => {};
  for (const step of ['ensureRepo', 'writeFiles', 'protect', 'isProtected'] as const) {
    const { slug, repo, go } = await saved();
    github.failAt = step;
    assert.deepEqual(await go(), { ok: false, why: 'failed' }, step);
    assert.equal(await findProject(db, slug), null, `${step}: must not be open`);
    const id = github.repos.get(repo)?.id;
    github.failAt = null;
    assert.deepEqual(await go(), { ok: true }, step);
    if (id) assert.equal(github.repos.get(repo)!.id, id);
  }
  console.error = quiet;
});

test('a repository that belongs to something else is left alone', async () => {
  const { slug, repo, go } = await saved();
  github.repos.set(repo, { id: 1, description: 'Autre chose', files: new Map(), checks: [] });
  assert.deepEqual(await go(), { ok: false, why: 'taken' });
  assert.equal(github.repos.get(repo)!.files.size, 0);
  assert.equal((await findManaged(db, slug))?.state, 'creating');
  assert.equal(await saveProject(db, owner, { name: 'Copie', slug, purpose: 'x', rules: '' }, null), false);
});

test('what is written in the form never reaches a program', async () => {
  const files = await startingFiles({ name: '{{rules}} $& `x`', slug: 'x', purpose: '${{ secrets.X }}', rules: '{{name}}' }, 'https://s.example');
  for (const { path, text } of files) if (!path.endsWith('.md')) assert.ok(!text.includes('secrets') && !text.includes('`x`'), path);
  // Every file that judges the work is protected.
  assert.deepEqual(files.map((f) => f.path).filter((p) => !protectedChanges(files).includes(p)), ['README.md', '.gitignore']);
});

test('Claude can find and read every skill of a new project', async () => {
  const files = await startingFiles({ name: 'Essai', slug: 'essai', purpose: 'Pour essayer.', rules: '' }, 'https://s.example');
  const skills = files.filter((f) => f.path.startsWith('.claude/skills/'));
  assert.equal(skills.length, 5);
  for (const { path, text } of skills) {
    const [, name, description] = /^---\nname: ([a-z-]+)\ndescription: (.+)\n---\n/.exec(text) ?? [];
    assert.equal(path, `.claude/skills/${name}/SKILL.md`);
    assert.ok(description && description.length <= 1024, path);
    assert.ok(!/[:#]\s/.test(description), `${path}: this would break the header`);
  }
  // A skill named in a text exists.
  for (const { path, text } of files) {
    for (const [, name] of text.matchAll(/skill `([a-z-]+)`/g)) assert.ok(skills.some((s) => s.path.includes(`/${name}/`)), `${path}: ${name}`);
  }
});

test('the first task of a project can be added as it is', () => {
  const read = readTasks(t.manage.firstTask);
  assert.ok(read.ok && read.tasks.length === 1);
});

test('project names', () => {
  assert.equal(slugOf("Paris en 3D : l'été !"), 'paris-en-3d-l-ete');
  assert.equal(slugOf('日本'), '');
  assert.ok(!slugOf(`${'a'.repeat(59)} b`).endsWith('-'));
  assert.equal(readProject({ name: 'Un', slug: '', purpose: 'Deux', rules: null }).ok, true);
  assert.deepEqual(readProject({ name: '', slug: '', purpose: '', rules: 'x'.repeat(5001) }), { ok: false, problems: ['name', 'slug', 'purpose', 'rules'] });
});

test('people are invited, get access when they take a task, and lose it when blocked', async () => {
  const [nadia, place] = [await person(db), await project(db)];
  await db.query('update people set invited_at = null where id = $1', [nadia]);
  assert.deepEqual(await reserve(db, nadia, place.tasks[0]!), { ok: false, why: 'not_invited' });
  assert.equal((await listPeople(db))[0]?.id, nadia); // first in the list: she is waiting
  await invitePerson(db, owner, nadia);
  assert.ok((await reserve(db, nadia, place.tasks[0]!)).ok);
  await round(db, github);
  const [key] = [...github.members.keys()];
  assert.ok(key?.startsWith(place.repo));
  assert.equal((await myWork(db, nadia))[0]?.access, 'pending');
  github.members.set(key!, 'joined');
  await round(db, github);
  assert.equal((await myWork(db, nadia))[0]?.access, 'joined');

  await setBlocked(db, owner, nadia, true);
  assert.equal((await myPast(db, nadia))[0]?.reason, 'stopped');
  assert.deepEqual(await reserve(db, nadia, place.tasks[1]!), { ok: false, why: 'not_allowed' });
  await round(db, github);
  assert.equal(github.members.size, 0);
  await setBlocked(db, owner, nadia, false);
  assert.ok((await reserve(db, nadia, place.tasks[1]!)).ok);
});

test('I13 a stopped project frees its tasks and disappears', async () => {
  const [nadia, place] = [await person(db), await project(db)];
  const slug = place.repo.split('/')[1]!;
  await reserve(db, nadia, place.tasks[0]!);
  await setRunning(db, owner, place.id, false);
  assert.equal((await myPast(db, nadia))[0]?.reason, 'stopped');
  assert.equal(await findProject(db, slug), null);
  await setRunning(db, owner, place.id, true);
  assert.equal((await findProject(db, slug))?.free, 5);
});

test('the starting checks of a project work', () => {
  const folder = mkdtempSync(join(tmpdir(), 'commonyard-'));
  const add = (path: string, content: string | Buffer) => { mkdirSync(dirname(join(folder, path)), { recursive: true }); writeFileSync(join(folder, path), content); };
  const run = () => spawnSync(process.execPath, ['project-template/checks/run.mjs', folder], { encoding: 'utf8' });
  try {
    add('src/a.js', 'ok');
    assert.equal(run().status, 0);
    symlinkSync('/etc/hostname', join(folder, 'src/link'));
    assert.match(run().stdout, /src.link : seuls les fichiers normaux/);
    rmSync(join(folder, 'src/link'));
    add('src/big', Buffer.alloc(6 * 1024 * 1024));
    assert.equal(run().status, 1);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
