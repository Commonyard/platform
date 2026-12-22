import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { GithubAccount } from '../db/people.ts';

export type GithubApp = {
  clientId: string;
  clientSecret: string;
  site?: string; // replaced by a simulated GitHub in tests
  api?: string;
};
export type Attempt = { state: string; verifier: string };

const WEB = 'https://github.com';
const API = 'https://api.github.com';

/** Address where the person agrees to sign in. `attempt` must stay in their browser until they come back. */
export function startSignIn(app: GithubApp, returnTo: string): { address: string; attempt: Attempt } {
  const attempt = { state: randomBytes(24).toString('base64url'), verifier: randomBytes(32).toString('base64url') };
  const url = new URL('/login/oauth/authorize', app.site ?? WEB);
  url.search = new URLSearchParams({
    client_id: app.clientId,
    redirect_uri: returnTo,
    state: attempt.state,
    code_challenge: createHash('sha256').update(attempt.verifier).digest('base64url'),
    code_challenge_method: 'S256',
  }).toString();
  return { address: url.href, attempt };
}

/** True if the person comes back from the sign-in they started in this browser. */
export function sameAttempt(attempt: Attempt, state: string | null): boolean {
  const a = Buffer.from(attempt.state);
  const b = Buffer.from(state ?? '');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Asks GitHub who this is, then gives the access back: we only need the identity. */
export async function finishSignIn(app: GithubApp, code: string, attempt: Attempt, returnTo: string): Promise<GithubAccount> {
  const ask = async (url: string, init: RequestInit) => {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000), cache: 'no-store' });
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    return response;
  };
  const api = app.api ?? API;
  const answer = await (await ask(`${app.site ?? WEB}/login/oauth/access_token`, {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: app.clientId, client_secret: app.clientSecret, code, redirect_uri: returnTo, code_verifier: attempt.verifier,
    }),
  })).json() as { access_token?: unknown };
  // GitHub reports a refused code with status 200 and no token.
  if (typeof answer.access_token !== 'string') throw new Error('GitHub refused the code');
  const token = answer.access_token;
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'commonyard' };
  try {
    const user = await (await ask(`${api}/user`, { headers: { ...headers, authorization: `Bearer ${token}` } })).json() as Record<string, unknown>;
    if (!Number.isSafeInteger(user.id) || typeof user.login !== 'string' || !user.login) throw new Error('GitHub sent an unexpected answer');
    return { id: user.id as number, login: user.login };
  } finally {
    const basic = Buffer.from(`${app.clientId}:${app.clientSecret}`).toString('base64');
    await ask(`${api}/applications/${app.clientId}/token`, {
      method: 'DELETE',
      headers: { ...headers, authorization: `Basic ${basic}`, 'content-type': 'application/json' },
      body: JSON.stringify({ access_token: token }),
    }).catch((error: Error) => console.error('could not give the GitHub access back:', error.message));
  }
}

/** Only pages of this site. Anything else goes to the home page. */
export function safeReturn(path: unknown): string {
  if (typeof path !== 'string' || !/^\/(?![/\\])[^\\\p{Cc}]*$/u.test(path)) return '/';
  const url = new URL(path, 'http://site.invalid');
  return url.host === 'site.invalid' && !url.pathname.startsWith('//') ? url.pathname + url.search : '/';
}
