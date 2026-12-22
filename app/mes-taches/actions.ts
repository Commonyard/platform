'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { codeLine } from '../../core/code.ts';
import { findProject, findTask, myWork } from '../../db/reading.ts';
import { expireAll, giveBack, reserve } from '../../db/reservations.ts';
import { round } from '../../worker/follow.ts';
import { allowed, database, demo } from '../server.ts';
import { github as readGithub, pretendGithub } from '../settings.ts';
import { updateMembers } from '../../worker/members.ts';

const PAGE = '/mes-taches';

export async function takeTask(form: FormData): Promise<void> {
  const db = await database();
  const project = await findProject(db, String(form.get('projet')));
  const number = Number(form.get('numero'));
  const task = project && Number.isSafeInteger(number) ? await findTask(db, project.id, number) : null;
  if (!project || !task) redirect('/#projets');
  const page = `/projets/${project.slug}/taches/${task.number}`;
  const person = await allowed('reserve_task', page);
  // Someone's time may have just ended, a few seconds before the next round.
  await expireAll(db);
  const answer = await reserve(db, person.id, task.id);
  if (answer.ok) {
    // Prepare their access now. If GitHub is slow, the next round will do it.
    const github = await readGithub();
    const { rows: [repo] } = await db.query<{ id: number; repo_name: string }>('select id, repo_name from projects where id = $1', [project.id]);
    if (github && repo) await updateMembers(db, github, repo).catch((error: Error) => console.error('access:', error.message));
  }
  revalidatePath('/', 'layout');
  redirect(answer.ok ? PAGE : `${page}?refus=${answer.why}`);
}

export async function giveTaskBack(form: FormData): Promise<void> {
  const person = await allowed('cancel_own_work', PAGE);
  const id = Number(form.get('reservation'));
  if (Number.isSafeInteger(id)) await giveBack(await database(), person.id, id);
  revalidatePath('/', 'layout');
}

/** On a developer's computer only: does what Claude and the checks would do on GitHub. */
export async function pretend(form: FormData): Promise<void> {
  if (demo !== 'local') return;
  const person = await allowed('see_own_work', PAGE);
  const [db, github] = await Promise.all([database(), pretendGithub()]);
  const work = (await myWork(db, person.id)).find((w) => String(w.id) === form.get('reservation'));
  if (!work) return;
  const { rows: [ids] } = await db.query<{ repo: number; author: number }>(
    'select p.repo_id as repo, h.github_id as author from projects p, people h where p.slug = $1 and h.id = $2', [work.project.slug, person.id]);
  const pull = github.pulls.find((p) => p.repo === work.project.repository && p.number === work.pullNumber);
  switch (form.get('action')) {
    case 'send': github.open(work.project.repository, { repoId: ids!.repo, authorId: ids!.author, description: codeLine(work.code) }); break;
    case 'pass': if (pull) github.finish(pull, 'success'); break;
    case 'fail': if (pull) github.finish(pull, 'failure'); break;
    case 'touch': if (pull) github.push(pull, [{ path: 'CLAUDE.md' }]); break;
    case 'fix': if (pull) github.push(pull, [{ path: 'src/work.js' }]); break;
  }
  await round(db, github);
  revalidatePath('/', 'layout');
}
