import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { after, before, beforeEach, test } from 'node:test';
import sharp from 'sharp';
import { codeLine } from '../core/code.ts';
import type { Database } from '../db/database.ts';
import { myPast, myWork } from '../db/reading.ts';
import { answerWork, approve, findReview, listToReview, readMessage, taskPicture } from '../db/review.ts';
import { reserve } from '../db/reservations.ts';
import { PretendGithub } from '../github/pretend.ts';
import { readFromZip } from '../github/unzip.ts';
import { finishAccepting } from '../worker/accept.ts';
import { round } from '../worker/follow.ts';
import { cleanPicture } from '../worker/picture.ts';
import { emptyDatabase, person, project } from './helpers.ts';

let db: Database;
let github: PretendGithub;
let owner: number;
before(async () => { db = await emptyDatabase(); owner = await person(db, 'Responsable'); });
after(() => db.close());
beforeEach(() => { github = new PretendGithub(); });

/** A task whose work waits for a review. */
async function waiting() {
  const [who, place] = [await person(db), await project(db)];
  const githubId = (await db.query<{ github_id: number }>('select github_id from people where id = $1', [who])).rows[0]!.github_id;
  const answer = await reserve(db, who, place.tasks[0]!);
  assert.ok(answer.ok);
  const { id, code } = answer.reservation;
  const pull = github.open(place.repo, { repoId: place.repoId, authorId: githubId, description: codeLine(code) });
  github.finish(pull, 'success');
  await round(db, github);
  const state = async () => (await myWork(db, who))[0]?.state ?? (await myPast(db, who))[0]?.reason;
  assert.equal(await state(), 'review');
  return { who, id, pull, state, place, sha: pull.headSha };
}
const later = (minutes: number) => new Date(Date.now() + minutes * 60_000);

test('accepting adds the work to the project', async () => {
  const { id, pull, state, sha } = await waiting();
  assert.ok((await listToReview(db)).some((w) => w.id === id));
  assert.equal(await approve(db, owner, id, sha), 'done');
  assert.equal(await finishAccepting(db, github, id), 'done');
  assert.equal(pull.merged, true);
  assert.equal(await state(), 'accepted');
  assert.equal(await findReview(db, id), null);
  assert.equal(await finishAccepting(db, github, id), 'gone');
  await round(db, github);
  assert.equal(await state(), 'accepted');
});

test('the person in charge may change the rules of a project, and whoever reviews sees it', async () => {
  const send = async (files: { path: string }[], role: 'owner' | 'contributor') => {
    const [who, place] = [await person(db), await project(db)];
    const { github_id: authorId } = (await db.query<{ github_id: number }>('update people set role = $2 where id = $1 returning github_id', [who, role])).rows[0]!;
    const answer = await reserve(db, who, place.tasks[0]!);
    assert.ok(answer.ok);
    const pull = github.open(place.repo, { repoId: place.repoId, authorId, description: codeLine(answer.reservation.code), files });
    github.finish(pull, 'success');
    await round(db, github);
    return { id: answer.reservation.id, pull, state: (await myWork(db, who))[0]?.state };
  };
  const rules = [{ path: 'PROJECT.md' }, { path: 'checks/project.mjs' }, { path: '.claude/skills/construire/SKILL.md' }, { path: 'src/a.js' }];
  const mine = await send(rules, 'owner');
  assert.equal(mine.state, 'review');
  assert.deepEqual((await findReview(db, mine.id))?.rules, ['PROJECT.md', 'checks/project.mjs', '.claude/skills/construire/SKILL.md']);
  assert.equal(await approve(db, owner, mine.id, mine.pull.headSha), 'done');
  assert.equal(await finishAccepting(db, github, mine.id), 'done');

  assert.equal((await send(rules, 'contributor')).state, 'correction');
  assert.equal((await send([{ path: '.github/workflows/check.yml' }], 'owner')).state, 'correction');
  assert.deepEqual((await findReview(db, (await send([{ path: 'src/a.js' }], 'owner')).id))?.rules, []);
});

test('I11 a version nobody looked at is never accepted', async () => {
  const seen = await waiting();
  github.push(seen.pull);
  await round(db, github);
  assert.equal(await approve(db, owner, seen.id, seen.sha), 'gone'); // back to the checks

  // The code changes between the decision and the end.
  const quick = await waiting();
  assert.equal(await approve(db, owner, quick.id, quick.sha), 'done');
  github.push(quick.pull);
  assert.equal(await finishAccepting(db, github, quick.id), 'changed');
  assert.equal(quick.pull.merged, false);
  await round(db, github);
  assert.equal(await quick.state(), 'checking');
});

