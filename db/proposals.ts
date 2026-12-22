// A project before it starts: its author writes it, shows it, and the person in charge launches it.
import type { NewProject } from '../core/project.ts';
import { brokenRule, type Database, type Sql } from './database.ts';
import { note } from './reservations.ts';

export type Proposal = {
  id: number; slug: string; name: string; purpose: string; hasCover: boolean; doc: string; state: 'draft' | 'proposed';
  author: { id: number; name: string } | null;
  version: string; // changes with every word of the presentation
};
export type ProposalLine = Pick<Proposal, 'id' | 'slug' | 'name' | 'purpose' | 'state'>;
export type NotProposed = 'taken' | 'not_invited' | 'too_many';
type Editor = { id: number; role: 'contributor' | 'owner' };

const MAX_PROPOSALS = 5;
const VERSION = `md5(p.purpose || chr(10) || p.doc)`;

export async function propose(db: Database, personId: number, project: NewProject, cover: Buffer | null): Promise<{ ok: true } | { ok: false; why: NotProposed }> {
  const refuse = (why: NotProposed) => ({ ok: false, why }) as const;
  try {
    return await db.transaction(async (sql) => {
      const person = (await sql.query<{ invited: boolean }>(
        `select invited_at is not null or role = 'owner' as invited from people where id = $1 and blocked_at is null and deleted_at is null for update`, [personId])).rows[0];
      if (!person?.invited) return refuse('not_invited');
      const { count } = (await sql.query<{ count: number }>(
        `select count(*)::int as count from projects where proposed_by = $1 and state in ('draft', 'proposed')`, [personId])).rows[0]!;
      if (count >= MAX_PROPOSALS) return refuse('too_many');
      const { id } = (await sql.query<{ id: number }>(
        'insert into projects (slug, name, purpose, cover, proposed_by) values ($1, $2, $3, $4, $5) returning id',
        [project.slug, project.name, project.purpose, cover, personId])).rows[0]!;
      await note(sql, personId, 'project_drafted', `project:${id}`);
      return { ok: true } as const;
    });
  } catch (error) {
    if (brokenRule(error) === 'projects_slug_key') return refuse('taken');
    throw error;
  }
}

export async function findProposal(sql: Sql, slug: string): Promise<Proposal | null> {
  const row = (await sql.query<Omit<Proposal, 'author'> & { authorId: number | null; author: string | null }>(
    `select p.id, p.slug, p.name, p.purpose, p.cover is not null as "hasCover", p.doc, p.state, h.id as "authorId", h.display_name as author, ${VERSION} as version
     from projects p left join people h on h.id = p.proposed_by where p.slug = $1 and p.state in ('draft', 'proposed')`, [slug])).rows[0];
  if (!row) return null;
  const { authorId, author, ...proposal } = row;
  return { ...proposal, author: authorId === null ? null : { id: authorId, name: author! } };
}

/** The author, or the person in charge. */
export const mayEdit = (person: Editor | null, proposal: Pick<Proposal, 'author'>) =>
  person !== null && (person.role === 'owner' || person.id === proposal.author?.id);

const LINE = 'select id, slug, name, purpose, state from projects';
export const listProposals = async (sql: Sql) =>
  (await sql.query<ProposalLine>(`${LINE} where state = 'proposed' order by id desc limit 100`)).rows;
export const myProposals = async (sql: Sql, personId: number) =>
  (await sql.query<ProposalLine>(`${LINE} where proposed_by = $1 and state in ('draft', 'proposed') order by id desc`, [personId])).rows;

/** Changes a proposal only if this person may. Returns false when nothing changed. */
async function change(db: Database, by: Editor, id: number, action: string, text: string, values: unknown[]): Promise<boolean> {
  return db.transaction(async (sql) => {
    const changed = (await sql.query(
      `${text} where id = $1 and ($2 or proposed_by = $3) and state in ('draft', 'proposed') returning id`,
      [id, by.role === 'owner', by.id, ...values])).rows.length > 0;
    if (changed) await note(sql, by.id, action, `project:${id}`);
    return changed;
  });
}
export const writeProposal = (db: Database, by: Editor, id: number, purpose: string, doc: string) =>
  change(db, by, id, 'project_written', 'update projects set purpose = $4, doc = $5', [purpose, doc]);
/** Without a presentation there is nothing to read, so nothing to show. */
export const showProposal = (db: Database, by: Editor, id: number, shown: boolean) =>
  change(db, by, id, shown ? 'project_proposed' : 'project_withdrawn', `update projects set state = case when $4 and doc <> '' then 'proposed' else 'draft' end`, [shown]);
export const deleteProposal = (db: Database, by: Editor, id: number) => change(db, by, id, 'project_deleted', 'delete from projects', []);

/** `version` is what the person in charge was reading: the presentation goes to the repository, and every Claude reads it there. */
export async function launch(db: Database, ownerId: number, id: number, version: string): Promise<boolean> {
  return db.transaction(async (sql) => {
    const started = (await sql.query(
      `update projects p set state = 'creating' where id = $1 and state = 'proposed' and ${VERSION} = $2 returning id`, [id, version])).rows.length > 0;
    if (started) await note(sql, ownerId, 'project_launched', `project:${id}`);
    return started;
  });
}
