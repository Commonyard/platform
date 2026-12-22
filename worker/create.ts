import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SetupStep } from '../db/manage.ts';
import type { Database } from '../db/database.ts';
import { note } from '../db/reservations.ts';
import type { Github } from '../github/client.ts';

export type Creation = { ok: true } | { ok: false; why: 'taken' | 'unprotected' | 'failed' };
type Row = { id: number; slug: string; name: string; purpose: string; rules: string; setup_step: SetupStep; repo_name: string | null };

const SKILLS = ['faire-une-tache', 'preparer-le-projet', 'decouper-en-taches', 'relire-un-travail', 'assembler'];
/** Where each starting file goes in the project, and where we keep it. */
const TEMPLATE: [path: string, ours: string][] = [
  ['README.md', 'README.md'], ['CLAUDE.md', 'CLAUDE.md'], ['PROJET.md', 'PROJET.md'], ['checks/run.mjs', 'checks/run.mjs'],
  ['.github/workflows/check.yml', '.github/workflows/check.yml'],
  ['.gitignore', '.gitignore.txt'], // npm and other tools treat a real .gitignore in a special way
  // Claude reads these by itself. Kept elsewhere here, so that they are not used for the platform.
  ...SKILLS.map((name): [string, string] => [`.claude/skills/${name}/SKILL.md`, `skills/${name}.md`]),
];

/** The starting files of a project, filled in. */
export async function startingFiles(project: Pick<Row, 'name' | 'slug' | 'purpose' | 'rules'>, site: string): Promise<{ path: string; text: string }[]> {
  const words: Record<string, string> = { ...project, site: site.replace(/\/$/, '') };
  return Promise.all(TEMPLATE.map(async ([path, ours]) => {
    const text = await readFile(join(process.cwd(), 'project-template', ours), 'utf8');
    // Only documents are filled in: nothing written in the form can reach a program.
    return { path, text: path.endsWith('.md') ? `${text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => words[key] ?? '').trimEnd()}\n` : text };
  }));
}

/** Goes from the last finished step to the end. Can be run again after any failure. */
export async function continueCreation(db: Database, github: Github, projectId: number, organization: string, site: string): Promise<Creation> {
  const read = async () => (await db.query<Row>(
    'select id, slug, name, purpose, rules, setup_step, repo_name from projects where id = $1', [projectId])).rows[0]!;
  const reach = async (step: SetupStep, from: SetupStep) => {
    await db.query('update projects set setup_step = $2 where id = $1 and setup_step = $3', [projectId, step, from]);
    await note(db, null, `step_${step}`, `project:${projectId}`);
  };
  try {
    let project = await read();
    const repo = `${organization}/${project.slug}`;
    if (project.setup_step === 'saved') {
      const id = await github.ensureRepo(repo, project.purpose, `commonyard:${project.id}`);
      if (id === null) return { ok: false, why: 'taken' };
      await db.query('update projects set repo_id = $2, repo_name = $3 where id = $1', [projectId, id, repo]);
      await reach('repo', 'saved');
      project = await read();
    }
    if (project.setup_step === 'repo') {
      await github.writeFiles(repo, await startingFiles(project, site));
      await reach('files', 'repo');
      project = await read();
    }
    if (project.setup_step === 'files') {
      await github.protect(repo, ['check']);
      await reach('protected', 'files');
      project = await read();
    }
    if (project.setup_step === 'protected') {
      if (!await github.isProtected(repo, ['check'])) {
        await db.query(`update projects set setup_step = 'files' where id = $1`, [projectId]);
        return { ok: false, why: 'unprotected' };
      }
      await db.query(`update projects set setup_step = 'verified', state = 'open' where id = $1 and state = 'creating'`, [projectId]);
      await note(db, null, 'project_opened', `project:${projectId}`);
    }
    return { ok: true };
  } catch (error) {
    console.error(`creating project ${projectId}:`, (error as Error).message);
    return { ok: false, why: 'failed' };
  }
}
