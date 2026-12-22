// Looks at GitHub and moves each task forward. Running it twice changes nothing more.
import { verdict } from '../core/checks.ts';
import { readCode } from '../core/code.ts';
import { belongsTo, protectedChanges } from '../core/pull.ts';
import type { Database } from '../db/database.ts';
import { applyEvent, expireAll, note, type Problem } from '../db/reservations.ts';
import type { Github, RemotePull } from '../github/client.ts';
import { finishAccepting } from './accept.ts';
import { updateMembers } from './members.ts';
import { cleanPicture } from './picture.ts';

type Project = { id: number; repo_name: string; repo_id: number; required_checks: string[]; synced_at: Date | null };
type Waiting = { reservation_id: number; pull_number: number; head_sha: string; by_owner: boolean };
type Known = { reservation_id: number; head_sha: string; status: string };

const OVERLAP = 5 * 60 * 1000; // our clock and GitHub's may differ a little

/** One round: these open projects, or all of them, then their reservations whose time is over. */
export async function round(db: Database, github: Github, now = new Date(), only: number[] | null = null): Promise<void> {
  const { rows: projects } = await db.query<Project>(
    `select id, repo_name, repo_id, required_checks, synced_at from projects where state = 'open' and ($1::bigint[] is null or id = any($1)) order by id`, [only]);
  const unreachable: number[] = [];
  for (const project of projects) {
    try {
      await followProject(db, github, project, now);
    } catch (error) {
      // Work may be waiting there: nobody loses their task because GitHub is down.
      unreachable.push(project.id);
      console.error(`could not follow ${project.repo_name}:`, (error as Error).message);
    }
  }
  await expireAll(db, now, unreachable, only);
}

async function followProject(db: Database, github: Github, project: Project, now: Date) {
  const since = project.synced_at && new Date(project.synced_at.getTime() - OVERLAP);
  // Oldest first, as things happened.
  for (const pull of (await github.pullsSince(project.repo_name, since)).reverse()) await followPull(db, project, pull, now);

  const { rows: waiting } = await db.query<Waiting>(
    `select c.reservation_id, c.pull_number, c.head_sha, h.role = 'owner' as by_owner
     from contributions c join reservations r on r.id = c.reservation_id join tasks t on t.id = r.task_id join people h on h.id = r.person_id
     where t.project_id = $1 and r.ended_at is null and r.status = 'checking' order by r.id`, [project.id]);
  for (const work of waiting) await judge(db, github, project, work, now);

  await updateMembers(db, github, project);

  // Accepted, but the site stopped before the end.
  const { rows: accepted } = await db.query<{ reservation_id: number }>(
    `select c.reservation_id from contributions c join reservations r on r.id = c.reservation_id join tasks t on t.id = r.task_id
     where t.project_id = $1 and r.ended_at is null and c.approved_sha is not null and c.updated_at < $2`, [project.id, new Date(now.getTime() - 60_000)]);
  for (const { reservation_id } of accepted) await finishAccepting(db, github, reservation_id, now);

  await db.query('update projects set synced_at = $2, looked_at = $2 where id = $1', [project.id, now]);
}

