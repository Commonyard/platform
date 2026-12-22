import { createSign } from 'node:crypto';
import type { Github, RemotePull } from './client.ts';

export type AppKey = { appId: string; privateKey: string; organization: string; api?: string };

const PER_PAGE = 100;
const MAX_PAGES = 30; // GitHub never lists more than 3000 files

type ApiPull = {
  id: number; number: number; state: string; body: string | null; created_at: string; updated_at: string;
  user: { id: number } | null; head: { sha: string }; base: { ref: string; repo: { id: number } };
};
type ApiRun = { id: number; name: string; status: string; conclusion: string | null; app: { id: number } | null };

/** Reads GitHub as the Commonyard app. Its access only allows reading. */
export function githubReader({ appId, privateKey, organization, api = 'https://api.github.com' }: AppKey): Github {
  let access: { token: string; until: number } | null = null;

  async function call<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(api + path, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
      headers: {
        accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'commonyard',
        authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) throw new Error(`GitHub answered ${response.status} to ${path.split('?')[0]}`);
    return await response.json() as T;
  }

  function appToken(): string {
    const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const text = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iat: now - 60, exp: now + 540, iss: appId })}`;
    return `${text}.${createSign('RSA-SHA256').update(text).sign(privateKey, 'base64url')}`;
  }

  async function token(): Promise<string> {
    // An access lasts one hour. Renew it five minutes early.
    if (access && access.until - Date.now() > 5 * 60 * 1000) return access.token;
    const { id } = await call<{ id: number }>(appToken(), `/orgs/${organization}/installation`);
    const fresh = await call<{ token: string; expires_at: string }>(appToken(), `/app/installations/${id}/access_tokens`, {
      method: 'POST',
      body: JSON.stringify({ permissions: { pull_requests: 'read', checks: 'read' } }),
    });
    access = { token: fresh.token, until: Date.parse(fresh.expires_at) };
    return access.token;
  }
  const read = async <T>(path: string) => call<T>(await token(), path);

  return {
    async pullsSince(repo, since) {
      const found: RemotePull[] = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const list = await read<ApiPull[]>(`/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=${PER_PAGE}&page=${page}`);
        for (const p of list) {
          if (since && Date.parse(p.updated_at) < since.getTime()) return found;
          found.push({
            id: p.id, number: p.number, headSha: p.head.sha, open: p.state === 'open', createdAt: new Date(p.created_at),
            repoId: p.base.repo.id, base: p.base.ref, authorId: p.user?.id ?? 0, description: p.body,
          });
        }
        if (list.length < PER_PAGE) break;
      }
      return found;
    },
    async changedFiles(repo, pullNumber) {
      const found = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const list = await read<{ filename: string; previous_filename?: string }[]>(
          `/repos/${repo}/pulls/${pullNumber}/files?per_page=${PER_PAGE}&page=${page}`);
        found.push(...list.map((f) => ({ path: f.filename, previousPath: f.previous_filename })));
        if (list.length < PER_PAGE) return found;
      }
      return null;
    },
    async checkRuns(repo, sha) {
      const { check_runs: runs } = await read<{ check_runs: ApiRun[] }>(`/repos/${repo}/commits/${sha}/check-runs?filter=latest&per_page=${PER_PAGE}`);
      return runs.map((r) => ({ id: r.id, name: r.name, appId: r.app?.id ?? null, status: r.status, conclusion: r.conclusion }));
    },
  };
}
