'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { readTasks } from '../../core/tasks.ts';
import { addTasks } from '../../db/projects.ts';
import { findManaged, invitePerson, setBlocked, setRunning } from '../../db/manage.ts';
import { findProposal, launch } from '../../db/proposals.ts';
import { answerWork, approve, findReview, readMessage } from '../../db/review.ts';
import { finishAccepting, type Accepted } from '../../worker/accept.ts';
import { continueCreation } from '../../worker/create.ts';
import { removeAccessSoon } from '../keep-up.ts';
import { allowed, database, siteUrl } from '../server.ts';
import { github as readGithub, organization } from '../settings.ts';
import { t } from '../texts/fr.ts';

// Every action checks the role again: hiding a button is not enough.
const HOME = '/gestion';
const number = (value: unknown) => (/^[1-9]\d{0,14}$/.test(String(value)) ? Number(value) : 0);

export async function acceptWork(form: FormData): Promise<void> {
  const owner = await allowed('judge_work', HOME);
  const [db, github] = await Promise.all([database(), readGithub()]);
  const id = number(form.get('id'));
  let result: Accepted | 'failed' = await approve(db, owner.id, id, String(form.get('version')));
  if (result === 'done') {
    try {
      result = github ? await finishAccepting(db, github, id) : 'failed';
    } catch (error) {
      console.error('accepting:', (error as Error).message);
      result = 'failed'; // the next look at GitHub will finish
    }
  }
  revalidatePath('/', 'layout');
  redirect(result === 'done' ? `${HOME}?fait` : `${HOME}/contributions/${id}?suite=${result}`);
}

export async function replyToWork(form: FormData): Promise<void> {
  const owner = await allowed('judge_work', HOME);
  const [db, github] = await Promise.all([database(), readGithub()]);
  const id = number(form.get('id'));
  const message = readMessage(form.get('message'));
  if (!message) redirect(`${HOME}/contributions/${id}?suite=message`);
  const decision = form.get('decision') === 'refused' ? 'refused' : 'correction_asked';
  const work = await findReview(db, id);
  const result = await answerWork(db, owner.id, id, String(form.get('version')), decision, message);
  if (result === 'done' && decision === 'refused' && work && github) {
    await github.closePull(work.repository, work.pullNumber).catch((error: Error) => console.error('closing:', error.message));
  }
  revalidatePath('/', 'layout');
  redirect(result === 'done' ? `${HOME}?fait` : `${HOME}/contributions/${id}?suite=${result}`);
}

export async function launchProject(form: FormData): Promise<void> {
  const slug = String(form.get('projet'));
  const owner = await allowed('create_project', `/projets/${encodeURIComponent(slug)}`);
  const db = await database();
  const proposal = await findProposal(db, slug);
  if (!proposal || !await launch(db, owner.id, proposal.id, String(form.get('version')))) redirect(`/projets/${encodeURIComponent(slug)}?suite=change`);
  redirect(await goOn(proposal.slug));
}

export async function continueProject(form: FormData): Promise<void> {
  await allowed('create_project', `${HOME}/projets`);
  redirect(await goOn(String(form.get('projet'))));
}

async function goOn(slug: string): Promise<string> {
  const [db, github] = await Promise.all([database(), readGithub()]);
  const project = await findManaged(db, slug);
  if (!project) return `${HOME}/projets`;
  const result = github ? await continueCreation(db, github, project.id, organization(), siteUrl().href) : { ok: false, why: 'failed' } as const;
  revalidatePath('/', 'layout');
  return `${HOME}/projets/${slug}${result.ok ? '' : `?suite=${result.why}`}`;
}

export async function runProject(form: FormData): Promise<void> {
  const owner = await allowed('stop_project', `${HOME}/projets`);
  await setRunning(await database(), owner.id, number(form.get('id')), form.get('marche') === 'oui');
  revalidatePath('/', 'layout');
}

export type TasksResult = { ok: boolean; messages: string[]; text: string } | null;

export async function importTasks(_: TasksResult, form: FormData): Promise<TasksResult> {
  const owner = await allowed('import_tasks', `${HOME}/projets`);
  const text = String(form.get('taches') ?? '');
  const db = await database();
  const project = await findManaged(db, String(form.get('projet')));
  const read = readTasks(text);
  if (!project) return { ok: false, messages: [], text };
  if (!read.ok) return { ok: false, messages: read.problems.slice(0, 10), text };
  const answer = await addTasks(db, project.id, owner.id, read.tasks);
  if (!answer.ok) return { ok: false, messages: [t.manage.numberUsed], text };
  revalidatePath('/', 'layout');
  return { ok: true, messages: [t.manage.tasksAdded(answer.added)], text: '' };
}

export async function changePerson(form: FormData): Promise<void> {
  const owner = await allowed('block_person', `${HOME}/personnes`);
  const [db, id] = [await database(), number(form.get('id'))];
  switch (form.get('action')) {
    case 'invite': await invitePerson(db, owner.id, id); break;
    case 'block': await setBlocked(db, owner.id, id, true); removeAccessSoon(); break;
    case 'unblock': await setBlocked(db, owner.id, id, false); break;
  }
  revalidatePath('/', 'layout');
}
