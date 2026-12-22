import { readCode } from './code.ts';

export type Pull = {
  repoId: number; // the repository that receives the work, not the contributor's copy
  base: string;
  authorId: number;
  description: string | null;
};
export type Expected = { code: string; repoId: number; githubId: number | null; active: boolean };

/** True if this pull request is the work expected for this reservation. */
export function belongsTo(pull: Pull, expected: Expected): boolean {
  return expected.active
    && expected.githubId !== null
    && pull.authorId === expected.githubId
    && pull.repoId === expected.repoId
    && pull.base === 'main'
    && readCode(pull.description) === expected.code;
}

export type ChangedFile = { path: string; previousPath?: string };

const inside = (path: string, folder: string) => path === folder || path.startsWith(`${folder}/`);

/**
 * Files that decide how people work and how work is judged. Contributors may not touch them.
 * The person in charge may, except the automations of GitHub.
 */
export function protectedChanges(files: ChangedFile[], byOwner = false): string[] {
  const isProtected = (path: string) => {
    const p = path.toLowerCase(); // some computers treat "Checks" and "checks" as the same folder
    return inside(p, '.github') || (!byOwner && (inside(p, 'checks') || inside(p, '.claude') || p === 'claude.md' || p === 'project.md'));
  };
  const touched = files.flatMap((f) => (f.previousPath ? [f.previousPath, f.path] : [f.path]));
  return [...new Set(touched.filter(isProtected))];
}
