import Link from 'next/link';
import { listProjects, type ProjectSummary } from '../db/reading.ts';
import { Bar, Cover, Dots } from './parts/pieces.tsx';
import { database } from './server.ts';
import { t } from './texts/fr.ts';

const HELPER_COLORS = ['#ffcf4d', '#ff9d82', '#a9dcc3'];

function Stage() {
  const { stageApp: app, helpers } = t.home;
  return (
    <figure>
      <div className="stage" role="img" aria-label={t.home.stage}>
        <div className="screen">
          <p>{app.text}</p>
          <div className="keys">
            {['ABCDE', 'FGHIJ', 'KLMNO', 'PQRST', 'UVWXY', 'Z ? !'].map((k, i) => <span key={k} className={i === 4 ? 'lit' : undefined}>{k}</span>)}
          </div>
          <div className="coming"><span>{app.suggest}</span><span>{app.speak}</span></div>
        </div>
        {helpers.map(({ who, does }, i) => (
          <div key={who} className={`helper h${i}`}>
            <svg viewBox="0 0 22 24"><path d="M2 2L20 11 12 13.5 8 22Z" fill={HELPER_COLORS[i]} stroke="#fff" strokeWidth="2" strokeLinejoin="round" /></svg>
            <span style={{ background: HELPER_COLORS[i] }}><b>{who}</b>{does}</span>
          </div>
        ))}
      </div>
      <figcaption>{t.home.stageCaption}</figcaption>
    </figure>
  );
}

function Steps({ first }: { first?: ProjectSummary }) {
  const pictures = [
    <div key="a" className="picture full">{first && <Cover project={first} />}</div>,
    <div key="b" className="picture"><div className="ticket"><span className="tag active">{t.task.states.reserved}</span><b>{t.home.reserved.task}</b><span className="soft">{t.home.reserved.left}</span></div></div>,
    <div key="c" className="picture"><pre className="code">{'function '}<i>lire</i>{'(phrase) {\n  const voix = '}<i>choisirVoix</i>{'()\n  voix.vitesse = 0.9\n  voix.'}<i>dire</i>{'(phrase)'}<em /></pre></div>,
  ];
  return (
    <section className="wide space" id="comment">
      <h2 className="middle">{t.home.stepsTitle}</h2>
      <ol className="three">
        {t.home.steps.map((step, i) => (
          <li key={step.title}><div aria-hidden="true">{pictures[i]}</div><h3>{step.title}</h3><p className="soft">{step.text}</p></li>
        ))}
      </ol>
    </section>
  );
}

function Featured({ project }: { project: ProjectSummary }) {
  return (
    <article className="featured">
      <Cover project={project} />
      <div>
        <h3 className="big">{project.name}</h3>
        <p className="lead">{project.purpose}</p>
        <Bar progress={project} />
        <div className="actions">
          <Link className="button strong" href={`/projets/${project.slug}#taches`}>{t.project.help}</Link>
          <Link className="button" href={`/projets/${project.slug}`} aria-label={`${t.project.more} : ${project.name}`}>{t.project.more}</Link>
        </div>
      </div>
    </article>
  );
}

export default async function Home() {
  const projects = await listProjects(await database());
  const [first, ...others] = projects;
  const sum = (key: 'total' | 'accepted' | 'active' | 'free') => projects.reduce((n, p) => n + p[key], 0);
  const all = { total: sum('total'), accepted: sum('accepted'), active: sum('active'), free: sum('free') };
  return (
    <>
      <section className="wide opening middle">
        <h1>{t.home.title[0]}<br />{t.home.title[1]}</h1>
        <p className="lead">{t.home.lead}</p>
        <div className="actions">
          <a className="button strong large" href="#projets">{t.home.choose}</a>
          <a className="button large" href="#comment">{t.nav.how}</a>
        </div>
        <Stage />
      </section>
      <Steps first={others[0] ?? first} />
      <section className="wide" id="projets">
        <h2>{t.home.projects}</h2>
        {first ? <Featured project={first} /> : <p className="lead">{t.home.noProject}</p>}
        <ul className="cards">
          {others.map((p) => (
            <li key={p.id}>
              <Link className="card" href={`/projets/${p.slug}`}><Cover project={p} /><h3>{p.name}</h3><p className="soft">{p.purpose}</p><Bar progress={p} /></Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="dark">
        <div className="wide space two">
          <div><h2>{t.home.checksTitle}</h2><p className="lead">{t.home.checksLead}</p></div>
          <ol className="checks">{t.home.checks.map((c, i) => <li key={c}><span aria-hidden="true">{i + 1}</span>{c}</li>)}</ol>
        </div>
      </section>
      {all.total > 0 && (
        <section className="wide space middle">
          <Dots progress={all} className="wall" />
          <h2>{t.home.done(all.accepted)}</h2>
          <p className="lead">{t.home.left(all.free)}</p>
          <div className="actions"><a className="button strong large" href="#projets">{t.home.choose}</a></div>
        </section>
      )}
    </>
  );
}
