import 'server-only';
import { after } from 'next/server';
import { findDue, lookAt } from '../worker/keep-up.ts';
import { removeLeaving } from '../worker/members.ts';
import { database, demo, github } from './settings.ts';

const complain = (error: unknown) => console.error('following GitHub:', (error as Error).message);

/** Call it at the start of the pages that show who is doing what. Never makes the visitor wait for long. */
export async function keepUp(): Promise<void> {
  if (demo === 'public') return; // nothing ever changes there
  try {
    const db = await database();
    const due = await findDue(db, Boolean(process.env.GITHUB_WEBHOOK_SECRET));
    if (!due.ids.length) return;
    const work = github().then((g) => lookAt(db, g, due.ids)).catch(complain);
    after(work); // finished even if the page is sent before
    // Someone's time is over: the page would show a task as taken when it is free.
    if (due.expired) await Promise.race([work, new Promise((go) => setTimeout(go, 3000))]);
  } catch (error) {
    complain(error);
  }
}

/** Someone was blocked, or deleted their account: they lose access on GitHub right away. */
export function removeAccessSoon(): void {
  if (demo === 'public') return;
  after(async () => {
    try {
      const g = await github();
      if (g) await removeLeaving(await database(), g);
    } catch (error) {
      complain(error); // the next visit will try again
    }
  });
}
