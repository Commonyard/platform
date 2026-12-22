import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { bricks, findProject } from '../../../db/reading.ts';
import { Cover } from '../../parts/pieces.tsx';
import { TaskList } from '../../parts/task-list.tsx';
import { Wall } from '../../parts/wall.tsx';
import { database } from '../../server.ts';
import { t } from '../../texts/fr.ts';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await findProject(await database(), (await params).slug);
  return project ? { title: project.name, description: project.purpose } : {};
}

export default async function ProjectPage({ params }: Props) {
  const db = await database();
  const project = await findProject(db, (await params).slug);
  if (!project) notFound();
  const tasks = await bricks(db, project.id, 5000);
  return (
    <>
      <section className="wide split">
        <div>
          <h1 className="page">{project.name}</h1>
          <p className="lead">{project.purpose}</p>
          <div className="actions"><a className="button strong large" href="#taches">{t.project.help}</a></div>
          <p className="small soft">{t.project.note}</p>
        </div>
        <Cover project={project} />
      </section>
      <section className="ground">
        <p className="wide caption"><b>{t.project.progress(project.accepted, project.total)}</b>, {t.project.free(project.free)}</p>
        <Wall bricks={tasks.length > 60 ? [...tasks.filter((b) => b.state !== 'free').slice(-45), ...tasks.filter((b) => b.state === 'free').slice(0, 15)] : tasks} label={t.project.all} />
      </section>
      <section className="wide space" id="taches"><h2>{t.project.all}</h2><TaskList tasks={tasks} /></section>
    </>
  );
}
