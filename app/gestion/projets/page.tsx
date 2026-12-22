import Link from 'next/link';
import { listManaged } from '../../../db/manage.ts';
import { allowed, database } from '../../server.ts';
import { github } from '../../settings.ts';
import { t } from '../../texts/fr.ts';

export default async function ProjectsPage() {
  await allowed('create_project', '/gestion/projets');
  const projects = await listManaged(await database());
  return (
    <>
      <div className="actions">
        <Link className="button strong" href="/proposer">{t.propose.title}</Link>
        {!await github() && <p className="message">{t.manage.noGithub}</p>}
      </div>
      {projects.length === 0 && <p className="lead">{t.manage.noProject}</p>}
      <ul className="rows">
        {projects.map((p) => (
          <li key={p.id}><Link href={p.state === 'proposed' ? `/projets/${p.slug}` : `/gestion/projets/${p.slug}`}><b>{p.name}</b>{p.state !== 'proposed' && <span className="small soft">{t.manage.taskCount(p.accepted, p.tasks)}</span>}<span className={`tag ${p.state === 'open' ? 'active' : ''}`}>{t.manage.projectStates[p.state]}</span></Link></li>
        ))}
      </ul>
    </>
  );
}
