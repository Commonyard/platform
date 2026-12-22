import Link from 'next/link';
import { listProjects, type ProjectSummary } from '../db/reading.ts';
import { House, type HouseLook } from './parts/house.tsx';
import { Bar, Cover, Dots, Legend } from './parts/pieces.tsx';
import { database } from './server.ts';
import { t } from './texts/fr.ts';

const HOUSES: HouseLook[] = [
  { floors: 4, wall: '#f3e6cd', roof: '#5b6670', shutters: '#7f97a3', shop: '#b5452f' },
  { floors: 5, wall: '#ffcf4d', roof: '#7a3b2e', shutters: '#fff3d0' },
  { floors: 4, wall: '#ff9d82', roof: '#5b6670', shutters: '#ffe1d6', built: 2 },
  { floors: 3, wall: '#a9dcc3', roof: '#7a3b2e', shutters: '#e5f6ee', shop: '#2d4a3e' },
  { floors: 4, empty: true },
];

function Street() {
  return (
    <figure>
      <ol className="street" role="img" aria-label={t.home.picture}>
        {t.home.street.map(({ name, state }, i) => (
          <li key={name} className={`lot${i}`}><span className="label"><b>{name}</b>{state}</span><House {...HOUSES[i]!} /></li>
        ))}
      </ol>
      <figcaption>{t.home.pictureCaption}</figcaption>
    </figure>
  );
}

function Steps() {
  const { tasks, message, added, by } = t.home.example;
  const pictures = [
    <div key="a" className="picture">
      <ul className="ticket list">
        {tasks.map((task, i) => <li key={task}><b>{task}</b><span className={`tag ${i === 2 ? '' : 'active'}`}>{i === 2 ? t.task.states.free : t.task.states.reserved}</span></li>)}
      </ul>
    </div>,
    <div key="b" className="picture">
      <div className="ticket write">{message}<svg viewBox="0 0 40 40" width="40" height="40"><rect width="40" height="40" rx="12" fill="#2448e0" /><path d="M20 29V12M12.500 19L20 11.500 27.500 19" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
    </div>,
    <div key="c" className="picture result"><House floors={3} wall="#c6b8ff" roof="#5b6670" shutters="#efeaff" shop="#2448e0" /><div><span className="tag done">{added}</span><b>{by}</b></div></div>,
  ];
  return (
    <section className="wide space" id="comment">
      <h2 className="middle">{t.home.stepsTitle}</h2>
      <ol className="three">
        {t.home.steps.map((step, i) => (
          <li key={step.title}><div aria-hidden="true">{pictures[i]}</div><h3>{i + 1}. {step.title}</h3><p className="soft">{step.text}</p></li>
        ))}
      </ol>
      <p className="needs">{t.home.needs}</p>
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
        <Street />
      </section>
      <Steps />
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
          <h2>{t.home.done(all.accepted, all.free)}</h2>
          <Legend />
          <div className="actions"><a className="button strong large" href="#projets">{t.home.choose}</a></div>
        </section>
      )}
    </>
  );
}
