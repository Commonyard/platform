import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { findProject, findTask } from '../../../../../db/reading.ts';
import { taskPicture } from '../../../../../db/review.ts';
import { keepUp } from '../../../../keep-up.ts';
import { demo, database, visitor } from '../../../../server.ts';
import { t } from '../../../../texts/fr.ts';
import { takeTask } from '../../../../mes-taches/actions.ts';

type Props = { params: Promise<{ slug: string; number: string }>; searchParams: Promise<Record<string, unknown>> };

const find = cache(async (slug: string, number: string) => {
  if (!/^[1-9]\d{0,6}$/.test(number)) return null;
  await keepUp();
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

export default async function TaskPage({ params, searchParams }: Props) {
  const { slug, number } = await params;
  const found = await find(slug, number);
  if (!found) notFound();
  const { project, task } = found;
  const name = task.holder?.name ?? '';
  const isMine = task.holder !== null && task.holder.id === (await visitor())?.id && task.state !== 'accepted';
  const hasPicture = task.state === 'accepted' && await taskPicture(await database(), project.slug, task.number) !== null;
  const { refus } = await searchParams;
  const refusal = typeof refus === 'string' && Object.hasOwn(t.task.refused, refus) ? t.task.refused[refus as keyof typeof t.task.refused] : null;
  return (
    <section className="wide two top-aligned opening">
      <div>
        <p className="path"><Link className="text" href={`/projets/${project.slug}`}>{project.name}</Link> <span className="soft">{t.task.number(task.number)}</span></p>
        <h1 className="page">{task.title}</h1>
        <h2 className="less above">{t.task.todo}</h2>
        <p className="brief">{task.brief}</p>
        {hasPicture && <img className="cover result-picture" src={`/projets/${project.slug}/taches/${task.number}/image`} alt={t.task.picture(task.title)} />}
      </div>
      <div className="panel">
        <span className={`tag ${task.state === 'free' ? '' : task.state === 'accepted' ? 'done' : 'active'}`}>{t.task.states[task.state]}</span>
        {task.state === 'free' && (
          <>
            <h2 className="less">{t.task.freeTitle}</h2>
            <p className="soft">{demo === 'public' ? t.task.closed : t.task.freeText}</p>
            {demo !== 'public' && (
              <form action={takeTask}>
                <input type="hidden" name="projet" value={project.slug} /><input type="hidden" name="numero" value={task.number} />
                <button className="button strong large">{t.task.take}</button>
              </form>
            )}
          </>
        )}
        {task.state === 'accepted' && <><h2 className="less">{t.task.doneTitle}</h2><p className="soft">{t.task.done(name)}</p></>}
        {isMine && <><h2 className="less">{t.task.mineTitle}</h2><div className="actions"><Link className="button strong" href="/mes-taches">{t.task.mineLink}</Link></div></>}
        {!isMine && task.state !== 'free' && task.state !== 'accepted' && <><h2 className="less">{t.task.takenTitle}</h2><p className="soft">{t.task.taken(name)}</p></>}
        {refusal && <p className="bad" role="alert">{refusal}</p>}
        <p className="above-small"><Link className="text" href={`/projets/${project.slug}#taches`}>{t.task.others}</Link></p>
      </div>
    </section>
  );
}
