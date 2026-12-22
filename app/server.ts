import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { may, type Action } from '../core/rights.ts';
import { connect, migrate, type Database } from '../db/database.ts';
import { readSession, type Account } from '../db/people.ts';
import type { GithubApp } from '../github/sign-in.ts';

/** Without DATABASE_URL, on a developer's computer, the site runs with invented projects. */
export const isDemo = process.env.NODE_ENV !== 'production' && !process.env.DATABASE_URL;

export const siteUrl = () => {
  const url = process.env.SITE_URL ?? (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000');
  if (!url) throw new Error('SITE_URL is missing');
  return new URL(url);
};
const secure = () => siteUrl().protocol === 'https:';

export function githubApp(): GithubApp | null {
  const { GITHUB_CLIENT_ID: clientId, GITHUB_CLIENT_SECRET: clientSecret } = process.env;
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

async function open(): Promise<Database> {
  if (process.env.DATABASE_URL) {
    const db = connect(process.env.DATABASE_URL);
    await migrate(db);
    return db;
  }
  if (!isDemo) throw new Error('DATABASE_URL is missing');
  const [{ local }, { addSamples }] = await Promise.all([import('../db/local.ts'), import('../db/samples.ts')]);
  const db = local();
  await migrate(db);
  await addSamples(db);
  return db;
}

// Kept on globalThis: in development, this file is loaded again after each change.
const kept = globalThis as { commonyardDatabase?: Promise<Database> };
export function database(): Promise<Database> {
  return (kept.commonyardDatabase ??= open().catch((error) => {
    kept.commonyardDatabase = undefined; // try again at the next visit
    throw error;
  }));
}

// "__Host-" makes browsers refuse a cookie set by another address.
const cookieName = (name: string) => (secure() ? `__Host-${name}` : name);

export async function readCookie(name: string) {
  return (await cookies()).get(cookieName(name))?.value ?? null;
}
export async function writeCookie(name: string, value: string, expires: Date) {
  (await cookies()).set(cookieName(name), value, { httpOnly: true, secure: secure(), sameSite: 'lax', path: '/', expires });
}
export async function clearCookie(name: string) {
  await writeCookie(name, '', new Date(0));
}

/** The person visiting, or null. Read once per page. */
export const visitor = cache(async (): Promise<Account | null> => {
  const token = await readCookie('session');
  return token ? readSession(await database(), token) : null;
});

/** For pages and actions that need an account. Call it in every action: hiding a button is not enough. */
export async function allowed(action: Action, page: string): Promise<Account> {
  const person = await visitor();
  if (!person) redirect(`/connexion?retour=${encodeURIComponent(page)}`);
  if (!may(person, action)) redirect('/');
  return person;
}
