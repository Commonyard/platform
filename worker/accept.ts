import { verdict } from '../core/checks.ts';
import { protectedChanges } from '../core/pull.ts';
import type { Database } from '../db/database.ts';
import { applyEvent, note } from '../db/reservations.ts';
import type { Github } from '../github/client.ts';

export type Accepted = 'done' | 'changed' | 'not_ready' | 'conflict' | 'gone';
type Work = { pull_number: number; approved_sha: string; by_owner: boolean; repo_name: string; required_checks: string[] };

/**
 * Second half of accepting. Reads GitHub again, then adds this exact version to the project.
 * Can be run again after a stop at any moment.
 */
export async function finishAccepting(db: Database, github: Github, id: number, now = new Date()): Promise<Accepted> {
  const work = (await db.query<Work>(
    `select c.pull_number, c.approved_sha, h.role = 'owner' as by_owner, p.repo_name, p.required_checks
     from contributions c join reservations r on r.id = c.reservation_id join tasks t on t.id = r.task_id join projects p on p.id = t.project_id join people h on h.id = r.person_id
     where r.id = $1 and r.ended_at is null and r.status = 'review' and c.approved_sha is not null`, [id])).rows[0];
  if (!work) return 'gone';
  const { repo_name: repo, pull_number: number, approved_sha: sha } = work;

  const end = () => db.transaction(async (sql): Promise<Accepted> => (await applyEvent(sql, id, 'accepted', null, now) ? 'done' : 'gone'));
  const giveUp = async (why: Exclude<Accepted, 'done' | 'gone'>): Promise<Accepted> => {
    await db.transaction(async (sql) => {
      await sql.query('update contributions set approved_sha = null, decided_by = null where reservation_id = $1', [id]);
      await note(sql, null, 'not_added', `reservation:${id}`, { why });
    });
    return why;
  };

  const pull = await github.pull(repo, number);
  if (pull.merged && pull.headSha === sha) return end(); // stopped just after adding it
  if (!pull.open || pull.headSha !== sha || pull.base !== 'main') return giveUp('changed');
  const files = await github.changedFiles(repo, number);
  if (!files || protectedChanges(files, work.by_owner).length) return giveUp('not_ready');
  if (verdict(work.required_checks, await github.checkRuns(repo, sha)).state !== 'passed') return giveUp('not_ready');

  const result = await github.merge(repo, number, sha);
  if (result.ok) return end();
  // Someone may have finished the same job a moment before.
  const again = await github.pull(repo, number);
  if (again.merged && again.headSha === sha) return end();
  return giveUp(result.why === 'changed' ? 'changed' : 'conflict');
}
