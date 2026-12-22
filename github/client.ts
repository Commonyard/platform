import type { ChangedFile, Pull } from '../core/pull.ts';
import type { CheckRun } from '../core/checks.ts';

export type RemotePull = Pull & {
  id: number;
  number: number;
  headSha: string;
  open: boolean;
  merged: boolean;
  createdAt: Date;
};

/** What the site needs to read from GitHub. `github/pretend.ts` plays the same role for trials and tests. */
export interface Github {
  /** Pull requests changed since that moment, most recent first. */
  pullsSince(repo: string, since: Date | null): Promise<RemotePull[]>;
  /** Null when there are too many files to read them all. */
  changedFiles(repo: string, pullNumber: number): Promise<ChangedFile[] | null>;
  checkRuns(repo: string, sha: string): Promise<CheckRun[]>;
  pull(repo: string, pullNumber: number): Promise<RemotePull>;
  /** The picture made by the checks for this version, exactly as it was sent. */
  picture(repo: string, sha: string): Promise<Buffer | null>;
  /** Adds the work to the project, only if this is still the latest version. */
  merge(repo: string, pullNumber: number, sha: string): Promise<{ ok: true } | { ok: false; why: 'changed' | 'refused' }>;
  closePull(repo: string, pullNumber: number): Promise<void>;

  /** Lets someone send work. "pending": they must first accept GitHub's invitation. */
  invite(repo: string, login: string): Promise<'pending' | 'joined'>;
  hasJoined(repo: string, login: string): Promise<boolean>;
  remove(repo: string, login: string): Promise<void>;

  /** Creates the repository, or finds the one carrying the same mark. Null if the name belongs to something else. */
  ensureRepo(repo: string, description: string, mark: string): Promise<number | null>;
  writeFiles(repo: string, files: { path: string; text: string }[]): Promise<void>;
  protect(repo: string, checks: string[]): Promise<void>;
  isProtected(repo: string, checks: string[]): Promise<boolean>;
}
