import type { ChangedFile, Pull } from '../core/pull.ts';
import type { CheckRun } from '../core/checks.ts';

export type RemotePull = Pull & {
  id: number;
  number: number;
  headSha: string;
  open: boolean;
  createdAt: Date;
};

/** What the site needs to read from GitHub. `github/pretend.ts` plays the same role for trials and tests. */
export interface Github {
  /** Pull requests changed since that moment, most recent first. */
  pullsSince(repo: string, since: Date | null): Promise<RemotePull[]>;
  /** Null when there are too many files to read them all. */
  changedFiles(repo: string, pullNumber: number): Promise<ChangedFile[] | null>;
  checkRuns(repo: string, sha: string): Promise<CheckRun[]>;
}
