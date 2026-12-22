import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { findPerson } from '../../../db/reading.ts';
import { When } from '../../parts/pieces.tsx';
import { tint } from '../../parts/wall.tsx';
import { database, visitor } from '../../server.ts';
import { t } from '../../texts/fr.ts';

type Props = { params: Promise<{ id: string }> };
const find = cache(async (id: string) => (/^[1-9]\d{0,14}$/.test(id) ? findPerson(await database(), Number(id)) : null));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const person = await find((await params).id);
  return person ? { title: person.name } : {};
}

export default async function PersonPage({ params }: Props) {
  const person = await find((await params).id);
  if (!person) notFound();
  const isMe = (await visitor())?.id === person.id;
  return (
    <section className="wide narrow opening">
      <span className={`face ${tint(person.id)}`} aria-hidden="true">{[...person.name][0]}</span>
      <h1 className="page">{person.name}</h1>
      <p className="lead">{t.person.work(person.work.length)}</p>
      {person.work.length === 0 && <p className="soft">{t.person.empty}</p>}
      <ul className="rows">
        {person.work.map((work) => (
          <li key={`${work.slug}/${work.number}`}>
            <Link href={`/projets/${work.slug}/taches/${work.number}`}>
              <div><b>{work.title}</b><span className="small soft">{work.project}, <When at={work.at} /></span></div>
            </Link>
          </li>
        ))}
      </ul>
      {isMe && <div className="actions"><Link className="button strong" href="/#projets">{t.person.you}</Link></div>}
    </section>
  );
}
