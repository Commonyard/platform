import type { Database } from '../db/database.ts';
import { expireAll } from '../db/reservations.ts';
import type { Github } from '../github/client.ts';
import { round } from './follow.ts';

const EVERY = 30 * 1000;

/** Does one round every 30 seconds, never two at once. */
export function startLoop(database: () => Promise<Database>, github: Github | null): void {
  if (!github) console.warn('GitHub is not configured: pull requests are not followed.');
  const turn = async () => {
    try {
      const db = await database();
      await (github ? round(db, github) : expireAll(db));
    } catch (error) {
      console.error('this round failed:', (error as Error).message);
    }
    setTimeout(turn, EVERY).unref();
  };
  void turn();
}
