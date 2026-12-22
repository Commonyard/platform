'use server';

import { redirect } from 'next/navigation';
import { openSession, signIn } from '../../db/people.ts';
import { SAMPLE_OWNER, SAMPLE_PEOPLE } from '../../db/samples.ts';
import { safeReturn } from '../../github/sign-in.ts';
import { database, demo, writeCookie } from '../server.ts';

/** Only exists on a developer's computer, with invented people. */
export async function enterAsSample(form: FormData): Promise<void> {
  const sample = SAMPLE_PEOPLE.find((p) => String(p.id) === form.get('personne'));
  if (demo !== 'local' || !sample) redirect('/connexion');
  const db = await database();
  const { personId } = await signIn(db, sample, SAMPLE_OWNER);
  const { token, expiresAt } = await openSession(db, personId);
  await writeCookie('session', token, expiresAt);
  redirect(safeReturn(form.get('retour')));
}
