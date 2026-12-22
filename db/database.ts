import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

export type Rows<T> = { rows: T[] };
export interface Sql {
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<Rows<T>>;
  /** Runs several statements at once. Never give it text that comes from a person. */
  script(text: string): Promise<void>;
}
export interface Database extends Sql {
  /** Everything inside succeeds together, or nothing is kept. */
  transaction<T>(work: (sql: Sql) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

// Our identifiers stay far below the largest exact number in JavaScript.
pg.types.setTypeParser(pg.types.builtins.INT8, (text) => {
  const value = Number(text);
  if (!Number.isSafeInteger(value)) throw new Error('number too large');
  return value;
});

export function connect(connectionString: string): Database {
  const pool = new pg.Pool({ connectionString });
  // Without this, a connection lost while idle would stop the whole site.
  pool.on('error', (error) => console.error('database connection lost:', error.message));
  const on = (client: pg.Pool | pg.PoolClient): Sql => ({
    query: async <T>(text: string, values?: unknown[]) => ({ rows: (await client.query(text, values)).rows as T[] }),
    script: async (text) => { await client.query(text); },
  });
  return {
    ...on(pool),
    async transaction(work) {
      const client = await pool.connect();
      let broken: Error | undefined;
      try {
        await client.query('begin');
        const result = await work(on(client));
        await client.query('commit');
        return result;
      } catch (error) {
        await client.query('rollback').catch((e: Error) => { broken = e; });
        throw error;
      } finally {
        client.release(broken);
      }
    },
    close: () => pool.end(),
  };
}

// The site, its tests and its tools all start from the root of the project.
const folder = join(process.cwd(), 'db', 'migrations');

/** Brings the database up to date: all missing files run in order, or none. Returns the files that ran. */
export async function migrate(db: Database): Promise<string[]> {
  const names = (await readdir(folder)).filter((f) => f.endsWith('.sql')).sort();
  return db.transaction(async (sql) => {
    await sql.query('select pg_advisory_xact_lock(20261222)'); // two servers starting together take turns
    await sql.script('create table if not exists migrations (name text primary key, ran_at timestamptz not null default now())');
    const done = new Set((await sql.query<{ name: string }>('select name from migrations')).rows.map((r) => r.name));
    const ran = names.filter((name) => !done.has(name));
    for (const name of ran) {
      await sql.script(await readFile(join(folder, name), 'utf8'));
      await sql.query('insert into migrations (name) values ($1)', [name]);
    }
    return ran;
  });
}

/** Name of the database rule that refused a change, if that is what happened. */
export function brokenRule(error: unknown): string | null {
  const e = error as { code?: string; constraint?: string } | null;
  return e?.code === '23505' ? (e.constraint ?? null) : null;
}
