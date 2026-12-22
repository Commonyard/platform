// The site has no clock of its own. It moves when GitHub calls, and when someone visits.
import type { Database } from '../db/database.ts';
import { expireAll } from '../db/reservations.ts';
import type { Github } from '../github/client.ts';
import { round } from './follow.ts';
import { removeLeaving } from './members.ts';

const MINUTE = 60_000;
export type Due = { ids: number[]; expired: boolean };

/**
 * Projects to look at again because a message from GitHub may have been lost.
 * Marks them, so that ten visitors do not ask ten times. `told`: GitHub is set up to call us.
 * GitHub does not tell us that someone accepted their invitation: we ask more often while they wait.
 */
export async function findDue(db: Database, told: boolean, now = new Date()): Promise<Due> {
  const before = (ms: number) => new Date(now.getTime() - ms);
  const { rows } = await db.query<{ id: number; expired: boolean }>(
    `with work as (
       select t.project_id as id, bool_or(r.expires_at <= $1) as expired,
              bool_or(exists (select 1 from project_members m where m.project_id = t.project_id and m.person_id = r.person_id and m.state = 'pending')) as joining
       from reservations r join tasks t on t.id = r.task_id where r.ended_at is null group by t.project_id)
     update projects p set looked_at = $1
     from (select q.id, coalesce(w.expired, false) as expired, coalesce(w.expired or w.joining, false) as soon from projects q left join work w on w.id = q.id
           where (w.id is not null and q.state = 'open')
              or exists (select 1 from project_members m where m.project_id = q.id and m.state = 'leaving')) d
     where d.id = p.id and (p.looked_at is null or p.looked_at < case when d.soon then $3::timestamptz else $2::timestamptz end)
     returning p.id, d.expired`,
    [now, before(told ? 5 * MINUTE : MINUTE / 3), before(MINUTE / 3)]);
  return { ids: rows.map((r) => r.id), expired: rows.some((r) => r.expired) };
}

export async function lookAt(db: Database, github: Github | null, ids: number[], now = new Date()): Promise<void> {
  if (!ids.length) return;
  if (!github) {
    await expireAll(db, now, [], ids);
    return;
  }
  await removeLeaving(db, github);
  await round(db, github, now, ids);
}

/** GitHub says that something happened in this repository. */
export async function heard(db: Database, github: Github, repoId: number, now = new Date()): Promise<void> {
  const { rows } = await db.query<{ id: number }>(`select id from projects where repo_id = $1 and state = 'open'`, [repoId]);
  if (rows.length) await round(db, github, now, rows.map((r) => r.id));
}
