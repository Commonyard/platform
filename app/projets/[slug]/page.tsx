import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { findProject, latestAccepted, listTasks } from '../../../db/reading.ts';
import { Cover, Dots, Legend, When } from '../../parts/pieces.tsx';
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
  const [tasks, latest] = await Promise.all([listTasks(db, project.id), latestAccepted(db, project.id)]);
  const free = tasks.filter((task) => task.state === 'free');
  const active = tasks.filter((task) => task.state !== 'free' && task.state !== 'accepted');
  const address = (number: number) => `/projets/${project.slug}/taches/${number}`;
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
      <section className="wide">
        <dl className="figures">
          {(['accepted', 'active', 'free'] as const).map((key) => (
            <div key={key}><dt>{t.project.figures[key][project[key] > 1 ? 1 : 0]}</dt><dd>{project[key]}</dd></div>
          ))}
        </dl>
        <Dots progress={project} className="row" />
        <Legend />
      </section>
      <section className="wide space two top-aligned" id="taches">
        <div>
          <h2>{t.project.freeTitle}</h2>
          {free.length === 0 && <p className="lead">{t.project.noFree}</p>}
          <ul className="tasks">
            {free.map((task) => <li key={task.number}><Link href={address(task.number)}><span className="soft">{task.number}</span><b>{task.title}</b></Link></li>)}
          </ul>
        </div>
        <div>
          {active.length > 0 && (
            <div className="panel">
              <h2 className="less">{t.project.activeTitle}</h2>
              <ul className="tasks">
                {active.map((task) => <li key={task.number}><Link href={address(task.number)}><b>{task.title}</b><span className="tag active">{t.task.states[task.state]}</span></Link></li>)}
              </ul>
            </div>
          )}
          <div className="panel">
            <h2 className="less">{t.project.latestTitle}</h2>
            {latest.length === 0 && <p className="soft">{t.project.noLatest}</p>}
            <ul className="tasks">
              {latest.map((work) => (
                <li key={work.number}>
                  <div><b>{work.title}</b><span className="small soft">{t.project.by} <PersonLink {...work.person} />, <When at={work.at} /></span></div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}

const PersonLink = ({ id, name }: { id: number; name: string }) => <Link className="text" href={`/personnes/${id}`}>{name}</Link>;
