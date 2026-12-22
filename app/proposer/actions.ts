'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { readDoc } from '../../core/doc.ts';
import { readProject, readPurpose, type ProjectProblem } from '../../core/project.ts';
import { deleteProposal, findProposal, mayEdit, propose, showProposal, writeProposal, type NotProposed } from '../../db/proposals.ts';
import { cleanPicture } from '../../worker/picture.ts';
import { allowed, database } from '../server.ts';

export type FormProblem = ProjectProblem | NotProposed | 'cover';
export type FormResult = { problems: FormProblem[]; values: Record<string, string> } | null;

export async function startProposal(_: FormResult, form: FormData): Promise<FormResult> {
  const person = await allowed('propose_project', '/proposer');
  const values = Object.fromEntries(['nom', 'but'].map((k) => [k, String(form.get(k) ?? '').slice(0, 1000)]));
  const answer = readProject({ name: values.nom, purpose: values.but });
  const file = form.get('image');
  const sent = file instanceof File && file.size > 0;
  const cover = sent ? await cleanPicture(Buffer.from(await file.arrayBuffer())) : null;
  const problems: FormProblem[] = [...(answer.ok ? [] : answer.problems), ...(sent && !cover ? ['cover' as const] : [])];
  if (!answer.ok || problems.length) return { problems, values };
  const saved = await propose(await database(), person.id, answer.project, cover);
  if (!saved.ok) return { problems: [saved.why], values };
  revalidatePath('/', 'layout');
  redirect(`/projets/${answer.project.slug}/cadrer`);
}

/** Finds the proposal this person may change, or sends them elsewhere. */
async function own(form: FormData) {
  const slug = String(form.get('projet'));
  const person = await allowed('propose_project', `/projets/${encodeURIComponent(slug)}/cadrer`);
  const db = await database();
  const proposal = await findProposal(db, slug);
  if (!proposal || !mayEdit(person, proposal)) redirect('/proposer');
  return { person, db, proposal, page: `/projets/${proposal.slug}` };
}

export type DocResult = { ok: boolean; purpose: string; doc: string } | null;

export async function saveDoc(_: DocResult, form: FormData): Promise<DocResult> {
  const { person, db, proposal } = await own(form);
  const [purpose, doc] = [readPurpose(form.get('but')), readDoc(form.get('presentation'))];
  if (!purpose || !doc) return { ok: false, purpose: String(form.get('but') ?? '').slice(0, 1000), doc: String(form.get('presentation') ?? '').slice(0, 50_000) };
  const ok = await writeProposal(db, person, proposal.id, purpose, doc);
  revalidatePath('/', 'layout');
  return { ok, purpose, doc };
}

export async function changeProposal(form: FormData): Promise<void> {
  const { person, db, proposal, page } = await own(form);
  const action = form.get('action');
  if (action === 'delete') await deleteProposal(db, person, proposal.id);
  else if (action === 'show' || action === 'hide') await showProposal(db, person, proposal.id, action === 'show');
  revalidatePath('/', 'layout');
  redirect(action === 'delete' ? '/proposer' : action === 'show' ? page : `${page}/cadrer`);
}
