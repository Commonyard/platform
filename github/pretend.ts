import type { ChangedFile } from '../core/pull.ts';
import type { CheckRun } from '../core/checks.ts';
import type { Github, RemotePull } from './client.ts';

type PretendPull = RemotePull & { repo: string; updatedAt: Date; files: ChangedFile[]; runs: CheckRun[] };

// Numbers are never used twice, as on the real one.
let next = 1;

/** An invented GitHub, in memory. For trying the site and for tests. */
export class PretendGithub implements Github {
  pulls: PretendPull[] = [];
  broken = false;

  open(repo: string, pull: Pick<RemotePull, 'repoId' | 'authorId' | 'description'> & Partial<PretendPull>, now = new Date()): PretendPull {
    const n = next++;
    const made = { id: 1000 + n, number: n, base: 'main', open: true, createdAt: now, updatedAt: now, files: [{ path: 'src/work.js' }], runs: [], repo, headSha: `version-${n}-1`, ...pull };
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
}