async function followPull(db: Database, project: Project, pull: RemotePull, now: Date) {
  await db.transaction(async (sql) => {
    const known = (await sql.query<Known>(
      `select c.reservation_id, c.head_sha, r.status from contributions c join reservations r on r.id = c.reservation_id
       where c.pull_id = $1 and r.ended_at is null for update of r`, [pull.id])).rows[0];
    if (known) {
      if (!pull.open) {
        await applyEvent(sql, known.reservation_id, pull.merged && known.status === 'review' ? 'accepted' : 'cancelled', null, now);
      } else if (pull.headSha !== known.head_sha) {
        await sql.query(
          `update contributions set head_sha = $2, problems = '[]', preview = null, preview_sha = null, approved_sha = null, message = null, updated_at = $3
           where reservation_id = $1`, [known.reservation_id, pull.headSha, now]);
        await applyEvent(sql, known.reservation_id, 'code_changed', null, now);
      }
      return;
    }

    const code = pull.open ? readCode(pull.description) : null;
    if (!code) return;
    const expected = (await sql.query<{ id: number; github_id: number | null; status: string; end_reason: string | null; expires_at: Date | null }>(
      `select r.id, p.github_id, r.status, r.end_reason, r.expires_at
       from reservations r join tasks t on t.id = r.task_id join people p on p.id = r.person_id
       where r.code = $1 and t.project_id = $2 and p.blocked_at is null
         and not exists (select 1 from contributions c where c.reservation_id = r.id)
       for update of r`, [code, project.id])).rows[0];
    if (!expected) return;
    // Sent in time but seen late: it counts, unless someone else has taken the task since.
    const late = expected.end_reason === 'expired' && expected.expires_at !== null && pull.createdAt < expected.expires_at;
    const active = (expected.end_reason === null && expected.status === 'reserved') || late;
    if (!belongsTo(pull, { code, repoId: project.repo_id, githubId: expected.github_id, active })) return;
    if (late) {
      const { rows } = await sql.query(
        `update reservations r set ended_at = null, end_reason = null, status = 'checking', expires_at = null
         where id = $1 and not exists (
           select 1 from reservations o where o.task_id = r.task_id and o.id <> r.id and (o.ended_at is null or o.end_reason = 'accepted'))
         returning id`, [expected.id]);
      if (!rows.length) return;
      await note(sql, null, 'received_late', `reservation:${expected.id}`);
    }
    await sql.query('insert into contributions (reservation_id, pull_id, pull_number, head_sha, updated_at) values ($1, $2, $3, $4, $5)',
      [expected.id, pull.id, pull.number, pull.headSha, now]);
    if (!late) await applyEvent(sql, expected.id, 'pull_received', null, now);
  });
}

async function judge(db: Database, github: Github, project: Project, work: Waiting, now: Date) {
  const files = await github.changedFiles(project.repo_name, work.pull_number);
  const list = (paths: string[]) => paths.map((path): Problem => ({ kind: 'protected', name: path }));
  const problems: Problem[] = files
    ? list(protectedChanges(files, work.by_owner))
    : [{ kind: 'too_big' }];
  const result = verdict(project.required_checks, await github.checkRuns(project.repo_name, work.head_sha));
  if (result.state === 'failed') problems.push(...result.names.map((name) => ({ kind: 'check', name }) as const));
  if (!problems.length && result.state === 'waiting') return;

  // Allowed for the person in charge, but whoever reviews must know that the rules change.
  const kept = problems.length ? problems : list(protectedChanges(files ?? []));
  const preview = problems.length ? null : await takePicture(github, project.repo_name, work.head_sha);

  await db.transaction(async (sql) => {
    // If the code changed while we were reading, the next round will judge the new version.
    const same = (await sql.query(
      `update contributions c set problems = $3, updated_at = $4, preview = $5, preview_sha = case when $5::bytea is null then null else c.head_sha end from reservations r
       where c.reservation_id = $1 and c.head_sha = $2 and r.id = c.reservation_id and r.ended_at is null and r.status = 'checking'
       returning c.reservation_id`, [work.reservation_id, work.head_sha, JSON.stringify(kept.slice(0, 20)), now, preview])).rows.length;
    if (same) await applyEvent(sql, work.reservation_id, problems.length ? 'checks_failed' : 'checks_passed', null, now);
  });
}

/** The picture helps the review, but the work does not wait for it. */
async function takePicture(github: Github, repo: string, sha: string): Promise<Buffer | null> {
  try {
    const picture = await github.picture(repo, sha);
    return picture && await cleanPicture(picture);
  } catch (error) {
    console.error(`no picture for ${repo}:`, (error as Error).message);
    return null;
  }
}