test('I11 GitHub is read again just before accepting', async () => {
  const red = await waiting();
  github.finish(red.pull, 'failure'); // the checks ran again and failed
  await approve(db, owner, red.id, red.sha);
  assert.equal(await finishAccepting(db, github, red.id), 'not_ready');

  const clash = await waiting();
  github.conflict = true;
  await approve(db, owner, clash.id, clash.sha);
  assert.equal(await finishAccepting(db, github, clash.id), 'conflict');
  assert.equal(await clash.state(), 'review');
  assert.equal((await findReview(db, clash.id))?.accepting, false);
});

test('I11 stopped in the middle, the next round finishes', async () => {
  const before = await waiting();
  await approve(db, owner, before.id, before.sha);
  await round(db, github, later(2)); // never merged: done now
  assert.equal(await before.state(), 'accepted');

  const between = await waiting();
  await approve(db, owner, between.id, between.sha);
  await github.merge(between.place.repo, between.pull.number, between.sha); // merged, but not written down
  await round(db, github, later(2));
  assert.equal(await between.state(), 'accepted');
});

test('asking for a correction, or refusing, always says why', async () => {
  const { id, sha, state, who, pull } = await waiting();
  assert.equal(await answerWork(db, owner, id, 'autre-version', 'refused', 'Non'), 'changed');
  assert.equal(await answerWork(db, owner, id, sha, 'correction_asked', 'Ajoute des arbres.'), 'done');
  assert.equal(await state(), 'correction');
  assert.equal((await myWork(db, who))[0]?.message, 'Ajoute des arbres.');
  github.push(pull);
  github.finish(pull, 'success');
  await round(db, github);
  assert.equal((await myWork(db, who))[0]?.message, null);
  assert.equal(await answerWork(db, owner, id, pull.headSha, 'refused', 'Hors sujet.'), 'done');
  assert.deepEqual((await myPast(db, who)).map((p) => [p.reason, p.message]), [['refused', 'Hors sujet.']]);
  assert.equal(await answerWork(db, owner, id, pull.headSha, 'refused', 'Encore'), 'gone');
  assert.equal(readMessage('  '), null);
  assert.equal(readMessage('x'.repeat(1001)), null);
});

const picture = () => sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#2448e0' } }).png().toBuffer();

test('I10 the picture is drawn again, and only public once accepted', async () => {
  github.image = await picture();
  const { id, sha, place } = await waiting();
  const slug = place.repo.split('/')[1]!;
  assert.equal((await findReview(db, id))?.hasPicture, true);
  assert.equal(await taskPicture(db, slug, 1), null);
  await approve(db, owner, id, sha);
  await finishAccepting(db, github, id);
  const meta = await sharp((await taskPicture(db, slug, 1))!).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height], ['webp', 1600, 800]);
});

test('U10 pictures that are not pictures', async () => {
  assert.ok(await cleanPicture(await picture()));
  for (const wrong of [Buffer.from(''), Buffer.from('<script>alert(1)</script>'), Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'),
    (await picture()).subarray(0, 60), await sharp({ create: { width: 9000, height: 9000, channels: 3, background: 'red' } }).png().toBuffer()]) {
    assert.equal(await cleanPicture(wrong), null);
  }
  // A strange picture never blocks the work.
  github.image = Buffer.from('pas une image');
  assert.equal((await findReview(db, (await waiting()).id))?.hasPicture, false);
});

function zip(name: string, content: Buffer): Buffer {
  const packed = deflateRawSync(content);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(8, 8); local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50); central.writeUInt16LE(8, 10); central.writeUInt32LE(packed.length, 20); central.writeUInt16LE(name.length, 28);
  const start = 30 + name.length + packed.length;
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 10); end.writeUInt32LE(start, 16);
  return Buffer.concat([local, Buffer.from(name), packed, central, Buffer.from(name), end]);
}

test('archives: finds the file, refuses traps', () => {
  const good = zip('picture.png', Buffer.from('bonjour'));
  assert.equal(readFromZip(good, 'picture.png', 100)?.toString(), 'bonjour');
  assert.equal(readFromZip(good, 'autre.png', 100), null);
  assert.equal(readFromZip(zip('picture.png', Buffer.alloc(5_000_000)), 'picture.png', 1000), null); // tiny file, huge content
  for (let cut = 0; cut < good.length; cut += 7) assert.equal(readFromZip(good.subarray(0, cut), 'picture.png', 100), null);
  assert.equal(readFromZip(Buffer.from('rien'), 'picture.png', 100), null);
});
