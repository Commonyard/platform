import type { Database } from '../db/database.ts';
import type { Github } from '../github/client.ts';

/** Gives access to people who hold a task in this project, and takes it back from those who must leave. */
export async function updateMembers(db: Database, github: Github, project: { id: number; repo_name: string }): Promise<void> {
  const { rows: arriving } = await db.query<{ id: number; login: string }>(
    `select distinct h.id, h.github_login as login
     from reservations r join tasks t on t.id = r.task_id join people h on h.id = r.person_id
     where t.project_id = $1 and r.ended_at is null and h.blocked_at is null and h.deleted_at is null
       and not exists (select 1 from project_members m where m.project_id = $1 and m.person_id = h.id)`, [project.id]);
  for (const { id, login } of arriving) {
    const state = await github.invite(project.repo_name, login);
    await db.query('insert into project_members (project_id, person_id, github_login, state) values ($1, $2, $3, $4) on conflict do nothing', [project.id, id, login, state]);
  }
  const { rows: pending } = await db.query<{ person_id: number; github_login: string }>(
    `select person_id, github_login from project_members where project_id = $1 and state = 'pending'`, [project.id]);
  for (const { person_id, github_login: login } of pending) {
    if (await github.hasJoined(project.repo_name, login)) {
      await db.query(`update project_members set state = 'joined' where project_id = $1 and person_id = $2 and state = 'pending'`, [project.id, person_id]);
    }
  }
  await removeLeaving(db, github, project.id);
}

/** Takes access back, even in a stopped project. Without a project: everywhere. */
export async function removeLeaving(db: Database, github: Github, projectId: number | null = null): Promise<void> {
  const { rows } = await db.query<{ project_id: number; person_id: number; login: string; repo: string }>(
    `select m.project_id, m.person_id, m.github_login as login, p.repo_name as repo
     from project_members m join projects p on p.id = m.project_id
     where m.state = 'leaving' and ($1::bigint is null or p.id = $1) order by p.id`, [projectId]);
  for (const { project_id, person_id, login, repo } of rows) {
    try {
      await github.remove(repo, login);
      await db.query(`delete from project_members where project_id = $1 and person_id = $2 and state = 'leaving'`, [project_id, person_id]);
    } catch (error) {
      console.error(`access not removed yet in ${repo}:`, (error as Error).message); // the others must not wait
    }
  }
}
