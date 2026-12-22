import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { openSession, signIn } from '../../../db/people.ts';
import { finishSignIn, safeReturn, sameAttempt, type Attempt } from '../../../github/sign-in.ts';
import { clearCookie, database, githubApp, readCookie, siteUrl, writeCookie } from '../../server.ts';

export async function GET(request: NextRequest) {
  redirect(await finish(request.nextUrl.searchParams));
}

/** Returns the page to show next. */
async function finish(answer: URLSearchParams): Promise<string> {
  const app = githubApp();
  const kept = await readCookie('connexion');
  await clearCookie('connexion');
  const code = answer.get('code');
  if (!app || !kept || !code) return '/connexion?erreur';
  try {
    const { back, ...attempt } = JSON.parse(kept) as Attempt & { back: string };
    if (!sameAttempt(attempt, answer.get('state'))) return '/connexion?erreur';
    const account = await finishSignIn(app, code, attempt, new URL('/connexion/retour', siteUrl()).href);
    const db = await database();
    const { personId, isNew } = await signIn(db, account, Number(process.env.OWNER_GITHUB_ID) || null);
    const { token, expiresAt } = await openSession(db, personId);
    await writeCookie('session', token, expiresAt);
    return isNew ? '/compte?bienvenue' : safeReturn(back);
  } catch (error) {
    console.error('sign-in failed:', (error as Error).message);
    return '/connexion?erreur';
  }
}
