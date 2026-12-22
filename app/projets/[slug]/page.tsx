import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findProject, taskRows } from '../../../db/reading.ts';
import { keepUp } from '../../keep-up.ts';
import { Cover, Progress } from '../../parts/pieces.tsx';
import { TaskList } from '../../parts/task-list.tsx';
import { database } from '../../server.ts';
import { t } from '../../texts/fr.ts';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await findProject(await database(), (await params).slug);
  return project ? { title: project.name, description: project.purpose } : {};
}

export default async function ProjectPage({ params }: Props) {
  await keepUp();
  const db = await database();
  const project = await findProject(db, (await params).slug);
  if (!project) notFound();
  const tasks = await taskRows(db, project.id);
  return (
    <>
      <section className="wide split">
        <div>
          <h1 className="page">{project.name}</h1>
          <p className="lead">{project.purpose}</p>
          <Progress project={project} />
          <p className="facts"><span>{t.project.progress(project.accepted, project.total)}</span><b>{t.project.free(project.free)}</b></p>
          {project.free > 0 && <div className="actions"><a className="button strong large" href="#taches">{t.project.help}</a></div>}
        </div>
        <Cover project={project} />
      </section>
      <section className="wide bottom" id="taches"><h2>{t.project.all}</h2><TaskList slug={project.slug} tasks={tasks} /></section>
    </>
  );
}
