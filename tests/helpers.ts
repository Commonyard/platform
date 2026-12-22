import { randomBytes } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { connect, migrate, type Database, type Sql } from '../db/database.ts';

/** With TEST_DATABASE_URL, tests use a real server. Without it, a small PostgreSQL inside Node.js. */
export const server = process.env.TEST_DATABASE_URL;

async function onServer(url: string): Promise<Database & { url: string }> {
  // Each test file works in a database of its own, deleted at the end.
  const name = `commonyard_test_${randomBytes(6).toString('hex')}`;
  const admin = connect(url);
  await admin.script(`create database ${name}`);
  const own = new URL(url);
  own.pathname = `/${name}`;
  const db = connect(own.href);
  return { ...db, url: own.href, close: async () => { await db.close(); await admin.script(`drop database ${name}`); await admin.close(); } };
}

async function inside(): Promise<Database> {
  const lite = new PGlite();
  const on = (q: Pick<PGlite, 'query' | 'exec'>): Sql => ({
    query: async <T>(text: string, values?: unknown[]) => ({ rows: (await q.query<T>(text, values)).rows }),
    script: async (text) => { await q.exec(text); },
  });
  return {
    ...on(lite),
    transaction: (work) => lite.transaction((tx) => work(on(tx))) as never,
    close: () => lite.close(),
  };
}

/** Two servers starting together on the same new database. */
export async function startTwice(): Promise<string[][]> {
  const db = await onServer(server!);
  const other = connect(db.url);
  try {
    return await Promise.all([migrate(db), migrate(other)]);
  } finally {
    await other.close();
    await db.close();
  }
}

export async function emptyDatabase(): Promise<Database> {
  const db = await (server ? onServer(server) : inside());
  await migrate(db);
  return db;
}

let counter = 0;
const id = async (db: Sql, text: string, values: unknown[]) => (await db.query<{ id: number }>(text, values)).rows[0]!.id;

export const person = (db: Sql, name = 'Nadia') =>
  id(db, 'insert into people (github_id, github_login, display_name) values ($1, $2, $3) returning id', [++counter, `user${counter}`, name]);

export async function project(db: Sql, taskCount = 5) {
  const n = ++counter;
  const projectId = await id(db,
    `insert into projects (slug, name, purpose, repo_id, setup_step, state)
     values ($1, 'Projet', 'Essai', $2, 'verified', 'open') returning id`, [`projet-${n}`, n]);
  const tasks: number[] = [];
  for (let i = 1; i <= taskCount; i++) {
    tasks.push(await id(db, `insert into tasks (project_id, number, title, brief) values ($1, $2, 'Titre', 'Consigne') returning id`, [projectId, i]));
  }
  return { id: projectId, tasks };
}
