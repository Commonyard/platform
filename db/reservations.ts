import { newCode } from '../core/code.ts';
import { MAX_IN_PROGRESS, TIME_TO_START, next, type EndReason, type Event, type Status } from '../core/reservation.ts';
import { brokenRule, type Database, type Sql } from './database.ts';

export type Reservation = {
  id: number;
  task_id: number;
  person_id: number;
  code: string;
  status: Status;
  expires_at: Date | null;
  ended_at: Date | null;
  end_reason: EndReason | null;
};
/** What is wrong with the last version of a contribution. */
export type Problem = { kind: 'check' | 'protected'; name: string } | { kind: 'too_big' };
export type Refusal = 'not_invited' | 'unknown_task' | 'project_closed' | 'not_allowed' | 'too_many' | 'taken' | 'unfinished';

export const note = (sql: Sql, personId: number | null, action: string, subject: string, details: object = {}) =>
  sql.query('insert into journal (person_id, action, subject, details) values ($1, $2, $3, $4)',
    [personId, action, subject, JSON.stringify(details)]);

/** Reserves a task for a person. The database settles the case where two people ask at once. */
export async function reserve(
  db: Database, personId: number, taskId: number, now = new Date(),
): Promise<{ ok: true; reservation: Reservation } | { ok: false; why: Refusal }> {
  const refuse = (why: Refusal) => ({ ok: false, why }) as const;
  try {
    return await db.transaction(async (sql) => {
      // Locking the person makes their own requests take turns, so the limit cannot be passed.
      const person = (await sql.query<{ invited: boolean }>(
        `select invited_at is not null or role = 'owner' as invited from people
         where id = $1 and blocked_at is null and deleted_at is null for update`, [personId])).rows[0];
      if (!person) return refuse('not_allowed');
      if (!person.invited) return refuse('not_invited');
      const task = (await sql.query<{ state: string }>(
        'select p.state from tasks t join projects p on p.id = t.project_id where t.id = $1 for share of p', [taskId])).rows[0];
      if (!task) return refuse('unknown_task');
      if (task.state !== 'open') return refuse('project_closed');
      const { count } = (await sql.query<{ count: number }>(
        'select count(*)::int as count from reservations where person_id = $1 and ended_at is null', [personId])).rows[0]!;
      if (count >= MAX_IN_PROGRESS) return refuse('too_many');

      const reservation = (await sql.query<Reservation>(
        `insert into reservations (task_id, person_id, code, created_at, expires_at)
         values ($1, $2, $3, $4, $5) returning *`,
        [taskId, personId, newCode(), now, new Date(now.getTime() + TIME_TO_START)])).rows[0]!;
      await note(sql, personId, 'reserved', `reservation:${reservation.id}`, { task: taskId });
      return { ok: true, reservation } as const;
    });
  } catch (error) {
    const rule = brokenRule(error);
    if (rule === 'one_holder_per_task') return refuse('taken');
    if (rule === 'one_unstarted_per_person') return refuse('unfinished');
    throw error;
  }
}

/**
 * Applies one event inside an open transaction. Returns null, and notes it,
 * if the event is not possible. `personId` is null when the site acts by itself.
 */
export async function applyEvent(
  sql: Sql, reservationId: number, event: Event, personId: number | null, now = new Date(),
): Promise<Reservation | null> {
  const current = (await sql.query<Reservation>('select * from reservations where id = $1 for update', [reservationId])).rows[0];
  if (!current) return null;
  const subject = `reservation:${reservationId}`;
  const result = current.ended_at ? null : next({ status: current.status, expiresAt: current.expires_at }, event, now);
  if (!result) {
    await note(sql, personId, 'event_refused', subject, { event, status: current.status, ended: current.end_reason });
    return null;
  }
  const changed = (await (result.active
    ? sql.query<Reservation>('update reservations set status = $2, expires_at = $3 where id = $1 returning *',
      [reservationId, result.status, result.expiresAt])
    : sql.query<Reservation>('update reservations set ended_at = $2, end_reason = $3 where id = $1 returning *',
      [reservationId, now, result.reason]))).rows[0]!;
  await note(sql, personId, event, subject);
  return changed;
}

/** Frees the tasks whose time is over, except in some projects, or only in some. Returns how many. */
export async function expireAll(db: Database, now = new Date(), except: number[] = [], only: number[] | null = null): Promise<number> {
  const late = (await db.query<{ id: number }>(
    `select r.id from reservations r join tasks t on t.id = r.task_id
     where r.ended_at is null and r.expires_at <= $1 and t.project_id <> all($2::bigint[])
       and ($3::bigint[] is null or t.project_id = any($3)) order by r.id`, [now, except, only])).rows;
  let count = 0;
  for (const { id } of late) {
    // Read again under lock: work may have arrived in the meantime.
    count += await db.transaction(async (sql) => {
      const still = (await sql.query(
        'select 1 from reservations where id = $1 and ended_at is null and expires_at <= $2 for update', [id, now])).rows.length;
      return still && (await applyEvent(sql, id, 'expired', null, now)) ? 1 : 0;
    });
  }
  return count;
}

/** Gives a task back. Only the person who holds it can. */
export async function giveBack(db: Database, personId: number, reservationId: number, now = new Date()): Promise<boolean> {
  return db.transaction(async (sql) => {
    const own = (await sql.query('select 1 from reservations where id = $1 and person_id = $2 and ended_at is null for update',
      [reservationId, personId])).rows.length;
    return own > 0 && (await applyEvent(sql, reservationId, 'cancelled', personId, now)) !== null;
  });
}
