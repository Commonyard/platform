// What only the person in charge can do. The pages check their role before calling these.
import type { NewProject } from '../core/project.ts';
import { brokenRule, type Database, type Sql } from './database.ts';
import { applyEvent, note } from './reservations.ts';

export type SetupStep = 'saved' | 'repo' | 'files' | 'protected' | 'verified';
export type Managed = {
  id: number; slug: string; name: string; purpose: string; rules: string; state: 'creating' | 'open' | 'paused' | 'archived';
  step: SetupStep; repository: string | null; tasks: number; accepted: number; lastNumber: number;
};
export type Member = { id: number; name: string; login: string; role: 'contributor' | 'owner'; blocked: boolean; invited: boolean; since: Date; accepted: number };

const PROJECTS = `
  select p.id, p.slug, p.name, p.purpose, p.rules, p.state, p.setup_step as step, p.repo_name as repository,
         count(s.task_id)::int as tasks, count(*) filter (where s.state = 'accepted')::int as accepted,
         coalesce((select max(number) from tasks where project_id = p.id), 0) as "lastNumber"
  from projects p left join task_states s on s.project_id = p.id`;
export const listManaged = async (sql: Sql) => (await sql.query<Managed>(`${PROJECTS} group by p.id order by p.id desc`)).rows;
export const findManaged = async (sql: Sql, slug: string) =>
  (await sql.query<Managed>(`${PROJECTS} where p.slug = $1 group by p.id`, [slug])).rows[0] ?? null;

export async function saveProject(db: Database, ownerId: number, project: NewProject, cover: Buffer | null): Promise<boolean> {
  try {
    await db.transaction(async (sql) => {
      const { id } = (await sql.query<{ id: number }>(
        'insert into projects (slug, name, purpose, rules, cover) values ($1, $2, $3, $4, $5) returning id',
        [project.slug, project.name, project.purpose, project.rules, cover])).rows[0]!;
      await note(sql, ownerId, 'project_saved', `project:${id}`);
    });
    return true;
  } catch (error) {
    if (brokenRule(error) === 'projects_slug_key') return false;
    throw error;
  }
}

/** Stopping a project frees its tasks. Starting it again changes nothing else. */
export async function setRunning(db: Database, ownerId: number, projectId: number, running: boolean, now = new Date()): Promise<void> {
  await db.transaction(async (sql) => {
    const changed = (await sql.query(`update projects set state = $2 where id = $1 and state = $3 returning id`,
      [projectId, running ? 'open' : 'paused', running ? 'paused' : 'open'])).rows.length;
    if (!changed) return;
    if (!running) {
      const { rows } = await sql.query<{ id: number }>(
        'select r.id from reservations r join tasks t on t.id = r.task_id where t.project_id = $1 and r.ended_at is null order by r.id', [projectId]);
      for (const { id } of rows) await applyEvent(sql, id, 'stopped', ownerId, now);
    }
    await note(sql, ownerId, running ? 'project_started' : 'project_stopped', `project:${projectId}`);
  });
}

/** People waiting for an invitation come first. */
export const listPeople = async (sql: Sql) =>
  (await sql.query<Member>(
    `select h.id, h.display_name as name, h.github_login as login, h.role, h.blocked_at is not null as blocked, h.invited_at is not null as invited,
            h.created_at as since, (select count(*)::int from reservations r where r.person_id = h.id and r.end_reason = 'accepted') as accepted
     from people h where h.deleted_at is null
     order by h.role = 'owner', (h.invited_at is not null or h.blocked_at is not null), h.created_at desc limit 500`)).rows;

export async function invitePerson(db: Database, ownerId: number, personId: number, now = new Date()): Promise<void> {
  await db.transaction(async (sql) => {
    await sql.query('update people set invited_at = coalesce(invited_at, $2) where id = $1 and deleted_at is null', [personId, now]);
    await note(sql, ownerId, 'invited', `person:${personId}`);
  });
}

/** Takes effect at once on the site. Their access on GitHub is removed just after. */
export async function setBlocked(db: Database, ownerId: number, personId: number, blocked: boolean, now = new Date()): Promise<void> {
  await db.transaction(async (sql) => {
    const changed = (await sql.query(
      `update people set blocked_at = $2 where id = $1 and role <> 'owner' and deleted_at is null returning id`, [personId, blocked ? now : null])).rows.length;
    if (!changed) return;
    if (blocked) {
      const { rows } = await sql.query<{ id: number }>('select id from reservations where person_id = $1 and ended_at is null order by id', [personId]);
      for (const { id } of rows) await applyEvent(sql, id, 'stopped', ownerId, now);
      await leaveAll(sql, personId);
    }
    await note(sql, ownerId, blocked ? 'blocked' : 'unblocked', `person:${personId}`);
  });
}

export const leaveAll = (sql: Sql, personId: number) =>
  sql.query(`update project_members set state = 'leaving' where person_id = $1`, [personId]);
