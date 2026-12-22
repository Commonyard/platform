import { createHash, randomBytes } from 'node:crypto';
import type { Person } from '../core/rights.ts';
import type { Database, Sql } from './database.ts';
import { leaveAll } from './manage.ts';
import { applyEvent, note } from './reservations.ts';

export type Account = Person & { displayName: string; githubLogin: string };
export type GithubAccount = { id: number; login: string };

const SESSION_DAYS = 30;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

/** Finds or creates the person behind a GitHub account. */
export async function signIn(
  db: Database, github: GithubAccount, ownerGithubId: number | null,
): Promise<{ personId: number; isNew: boolean }> {
  return db.transaction(async (sql) => {
    const role = github.id === ownerGithubId ? 'owner' : 'contributor';
    const row = (await sql.query<{ id: number; is_new: boolean }>(
      `insert into people (github_id, github_login, display_name, role, blocked_at)
       values ($1, $2, $2, $3, (select created_at from blocked_accounts where github_id = $1))
       on conflict (github_id) do update set github_login = excluded.github_login, role = excluded.role
       returning id, (xmax = 0) as is_new`,
      [github.id, github.login.slice(0, 40), role])).rows[0]!;
    if (row.is_new) await note(sql, row.id, 'joined', `person:${row.id}`);
    return { personId: row.id, isNew: row.is_new };
  });
}

/** Opens a session and returns its token, to be kept in the person's browser. */
export async function openSession(sql: Sql, personId: number, now = new Date()) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await sql.query('delete from sessions where expires_at <= $1', [now]);
  await sql.query('insert into sessions (token_hash, person_id, expires_at) values ($1, $2, $3)', [hash(token), personId, expiresAt]);
  return { token, expiresAt };
}

export async function readSession(sql: Sql, token: string, now = new Date()): Promise<Account | null> {
  return (await sql.query<Account>(
    `select p.id, p.role, p.blocked_at is not null as blocked, p.display_name as "displayName", p.github_login as "githubLogin"
     from sessions s join people p on p.id = s.person_id
     where s.token_hash = $1 and s.expires_at > $2 and p.deleted_at is null`, [hash(token), now])).rows[0] ?? null;
}

export const closeSession = (sql: Sql, token: string) =>
  sql.query('delete from sessions where token_hash = $1', [hash(token)]);

/** The name shown on the site: 1 to 40 characters, no invisible ones. Null if it cannot be used. */
export function readName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.normalize('NFC').replace(/\s+/g, ' ').trim();
  return name && [...name].length <= 40 && !/[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/u.test(name) ? name : null;
}

export const rename = (sql: Sql, personId: number, name: string) =>
  sql.query('update people set display_name = $2 where id = $1 and deleted_at is null', [personId, name]);

/** Removes the name and the GitHub account from the site. The accepted work stays, without a name. */
export async function deleteAccount(db: Database, personId: number, now = new Date()): Promise<void> {
  await db.transaction(async (sql) => {
    await sql.query('select 1 from people where id = $1 for update', [personId]);
    await sql.query(
      `insert into blocked_accounts (github_id)
       select github_id from people where id = $1 and blocked_at is not null and deleted_at is null
       on conflict do nothing`, [personId]);
    const { rows } = await sql.query<{ id: number }>('select id from reservations where person_id = $1 and ended_at is null order by id', [personId]);
    for (const { id } of rows) await applyEvent(sql, id, 'cancelled', personId, now);
    await leaveAll(sql, personId);
    await sql.query(`delete from projects where proposed_by = $1 and state = 'draft'`, [personId]);
    await sql.query('delete from sessions where person_id = $1', [personId]);
    await sql.query(
      `update people set github_id = null, github_login = null, display_name = 'Compte supprimé', role = 'contributor', deleted_at = $2
       where id = $1 and deleted_at is null`, [personId, now]);
    await note(sql, personId, 'left', `person:${personId}`);
  });
}
