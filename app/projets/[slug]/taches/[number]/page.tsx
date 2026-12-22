import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { findProject, findTask } from '../../../../../db/reading.ts';
import { database } from '../../../../server.ts';
import { t } from '../../../../texts/fr.ts';

type Props = { params: Promise<{ slug: string; number: string }> };

const find = cache(async (slug: string, number: string) => {
  if (!/^[1-9]\d{0,6}$/.test(number)) return null;
  const db = await database();
  const project = await findProject(db, slug);
  const task = project && await findTask(db, project.id, Number(number));
  return task ? { project, task } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, number } = await params;
  const found = await find(slug, number);
  return found ? { title: `${found.task.title}, ${found.project.name}` } : {};
}

export default async function TaskPage({ params }: Props) {
  const { slug, number } = await params;
  const found = await find(slug, number);
  if (!found) notFound();
  const { project, task } = found;
  const name = task.holder?.name ?? '';
  return (
    <section className="wide two top-aligned opening">
      <div>
        <p className="path"><Link className="text" href={`/projets/${project.slug}`}>{project.name}</Link> <span className="soft">{t.task.number(task.number)}</span></p>
        <h1 className="page">{task.title}</h1>
        <h2 className="less above">{t.task.todo}</h2>
        <p className="brief">{task.brief}</p>
      </div>
      <div className="panel">
        <span className={`tag ${task.state === 'free' ? '' : task.state === 'accepted' ? 'done' : 'active'}`}>{t.task.states[task.state]}</span>
        {task.state === 'free' && <><h2 className="less">{t.task.freeTitle}</h2><p className="soft">{t.task.soon}</p></>}
        {task.state === 'accepted' && <><h2 className="less">{t.task.doneTitle}</h2><p className="soft">{t.task.done(name)}</p></>}
        {task.state !== 'free' && task.state !== 'accepted' && <><h2 className="less">{t.task.takenTitle}</h2><p className="soft">{t.task.taken(name)}</p></>}
        <div className="actions"><Link className="button strong" href={`/projets/${project.slug}#taches`}>{t.task.others}</Link></div>
      </div>
    </section>
  );
}
