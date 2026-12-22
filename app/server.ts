import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { may, type Action } from '../core/rights.ts';
import { readSession, type Account } from '../db/people.ts';
import type { GithubApp } from '../github/sign-in.ts';
import { database, demo } from './settings.ts';

export { database, demo };

export const siteUrl = () => {
  const url = process.env.SITE_URL ?? (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000');
  if (!url) throw new Error('SITE_URL is missing');
  return new URL(url);
};
const secure = () => siteUrl().protocol === 'https:';

export function githubApp(): GithubApp | null {
  if (demo === 'public') return null;
  const { GITHUB_CLIENT_ID: clientId, GITHUB_CLIENT_SECRET: clientSecret } = process.env;
  return clientId && clientSecret ? { clientId, clientSecret } : null;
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
  if (!may(person, action)) redirect(person.blocked ? '/compte' : '/'); // the account page says it is blocked
  return person;
}
