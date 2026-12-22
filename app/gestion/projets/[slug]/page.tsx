import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { splitLink } from '../../../../core/roles.ts';
import { findManaged } from '../../../../db/manage.ts';
import { allowed, database, demo } from '../../../server.ts';
import { t } from '../../../texts/fr.ts';
import { continueProject, runProject } from '../../actions.ts';
import { TasksForm } from '../../forms.tsx';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, unknown>> };

export default async function ManageProjectPage({ params, searchParams }: Props) {
  await allowed('create_project', '/gestion/projets');
  const project = await findManaged(await database(), (await params).slug);
  if (!project) notFound();
  if (project.state === 'proposed') redirect(`/projets/${project.slug}`);
  const { suite } = await searchParams;
  const reached = t.manage.steps.findIndex(([step]) => step === project.step);
  return (
    <div className="narrow reviews">
      <span className={`tag ${project.state === 'open' ? 'active' : ''}`}>{t.manage.projectStates[project.state]}</span>
      <h2>{project.name}</h2>
      <p className="lead">{project.purpose}</p>
      {project.state === 'creating' ? (
        <>
          {typeof suite === 'string' && Object.hasOwn(t.manage.creation, suite) && <p className="message bad" role="alert">{t.manage.creation[suite as keyof typeof t.manage.creation]}</p>}
          <ol className="setup">{t.manage.steps.map(([step, text], i) => <li key={step} className={i <= reached ? 'ok' : undefined}>{text}</li>)}</ol>
          <form action={continueProject} className="fields"><button className="button strong large" name="projet" value={project.slug}>{t.manage.continue}</button></form>
        </>
      ) : (
        <>
          <p>{t.manage.taskCount(project.accepted, project.tasks)}</p>
          <div className="actions">
            {project.state === 'open' && <Link className="button" href={`/projets/${project.slug}`}>{t.manage.seePage}</Link>}
            {!demo && <a className="button" href={`https://github.com/${project.repository}`} target="_blank" rel="noopener">{t.manage.seeRepo}</a>}
          </div>
          {!demo && project.repository && project.tasks > 0 && (
            <div className="actions"><a className="button" href={splitLink({ name: project.name, repository: project.repository }, project.lastNumber)} target="_blank" rel="noopener">{t.manage.split}</a></div>
          )}
          <TasksForm project={project.slug} isNew={project.tasks === 0} />
          <form action={runProject} className="panel above">
            <input type="hidden" name="id" value={project.id} />
            {project.state === 'open'
              ? <><p>{t.manage.stopText}</p><div className="actions"><button className="button on-panel" name="marche" value="non">{t.manage.stop}</button></div></>
              : <button className="button strong" name="marche" value="oui">{t.manage.start}</button>}
          </form>
        </>
      )}
    </div>
  );
}
