'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { closeSession, deleteAccount, readName, rename } from '../../db/people.ts';
import { removeAccessSoon } from '../keep-up.ts';
import { allowed, clearCookie, database, readCookie } from '../server.ts';

export type NameResult = { ok: boolean; name: string } | null;

export async function saveName(_: NameResult, form: FormData): Promise<NameResult> {
  const person = await allowed('edit_own_account', '/compte');
  const name = readName(form.get('nom'));
  if (!name) return { ok: false, name: String(form.get('nom') ?? '').slice(0, 100) };
  await rename(await database(), person.id, name);
  revalidatePath('/', 'layout');
  return { ok: true, name };
}

export async function signOut(): Promise<void> {
  const token = await readCookie('session');
  if (token) await closeSession(await database(), token);
  await clearCookie('session');
  redirect('/');
}

export async function removeAccount(form: FormData): Promise<void> {
  const person = await allowed('delete_own_account', '/compte');
  if (form.get('confirmation') !== 'oui') redirect('/compte');
  await deleteAccount(await database(), person.id);
  removeAccessSoon();
  await clearCookie('session');
  redirect('/');
}
