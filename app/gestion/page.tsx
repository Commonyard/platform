import Link from 'next/link';
import { listToReview } from '../../db/review.ts';
import { When } from '../parts/pieces.tsx';
import { allowed, database } from '../server.ts';
import { t } from '../texts/fr.ts';

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  await allowed('judge_work', '/gestion');
  const works = await listToReview(await database());
  return (
    <>
      {'fait' in (await searchParams) && <p className="message" role="status">{t.manage.outcome.done}</p>}
      {works.length === 0 && <p className="lead">{t.manage.none}</p>}
      <ul className="cards reviews">
        {works.map((w) => (
          <li key={w.id}>
            <Link className="card" href={`/gestion/contributions/${w.id}`}>
              {w.hasPicture ? <img className="cover" src={`/gestion/contributions/${w.id}/image`} alt="" /> : <div className="blank">{t.manage.noPicture}</div>}
              <div><h3>{w.title}</h3><p className="soft">{w.project}</p><p className="small soft">{t.manage.from(w.person)}, <When at={w.since} /></p></div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
