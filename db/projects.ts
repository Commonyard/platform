import type { NewTask } from '../core/tasks.ts';
import { brokenRule, type Database } from './database.ts';
import { note } from './reservations.ts';

/** Adds a whole list of tasks, or none of them. */
export async function addTasks(
  db: Database, projectId: number, personId: number, tasks: NewTask[],
): Promise<{ ok: true; added: number } | { ok: false; why: 'number_used' }> {
  try {
    return await db.transaction(async (sql) => {
      await sql.query(
        `insert into tasks (project_id, number, title, brief)
         select $1, x.number, x.title, x.brief
         from jsonb_to_recordset($2::jsonb) as x (number integer, title text, brief text)`,
        [projectId, JSON.stringify(tasks)]);
      await note(sql, personId, 'tasks_added', `project:${projectId}`, { count: tasks.length });
      return { ok: true, added: tasks.length } as const;
    });
  } catch (error) {
    if (brokenRule(error) === 'tasks_project_id_number_key') return { ok: false, why: 'number_used' };
    throw error;
  }
}
