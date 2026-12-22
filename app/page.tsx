import Link from 'next/link';
import { bricks, listProjects, sampleOf, type ProjectSummary } from '../db/reading.ts';
import { Cover } from './parts/pieces.tsx';
import { TryIt } from './parts/try-it.tsx';
import { TinyWall, Wall } from './parts/wall.tsx';
import { database } from './server.ts';
import { t } from './texts/fr.ts';

function ProjectRow({ project }: { project: ProjectSummary }) {
  return (
    <li>
      <Link className="project" href={`/projets/${project.slug}`}>
        <Cover project={project} />
        <div>
          <h3>{project.name}</h3>
          <p>{project.purpose}</p>
          <TinyWall {...project} />
          <p className="small soft">{t.project.progress(project.accepted, project.total)}, {t.project.free(project.free)}</p>
        </div>
      </Link>
    </li>
  );
}

export default async function Home() {
  const db = await database();
  const [projects, all] = await Promise.all([listProjects(db), bricks(db)]);
  const free = projects.reduce((n, p) => n + p.free, 0);
  return (
    <>
      <section className="hero">
        <div className="wide">
          <h1>{t.home.title[0]}<br />{t.home.title[1]}</h1>
          <p className="lead">{t.home.lead}</p>
          <div className="actions"><a className="button strong large" href="#projets">{t.home.choose}</a><a className="button large" href="#comment">{t.nav.how}</a></div>
        </div>
        {all.length > 0 && <><p className="wide caption">{t.home.wall}</p><Wall bricks={sampleOf(all, 26)} builds label={t.home.wall} /></>}
      </section>
      <section className="wide space" id="comment"><h2>{t.tryIt.title}</h2><TryIt /></section>
      <section className="wide" id="projets">
        <h2>{t.home.projects}</h2>
        {projects.length === 0 && <p className="lead">{t.home.noProject}</p>}
        <ul className="projects">{projects.map((p) => <ProjectRow key={p.id} project={p} />)}</ul>
      </section>
      <section className="wide space questions">
        <h2>{t.home.questionsTitle}</h2>
        <div>{t.home.questions.map(([question, answer]) => <details key={question} name="questions"><summary>{question}</summary><p>{answer}</p></details>)}</div>
      </section>
      <section className="end">
        <div className="wide"><h2>{t.home.end(free)}</h2><a className="button large" href="#projets">{t.home.choose}</a></div>
      </section>
    </>
  );
}
