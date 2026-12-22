// What the server needs to run: database, GitHub, and which version of the site this is.
import { connect, migrate, type Database } from '../db/database.ts';
import { githubReader } from '../github/app.ts';
import type { Github } from '../github/client.ts';
import type { PretendGithub } from '../github/pretend.ts';

/**
 * Without DATABASE_URL, the site can run with invented projects:
 * - "local", on a developer's computer: you can sign in as an invented person;
 * - "public", online with SITE_DEMO=public: anyone can look, nobody can sign in or change anything.
 */
export const demo: 'local' | 'public' | null = process.env.DATABASE_URL ? null
  : process.env.NODE_ENV !== 'production' ? 'local'
  : process.env.SITE_DEMO === 'public' ? 'public' : null;

async function open(): Promise<Database> {
  if (process.env.DATABASE_URL) {
    const db = connect(process.env.DATABASE_URL);
    await migrate(db);
    return db;
  }
  if (!demo) throw new Error('DATABASE_URL is missing');
  const [{ local }, { addSamples }] = await Promise.all([import('../db/local.ts'), import('../db/samples.ts')]);
  const db = local();
  await migrate(db);
  await addSamples(db);
  return db;
}

// Kept on globalThis: this file is loaded more than once in the same process.
const kept = globalThis as { commonyardDatabase?: Promise<Database>; commonyardPretend?: Promise<PretendGithub> };
export function database(): Promise<Database> {
  return (kept.commonyardDatabase ??= open().catch((error) => {
    kept.commonyardDatabase = undefined; // try again at the next visit
    throw error;
  }));
}

/** The invented GitHub, on a developer's computer only. */
export function pretendGithub(): Promise<PretendGithub> {
  if (demo !== 'local') throw new Error('only for trials');
  return (kept.commonyardPretend ??= import('../github/pretend.ts').then(({ PretendGithub }) => new PretendGithub()));
}

/** Null when the GitHub app is not configured. */
export async function github(): Promise<Github | null> {
  if (demo === 'local') return pretendGithub();
  const { GITHUB_APP_ID: appId, GITHUB_PRIVATE_KEY: key, GITHUB_ORGANIZATION: organization = 'Commonyard' } = process.env;
  // Hosts often keep the key on a single line, with \n written out.
  return appId && key ? githubReader({ appId, privateKey: key.replaceAll('\\n', '\n'), organization }) : null;
}
