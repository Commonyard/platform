import { createSign } from 'node:crypto';
import type { Github, RemotePull } from './client.ts';
import { forEveryone, ONLY_COMMONYARD, onlyCommonyard, WITHOUT_EXCEPTION, type Ruleset } from './rules.ts';
import { readFromZip } from './unzip.ts';

export type AppKey = { appId: string; privateKey: string; organization: string; api?: string };

const PER_PAGE = 100;
const MAX_PAGES = 30; // GitHub never lists more than 3000 files
const MAX_PICTURE = 10_000_000;

type ApiPull = {
  id: number; number: number; state: string; body: string | null; created_at: string; updated_at: string; merged_at: string | null;
  user: { id: number } | null; head: { sha: string }; base: { ref: string; repo: { id: number } };
};
type ApiRun = { id: number; name: string; status: string; conclusion: string | null; app: { id: number } | null };

const toPull = (p: ApiPull): RemotePull => ({
  id: p.id, number: p.number, headSha: p.head.sha, open: p.state === 'open', merged: p.merged_at !== null, createdAt: new Date(p.created_at),
  repoId: p.base.repo.id, base: p.base.ref, authorId: p.user?.id ?? 0, description: p.body,
});

class GithubError extends Error {
  status: number;
  constructor(status: number, path: string) {
    super(`GitHub answered ${status} to ${path.split('?')[0]}`);
    this.status = status;
  }
}

