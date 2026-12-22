import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SetupStep } from '../db/manage.ts';
import type { Database } from '../db/database.ts';
import { note } from '../db/reservations.ts';
import type { Github } from '../github/client.ts';

export type Creation = { ok: true } | { ok: false; why: 'taken' | 'unprotected' | 'failed' };
type Row = { id: number; slug: string; name: string; purpose: string; doc: string; setup_step: SetupStep; repo_name: string | null };

const TEMPLATE = ['README.md', 'CLAUDE.md', 'PROJECT.md', '.gitignore', 'checks/run.mjs', '.github/workflows/check.yml'];

/** The starting files of a project, filled in. */
export async function startingFiles(project: Pick<Row, 'name' | 'slug' | 'purpose' | 'doc'>, site: string): Promise<{ path: string; text: string }[]> {
  // The file already starts with the name.
  const [first = '', ...rest] = project.doc.split('\n');
  const doc = first.replace(/^#\s+/, '').trim() === project.name ? rest.join('\n').trim() : project.doc;
  const words: Record<string, string> = { ...project, doc, site: site.replace(/\/$/, '') };
  return Promise.all(TEMPLATE.map(async (path) => {
    // npm and other tools treat a real .gitignore in a special way.
    const text = await readFile(join(process.cwd(), 'project-template', path === '.gitignore' ? '.gitignore.txt' : path), 'utf8');
    // Only documents are filled in: nothing written in the form can reach a program.
    return { path, text: path.endsWith('.md') ? `${text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => words[key] ?? '').trimEnd()}\n` : text };
  }));
}

/** Goes from the last finished step to the end. Can be run again after any failure. */
export async function continueCreation(db: Database, github: Github, projectId: number, organization: string, site: string): Promise<Creation> {
  const read = async () => (await db.query<Row>(
    'select id, slug, name, purpose, doc, setup_step, repo_name from projects where id = $1', [projectId])).rows[0]!;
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
