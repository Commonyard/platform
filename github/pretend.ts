import type { ChangedFile } from '../core/pull.ts';
import type { CheckRun } from '../core/checks.ts';
import type { Github, RemotePull } from './client.ts';

type PretendPull = RemotePull & { repo: string; updatedAt: Date; files: ChangedFile[]; runs: CheckRun[] };

// Numbers are never used twice, as on the real one.
let next = 100;

/** An invented GitHub, in memory. For trying the site and for tests. */
export class PretendGithub implements Github {
  pulls: PretendPull[] = [];
  broken = false;
  conflict = false;
  image: Buffer | null = null;

  open(repo: string, pull: Pick<RemotePull, 'repoId' | 'authorId' | 'description'> & Partial<PretendPull>, now = new Date()): PretendPull {
    const n = next++;
    const made = { id: 1000 + n, number: n, base: 'main', open: true, merged: false, createdAt: now, updatedAt: now, files: [{ path: 'src/work.js' }], runs: [], repo, headSha: `version-${n}-1`, ...pull };
    this.pulls.push(made);
    return made;
  }

  /** Sends a new version of the code. */
  push(pull: PretendPull, files = pull.files, now = new Date()): void {
    Object.assign(pull, { headSha: `${pull.headSha.replace(/-\d+$/, '')}-${Number(pull.headSha.split('-').at(-1)) + 1}`, files, runs: [], updatedAt: now });
  }

  finish(pull: PretendPull, conclusion: 'success' | 'failure', name = 'check'): void {
    pull.runs.push({ id: next++, name, appId: 15368, status: 'completed', conclusion });
  }

  #answer<T>(value: T): Promise<T> {
    return this.broken ? Promise.reject(new Error('GitHub is not answering')) : Promise.resolve(value);
  }
  pullsSince(repo: string, since: Date | null) {
    return this.#answer(this.pulls.filter((p) => p.repo === repo && (!since || p.updatedAt >= since))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()).map((p) => ({ ...p })));
  }
  changedFiles(repo: string, pullNumber: number) {
    return this.#answer(this.pulls.find((p) => p.repo === repo && p.number === pullNumber)?.files ?? []);
  }
  checkRuns(repo: string, sha: string) {
    return this.#answer(this.pulls.find((p) => p.repo === repo && p.headSha === sha)?.runs ?? []);
  }
  #find(repo: string, pullNumber: number): PretendPull {
    const pull = this.pulls.find((p) => p.repo === repo && p.number === pullNumber);
    if (!pull) throw new Error('unknown pull request');
    return pull;
  }
  async pull(repo: string, pullNumber: number) {
    return this.#answer({ ...this.#find(repo, pullNumber) });
  }
  picture() {
    return this.#answer(this.image);
  }
  async merge(repo: string, pullNumber: number, sha: string) {
    const pull = this.#find(repo, pullNumber);
    if (this.broken) throw new Error('GitHub is not answering');
    if (pull.headSha !== sha) return { ok: false, why: 'changed' } as const;
    if (this.conflict || !pull.open) return { ok: false, why: 'refused' } as const;
    Object.assign(pull, { open: false, merged: true, updatedAt: new Date() });
    return { ok: true } as const;
  }
  repos = new Map<string, { id: number; description: string; files: Map<string, string>; checks: string[] }>();
  members = new Map<string, 'pending' | 'joined'>();
  failAt: 'ensureRepo' | 'writeFiles' | 'protect' | 'isProtected' | null = null;
  #step(name: PretendGithub['failAt']) {
    if (this.broken || this.failAt === name) throw new Error(`GitHub stopped at ${name}`);
  }
  async invite(repo: string, login: string) {
    if (this.broken) throw new Error('GitHub is not answering');
    const key = `${repo} ${login}`;
    if (!this.members.has(key)) this.members.set(key, 'pending');
    return this.members.get(key)!;
  }
  async hasJoined(repo: string, login: string) {
    return this.#answer(this.members.get(`${repo} ${login}`) === 'joined');
  }
  async remove(repo: string, login: string) {
    if (this.broken) throw new Error('GitHub is not answering');
    this.members.delete(`${repo} ${login}`);
  }
  async ensureRepo(repo: string, description: string, mark: string) {
    this.#step('ensureRepo');
    if (!this.repos.has(repo)) this.repos.set(repo, { id: 500_000 + next++, description: `${description} [${mark}]`, files: new Map(), checks: [] });
    const found = this.repos.get(repo)!;
    return found.description.endsWith(`[${mark}]`) ? found.id : null;
  }
  async writeFiles(repo: string, files: { path: string; text: string }[]) {
    this.#step('writeFiles');
    for (const { path, text } of files) this.repos.get(repo)!.files.set(path, text);
  }
  async protect(repo: string, checks: string[]) {
    this.#step('protect');
    this.repos.get(repo)!.checks = checks;
  }
  async isProtected(repo: string, checks: string[]) {
    this.#step('isProtected');
    return checks.every((c) => this.repos.get(repo)!.checks.includes(c));
  }
  async closePull(repo: string, pullNumber: number) {
    Object.assign(this.#find(repo, pullNumber), { open: false, updatedAt: new Date() });
  }
}
