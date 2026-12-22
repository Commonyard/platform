// What the person in charge reads and decides.
import { MAX_MESSAGE } from '../core/roles.ts';
import type { Database, Sql } from './database.ts';
import { applyEvent, note } from './reservations.ts';

export type ToReview = { id: number; title: string; number: number; slug: string; project: string; person: string; since: Date; hasPicture: boolean };
export type Review = Omit<ToReview, 'since'> & { brief: string; personId: number; repository: string; pullNumber: number; sha: string; accepting: boolean; rules: string[] };
export type Outcome = 'done' | 'changed' | 'gone';

const JOINS = `from contributions c join reservations r on r.id = c.reservation_id join tasks t on t.id = r.task_id
  join projects p on p.id = t.project_id join people h on h.id = r.person_id
  where r.ended_at is null and r.status = 'review'`;
const COLUMNS = `r.id, t.title, t.number, p.slug, p.name as project, h.display_name as person, c.preview is not null as "hasPicture"`;

/** Oldest first: nobody should wait forever. */
export const listToReview = async (sql: Sql) =>
  (await sql.query<ToReview>(`select ${COLUMNS}, c.updated_at as since ${JOINS} order by c.updated_at, r.id`)).rows;

export const findReview = async (sql: Sql, id: number) =>
  (await sql.query<Review>(
    `select ${COLUMNS}, t.brief, h.id as "personId", p.repo_name as repository, c.pull_number as "pullNumber", c.head_sha as sha,
            c.approved_sha is not null as accepting, array(select x ->> 'name' from jsonb_array_elements(c.problems) x) as rules
     ${JOINS} and r.id = $1`, [id])).rows[0] ?? null;

export const reviewPicture = async (sql: Sql, id: number) =>
  (await sql.query<{ preview: Uint8Array | null }>('select preview from contributions where reservation_id = $1', [id])).rows[0]?.preview ?? null;

/** The picture of accepted work is public. */
export const taskPicture = async (sql: Sql, slug: string, number: number) =>
  (await sql.query<{ preview: Uint8Array | null }>(
    `select c.preview from contributions c join reservations r on r.id = c.reservation_id join tasks t on t.id = r.task_id join projects p on p.id = t.project_id
     where p.slug = $1 and t.number = $2 and r.end_reason = 'accepted' and p.state = 'open'`, [slug, number])).rows[0]?.preview ?? null;

export function readMessage(value: unknown): string | null {
  const text = typeof value === 'string' ? value.replaceAll('\r\n', '\n').trim() : '';
  return text && text.length <= MAX_MESSAGE ? text : null;
}

/** Asks for a correction or refuses, with an explanation. `sha` is the version the person in charge was looking at. */
export async function answerWork(
  db: Database, ownerId: number, id: number, sha: string, decision: 'correction_asked' | 'refused', message: string, now = new Date(),
): Promise<Outcome> {
  return db.transaction(async (sql) => {
    const row = await lockReview(sql, id);
    if (!row) return 'gone';
    if (row.head_sha !== sha || row.approved_sha) return 'changed';
    await sql.query('update contributions set message = $2, problems = $3, decided_by = $4, updated_at = $5 where reservation_id = $1', [id, message, '[]', ownerId, now]);
    return await applyEvent(sql, id, decision, ownerId, now) ? 'done' : 'gone';
  });
}

/** First half of accepting: writes down exactly which version was accepted. `worker/accept.ts` does the rest. */
export async function approve(db: Database, ownerId: number, id: number, sha: string, now = new Date()): Promise<Outcome> {
  return db.transaction(async (sql) => {
    const row = await lockReview(sql, id);
    if (!row) return 'gone';
    if (row.head_sha !== sha) return 'changed';
    await sql.query('update contributions set approved_sha = head_sha, decided_by = $2, updated_at = $3 where reservation_id = $1', [id, ownerId, now]);
    await note(sql, ownerId, 'approved', `reservation:${id}`, { sha });
    return 'done';
  });
}

async function lockReview(sql: Sql, id: number) {
  return (await sql.query<{ head_sha: string; approved_sha: string | null }>(
    `select c.head_sha, c.approved_sha from reservations r join contributions c on c.reservation_id = r.id
     where r.id = $1 and r.ended_at is null and r.status = 'review' for update of r, c`, [id])).rows[0];
}
