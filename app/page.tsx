import Link from 'next/link';
import { listProposals } from '../db/proposals.ts';
import { listProjects } from '../db/reading.ts';
import { Cover, Progress } from './parts/pieces.tsx';
import { database } from './server.ts';
import { t } from './texts/fr.ts';

export default async function Home() {
  const db = await database();
  const [projects, proposals] = await Promise.all([listProjects(db), listProposals(db)]);
  return (
    <>
      <section className="wide hero">
        <h1>{t.home.title}</h1>
        <p className="lead">{t.home.lead}</p>
        <div className="actions"><a className="button strong large" href="#projets">{t.home.choose}</a><Link className="button large" href="/comment-participer">{t.nav.how}</Link></div>
      </section>
      <section className="wide bottom" id="projets">
        <h2>{t.home.projects}</h2>
        {projects.length === 0 && <p className="lead">{t.home.noProject}</p>}
        <ul className="cards">
          {projects.map((p) => (
            <li key={p.id}>
              <Link className="card" href={`/projets/${p.slug}`}>
                <Cover project={p} />
                <div>
                  <h3>{p.name}</h3>
                  <p className="soft">{p.purpose}</p>
                  <Progress project={p} />
                  <p className="facts"><span>{t.project.progress(p.accepted, p.total)}</span><b>{t.project.free(p.free)}</b></p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
        {proposals.length > 0 && (
          <div className="after">
            <h2>{t.propose.list}</h2>
            <p className="soft">{t.propose.listText}</p>
            <ul className="rows">{proposals.map((p) => <li key={p.id}><Link href={`/projets/${p.slug}`}><div><b>{p.name}</b><span className="soft">{p.purpose}</span></div></Link></li>)}</ul>
          </div>
        )}
        <div className="actions"><Link className="button" href="/proposer">{t.propose.title}</Link></div>
      </section>
    </>
  );
}
