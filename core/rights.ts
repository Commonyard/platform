export type Person = { id: number; role: 'contributor' | 'owner'; blocked: boolean };
export type Action =
  | 'see_projects'
  | 'reserve_task' | 'see_own_work' | 'cancel_own_work' | 'edit_own_account' | 'delete_own_account'
  | 'propose_project'
  | 'create_project' | 'stop_project' | 'import_tasks' | 'judge_work' | 'block_person';

const EVERYONE: Action[] = ['see_projects'];
// A blocked person can still leave: their data is theirs.
const BLOCKED: Action[] = [...EVERYONE, 'see_own_work', 'cancel_own_work', 'delete_own_account'];
const CONTRIBUTOR: Action[] = [...BLOCKED, 'reserve_task', 'propose_project', 'edit_own_account'];
const OWNER: Action[] = [...CONTRIBUTOR, 'create_project', 'stop_project', 'import_tasks', 'judge_work', 'block_person'];

/** Anything not listed is refused. `null` is a visitor who is not signed in. */
export function may(person: Person | null, action: Action): boolean {
  if (!person) return EVERYONE.includes(action);
  if (person.blocked) return BLOCKED.includes(action);
  return (person.role === 'owner' ? OWNER : CONTRIBUTOR).includes(action);
}
