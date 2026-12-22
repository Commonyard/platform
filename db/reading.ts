// Everything the public pages show. Only open projects and chosen names leave this file.
import type { EndReason, Status } from '../core/reservation.ts';
import type { Sql } from './database.ts';
import type { Problem } from './reservations.ts';

export type TaskState = 'free' | 'accepted' | Status;
export type Progress = { total: number; accepted: number; active: number; free: number };
export type ProjectSummary = Progress & { id: number; slug: string; name: string; purpose: string; hasCover: boolean };
export type TaskSummary = { number: number; title: string; state: TaskState };
export type Task = TaskSummary & { id: number; brief: string; holder: Holder | null };
export type Holder = { id: number; name: string };
export type Accepted = { number: number; title: string; at: Date; person: Holder };
export type PersonPage = { id: number; name: string; work: (Omit<Accepted, 'person'> & { slug: string; project: string })[] };

const SUMMARY = `
  select p.id, p.slug, p.name, p.purpose, p.cover is not null as "hasCover",
         count(s.task_id)::int as total,
         count(*) filter (where s.state = 'accepted')::int as accepted,
         count(*) filter (where s.state = 'free')::int as free,
         count(*) filter (where s.state not in ('accepted', 'free'))::int as active
  from projects p left join task_states s on s.project_id = p.id
  where p.state = 'open'`;

export const listProjects = async (sql: Sql) =>
  (await sql.query<ProjectSummary>(`${SUMMARY} group by p.id order by p.id`)).rows;

export const findProject = async (sql: Sql, slug: string) =>
  (await sql.query<ProjectSummary>(`${SUMMARY} and p.slug = $1 group by p.id`, [slug])).rows[0] ?? null;

export const projectCover = async (sql: Sql, slug: string) =>
  (await sql.query<{ cover: Uint8Array | null }>(`select cover from projects where slug = $1 and state = 'open'`, [slug])).rows[0]?.cover ?? null;

export const listTasks = async (sql: Sql, projectId: number) =>
  (await sql.query<TaskSummary>(
    `select t.number, t.title, s.state from tasks t join task_states s on s.task_id = t.id
     where t.project_id = $1 order by t.number`, [projectId])).rows;

export async function findTask(sql: Sql, projectId: number, number: number): Promise<Task | null> {
  const row = (await sql.query<Omit<Task, 'holder'> & { personId: number | null; name: string | null }>(
    `select t.id, t.number, t.title, t.brief, s.state, h.id as "personId", h.display_name as name
     from tasks t join task_states s on s.task_id = t.id
     left join reservations r on r.id = s.reservation_id
     left join people h on h.id = r.person_id
     where t.project_id = $1 and t.number = $2`, [projectId, number])).rows[0];
  if (!row) return null;
  const { personId, name, ...task } = row;
  return { ...task, holder: personId === null ? null : { id: personId, name: name! } };
}

export async function latestAccepted(sql: Sql, projectId: number, limit = 6): Promise<Accepted[]> {
  const { rows } = await sql.query<{ number: number; title: string; at: Date; id: number; name: string }>(
    `select t.number, t.title, r.ended_at as at, h.id, h.display_name as name
     from reservations r join tasks t on t.id = r.task_id join people h on h.id = r.person_id
     where t.project_id = $1 and r.end_reason = 'accepted' order by r.ended_at desc, r.id desc limit $2`, [projectId, limit]);
  return rows.map(({ id, name, ...work }) => ({ ...work, person: { id, name } }));
}

/** Deleted accounts have no page. */
export async function findPerson(sql: Sql, id: number): Promise<PersonPage | null> {
  const person = (await sql.query<Holder>('select id, display_name as name from people where id = $1 and deleted_at is null', [id])).rows[0];
  if (!person) return null;
  const { rows: work } = await sql.query<PersonPage['work'][number]>(
    `select t.number, t.title, r.ended_at as at, p.slug, p.name as project
     from reservations r join tasks t on t.id = r.task_id join projects p on p.id = t.project_id
     where r.person_id = $1 and r.end_reason = 'accepted' and p.state = 'open' order by r.ended_at desc, r.id desc`, [id]);
  return { ...person, work };
}

