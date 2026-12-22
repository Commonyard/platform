import { PGlite } from '@electric-sql/pglite';
import type { Database, Sql } from './database.ts';

/** A small PostgreSQL that runs inside Node.js. For trying the site and for tests, never for the real site. */
export function local(): Database {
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
