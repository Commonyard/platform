import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { safeReturn, startSignIn } from '../../../github/sign-in.ts';
import { githubApp, siteUrl, writeCookie } from '../../server.ts';

export async function GET(request: NextRequest) {
  const app = githubApp();
  if (!app) redirect('/connexion');
  const { address, attempt } = startSignIn(app, new URL('/connexion/retour', siteUrl()).href);
  const back = safeReturn(request.nextUrl.searchParams.get('retour'));
  await writeCookie('connexion', JSON.stringify({ ...attempt, back }), new Date(Date.now() + 10 * 60 * 1000));
  redirect(address);
}