/** Talks to GitHub as the Commonyard app. */
export function githubApp({ appId, privateKey, organization, api = 'https://api.github.com' }: AppKey): Github {
  let access: { token: string; until: number } | null = null;
  let installationId: number | null = null;

  async function send(token: string, path: string, init: RequestInit = {}): Promise<Response> {
    const response = await fetch(api + path, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
      headers: {
        accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'commonyard',
        authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) throw new GithubError(response.status, path);
    return response;
  }
  const call = async <T>(token: string, path: string, init?: RequestInit) => await (await send(token, path, init)).json() as T;

  function appToken(): string {
    const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const text = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iat: now - 60, exp: now + 540, iss: appId })}`;
    return `${text}.${createSign('RSA-SHA256').update(text).sign(privateKey, 'base64url')}`;
  }

  /** Asks for an access that can do this and nothing more. */
  async function askAccess(permissions: Record<string, 'read' | 'write'>, repo?: string) {
    installationId ??= (await call<{ id: number }>(appToken(), `/orgs/${organization}/installation`)).id;
    const fresh = await call<{ token: string; expires_at: string }>(appToken(), `/app/installations/${installationId}/access_tokens`, {
      method: 'POST',
      body: JSON.stringify({ permissions, ...(repo && { repositories: [repo.split('/')[1]] }) }),
    });
    return { token: fresh.token, until: Date.parse(fresh.expires_at) };
  }
  /** The access used all the time only allows reading. */
  async function token(): Promise<string> {
    // An access lasts one hour. Renew it five minutes early.
    if (!access || access.until - Date.now() < 5 * 60 * 1000) {
      access = await askAccess({ pull_requests: 'read', checks: 'read', actions: 'read', contents: 'read' });
    }
    return access.token;
  }
  const read = async <T>(path: string) => call<T>(await token(), path);

  /** For creating, setting up and inviting only. */
  const admin = (repo?: string) => askAccess({ administration: 'write' }, repo).then((a) => a.token);
  const status = async (request: Promise<Response>) => {
    try {
      return (await request).status;
    } catch (error) {
      if (error instanceof GithubError) return error.status;
      throw error;
    }
  };
  const json = (method: string, body: object): RequestInit => ({ method, body: JSON.stringify(body) });

  return {
    async pullsSince(repo, since) {
      const found: RemotePull[] = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const list = await read<ApiPull[]>(`/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=${PER_PAGE}&page=${page}`);
        for (const p of list) {
          if (since && Date.parse(p.updated_at) < since.getTime()) return found;
          found.push(toPull(p));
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
    pull: async (repo, pullNumber) => toPull(await read<ApiPull>(`/repos/${repo}/pulls/${pullNumber}`)),
    async picture(repo, sha) {
      const { workflow_runs: runs } = await read<{ workflow_runs: { id: number }[] }>(
        `/repos/${repo}/actions/runs?head_sha=${sha}&event=pull_request&per_page=10`);
      for (const { id } of runs) {
        const { artifacts } = await read<{ artifacts: { id: number; size_in_bytes: number; expired: boolean }[] }>(
          `/repos/${repo}/actions/runs/${id}/artifacts?name=picture&per_page=1`);
        const [found] = artifacts;
        if (!found || found.expired || found.size_in_bytes > MAX_PICTURE) continue;
        const zip = Buffer.from(await (await send(await token(), `/repos/${repo}/actions/artifacts/${found.id}/zip`)).arrayBuffer());
        return readFromZip(zip, 'picture.png', MAX_PICTURE);
      }
      return null;
    },
    async merge(repo, pullNumber, sha) {
      const { token: writer } = await askAccess({ contents: 'write', pull_requests: 'write' }, repo);
      try {
        await call(writer, `/repos/${repo}/pulls/${pullNumber}/merge`, { method: 'PUT', body: JSON.stringify({ sha }) });
        return { ok: true };
      } catch (error) {
        // 409: a new version arrived. 405: conflict, or a rule of the repository says no.
        if (error instanceof GithubError && error.status === 409) return { ok: false, why: 'changed' };
        if (error instanceof GithubError && error.status === 405) return { ok: false, why: 'refused' };
        throw error;
      }
    },
    async invite(repo, login) {
      // 201: an invitation was sent. 204: this person already has access.
      const response = await send(await admin(repo), `/repos/${repo}/collaborators/${encodeURIComponent(login)}`, json('PUT', { permission: 'push' }));
      return response.status === 204 ? 'joined' : 'pending';
    },
    async hasJoined(repo, login) {
      const answer = await status(send(await admin(repo), `/repos/${repo}/collaborators/${encodeURIComponent(login)}`));
      if (answer !== 204 && answer !== 404) throw new GithubError(answer, `/repos/${repo}/collaborators`);
      return answer === 204;
    },
    async remove(repo, login) {
      const key = await admin(repo);
      const invitations = await call<{ id: number; invitee: { login: string } | null }[]>(key, `/repos/${repo}/invitations?per_page=${PER_PAGE}`);
      for (const { id, invitee } of invitations) {
        if (invitee?.login.toLowerCase() === login.toLowerCase()) await send(key, `/repos/${repo}/invitations/${id}`, { method: 'DELETE' });
      }
      const answer = await status(send(key, `/repos/${repo}/collaborators/${encodeURIComponent(login)}`, { method: 'DELETE' }));
      if (answer !== 204 && answer !== 404) throw new GithubError(answer, `/repos/${repo}/collaborators`);
    },

    async ensureRepo(repo, description, mark) {
      const key = await admin();
      const find = async () => {
        try {
          return await call<{ id: number; description: string | null }>(key, `/repos/${repo}`);
        } catch (error) {
          if (error instanceof GithubError && error.status === 404) return null;
          throw error;
        }
      };
      let found = await find();
      if (!found) {
        const [owner, name] = repo.split('/');
        const answer = await status(send(key, `/orgs/${owner}/repos`, json('POST', {
          name, description: `${description} [${mark}]`, private: false, auto_init: true, license_template: 'agpl-3.0',
          has_wiki: false, has_projects: false, delete_branch_on_merge: true,
        })));
        // 422: someone created it a moment before. Look again.
        if (answer !== 201 && answer !== 422) throw new GithubError(answer, `/orgs/${owner}/repos`);
        found = await find();
      }
      return found?.description?.endsWith(`[${mark}]`) ? found.id : null;
    },
    async writeFiles(repo, files) {
      const { token: writer } = await askAccess({ contents: 'write', workflows: 'write' }, repo);
      for (const { path, text } of files) {
        const address = `/repos/${repo}/contents/${path}`;
        const content = Buffer.from(text).toString('base64');
        let sha: string | undefined;
        try {
          const now = await call<{ sha: string; content: string }>(writer, `${address}?ref=main`);
          if (now.content.replace(/\s/g, '') === content) continue;
          sha = now.sha;
        } catch (error) {
          if (!(error instanceof GithubError && error.status === 404)) throw error;
        }
        await send(writer, address, json('PUT', { message: `Add ${path}`, content, branch: 'main', sha }));
      }
    },
    async protect(repo, checks) {
      const key = await admin(repo);
      // Automations only read, unless a file of the project says otherwise.
      await send(key, `/repos/${repo}/actions/permissions/workflow`, json('PUT', { default_workflow_permissions: 'read', can_approve_pull_request_reviews: false }));
      const existing = await call<{ id: number; name: string }[]>(key, `/repos/${repo}/rulesets?includes_parents=false`);
      for (const wanted of [onlyCommonyard(Number(appId)), forEveryone(checks)]) {
        const same = existing.find((r) => r.name === wanted.name);
        await send(key, `/repos/${repo}/rulesets${same ? `/${same.id}` : ''}`, json(same ? 'PUT' : 'POST', wanted));
      }
    },
    async isProtected(repo, checks) {
      const key = await admin(repo);
      const list = await call<{ id: number; name: string }[]>(key, `/repos/${repo}/rulesets?includes_parents=false`);
      const read = async (name: string) => {
        const found = list.find((r) => r.name === name);
        return found ? call<Ruleset>(key, `/repos/${repo}/rulesets/${found.id}`) : null;
      };
      const [only, everyone] = [await read(ONLY_COMMONYARD), await read(WITHOUT_EXCEPTION)];
      const covers = (r: Ruleset | null, types: string[]) => r?.enforcement === 'active' && r.conditions.ref_name.include.includes('~DEFAULT_BRANCH')
        && r.conditions.ref_name.exclude.length === 0 && types.every((type) => r.rules.some((rule) => rule.type === type));
      const required = everyone?.rules.find((r) => r.type === 'required_status_checks')?.parameters?.required_status_checks as { context: string }[] | undefined;
      return Boolean(covers(only, ['update']) && covers(everyone, ['deletion', 'non_fast_forward', 'pull_request', 'required_status_checks'])
        && only!.bypass_actors.length === 1 && only!.bypass_actors[0]!.actor_id === Number(appId) && only!.bypass_actors[0]!.bypass_mode === 'pull_request'
        && everyone!.bypass_actors.length === 0 && checks.every((c) => required?.some((r) => r.context === c)));
    },
    async closePull(repo, pullNumber) {
      const { token: writer } = await askAccess({ pull_requests: 'write' }, repo);
      await call(writer, `/repos/${repo}/pulls/${pullNumber}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed' }) });
    },
  };
}