export type MyWork = {
  id: number;
  state: Status;
  code: string;
  expiresAt: Date | null;
  task: { number: number; title: string; brief: string };
  project: { slug: string; name: string; repository: string };
  pullNumber: number | null;
  problems: Problem[];
  message: string | null;
  access: 'pending' | 'joined' | null;
};
export type MyPast = { id: number; at: Date; reason: EndReason; message: string | null; number: number; title: string; slug: string; project: string };

/** The tasks a person is working on, most urgent first. */
export async function myWork(sql: Sql, personId: number): Promise<MyWork[]> {
  const { rows } = await sql.query<Omit<MyWork, 'task' | 'project'> & Record<'title' | 'brief' | 'slug' | 'name' | 'repository', string> & { number: number }>(
    `select r.id, r.status as state, r.code, r.expires_at as "expiresAt", t.number, t.title, t.brief, p.slug, p.name, p.repo_name as repository,
            c.pull_number as "pullNumber", coalesce(c.problems, '[]') as problems, c.message,
            (select m.state from project_members m where m.project_id = p.id and m.person_id = r.person_id and m.state <> 'leaving') as access
     from reservations r join tasks t on t.id = r.task_id join projects p on p.id = t.project_id
     left join contributions c on c.reservation_id = r.id
     where r.person_id = $1 and r.ended_at is null order by r.expires_at nulls last, r.id`, [personId]);
  return rows.map(({ number, title, brief, slug, name, repository, ...work }) =>
    ({ ...work, task: { number, title, brief }, project: { slug, name, repository } }));
}

/** What became of a person's latest tasks. */
export const myPast = async (sql: Sql, personId: number, limit = 10) =>
  (await sql.query<MyPast>(
    `select r.id, r.ended_at as at, r.end_reason as reason, c.message, t.number, t.title, p.slug, p.name as project
     from reservations r join tasks t on t.id = r.task_id join projects p on p.id = t.project_id
     left join contributions c on c.reservation_id = r.id
     where r.person_id = $1 and r.ended_at is not null order by r.ended_at desc, r.id desc limit $2`, [personId, limit])).rows;

export type Brick = TaskSummary & { id: number; slug: string; project: string; person: Holder | null };

/** Tasks drawn as bricks: finished first, then under way, then free. */
export async function bricks(sql: Sql, projectId: number | null = null, limit = 400): Promise<Brick[]> {
  const { rows } = await sql.query<Omit<Brick, 'person'> & { personId: number | null; name: string | null }>(
    `select t.id, t.number, t.title, s.state, p.slug, p.name as project, h.id as "personId", h.display_name as name
     from tasks t join task_states s on s.task_id = t.id join projects p on p.id = t.project_id
     left join reservations r on r.id = s.reservation_id left join people h on h.id = r.person_id
     where p.state = 'open' and ($1::bigint is null or p.id = $1)
     order by case s.state when 'accepted' then 0 when 'free' then 2 else 1 end, r.ended_at, t.id limit $2`, [projectId, limit]);
  return rows.map(({ personId, name, ...task }) => ({ ...task, person: personId === null ? null : { id: personId, name: name! } }));
}

/** A few of each kind for the home page: the latest finished, those under way, and some free ones. */
export function sampleOf(all: Brick[], size: number): Brick[] {
  const kind = (test: (b: Brick) => boolean) => all.filter(test);
  const free = kind((b) => b.state === 'free').slice(0, Math.ceil(size / 3));
  const active = kind((b) => b.state !== 'free' && b.state !== 'accepted').slice(0, Math.ceil(size / 6));
  const done = kind((b) => b.state === 'accepted').slice(-(size - free.length - active.length));
  return [...done, ...active, ...free];
}
