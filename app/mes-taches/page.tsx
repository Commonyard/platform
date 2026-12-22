import type { Metadata } from 'next';
import Link from 'next/link';
import { brief, claudeLink, type Work } from '../../core/brief.ts';
import { myPast, myWork, type MyWork } from '../../db/reading.ts';
import { When } from '../parts/pieces.tsx';
import { keepUp } from '../keep-up.ts';
import { allowed, database, demo } from '../server.ts';
import { t } from '../texts/fr.ts';
import { giveTaskBack, pretend } from './actions.ts';
import { Copy, KeepFresh, TimeLeft } from './live.tsx';

export const metadata: Metadata = { title: t.mine.title };

export default async function MyTasksPage() {
  const person = await allowed('see_own_work', '/mes-taches');
  await keepUp();
  const db = await database();
  const [current, past] = await Promise.all([myWork(db, person.id), myPast(db, person.id)]);
  return (
    <section className="wide narrow opening">
      <h1 className="page">{t.mine.title}</h1>
      {current.length > 0 ? <KeepFresh /> : (
        <><p className="lead">{t.mine.none}</p><div className="actions"><Link className="button strong" href="/#projets">{t.mine.choose}</Link></div></>
      )}
      {current.map((work) => <OneWork key={work.id} work={work} />)}
      {past.length > 0 && (
        <div className="after">
          <h2 className="less">{t.mine.pastTitle}</h2>
          <ul className="rows">
            {past.map((p) => (
              <li key={p.id}>
                <Link href={`/projets/${p.slug}/taches/${p.number}`}>
                  <div><b>{p.title}</b><span className="small soft">{t.mine.past[p.reason]}, <When at={p.at} />{p.reason === 'refused' && p.message && <><br />{p.message}</>}</span></div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function OneWork({ work }: { work: MyWork }) {
  const { task, project, state, expiresAt, pullNumber } = work;
  return (
    <article className="work">
      <header>
        <div>
          <span className="tag active">{t.task.states[state]}</span>
          <h2 className="less"><Link href={`/projets/${project.slug}/taches/${task.number}`}>{task.title}</Link></h2>
          <p className="soft">{project.name}</p>
        </div>
        {expiresAt && <TimeLeft until={expiresAt.getTime()} minutes={Math.ceil((expiresAt.getTime() - Date.now()) / 60_000)} />}
      </header>
      <Path state={state} />
      {state === 'reserved' && <ToDo access={work.access} work={{ project: project.name, repository: project.repository, task, code: work.code }} />}
      {state === 'correction' && (
        <div className="fixing">
          <h3>{t.mine.correction.title}</h3>
          <ul>
            {work.problems.map((p) => <li key={p.kind + ('name' in p ? p.name : '')}>{t.mine.problem(p)}</li>)}
            {work.message && <li>{work.message}</li>}
          </ul>
          <p>{t.mine.correction.copy}</p>
          <pre className="told">{t.mine.fix(pullNumber ?? 0, work.problems, work.message)}</pre>
          <Copy text={t.mine.fix(pullNumber ?? 0, work.problems, work.message)} />
        </div>
      )}
      {(state === 'checking' || state === 'review') && <div className="fixing"><h3>{t.mine[state].title}</h3><p className="soft">{t.mine[state].text}</p></div>}
      {demo === 'local' && <Pretend work={work} />}
      <footer>
        {pullNumber !== null && !demo && <a className="text" href={`https://github.com/${project.repository}/pull/${pullNumber}`} target="_blank" rel="noopener">{t.mine.pull(pullNumber)}</a>}
        <form action={giveTaskBack}><button className="button" name="reservation" value={work.id}>{t.mine.giveBack}</button></form>
      </footer>
    </article>
  );
}

/** Where the work is, from taking the task to joining the project. */
function Path({ state }: { state: MyWork['state'] }) {
  const at = state === 'reserved' ? 0 : state === 'review' ? 2 : 1;
  return (
    <ol className="way">
      {t.mine.path.map((name, i) => <li key={name} className={i < at ? 'past' : i === at ? (state === 'correction' ? 'now wrong' : 'now') : undefined} aria-current={i === at ? 'step' : undefined}>{name}</li>)}
    </ol>
  );
}

function ToDo({ work, access }: { work: Work; access: MyWork['access'] }) {
  return (
    <ol className="todo">
      {access !== 'joined' && !demo && (
        <li>
          <h3>{t.mine.access.title}</h3>
          <p className="soft">{access ? t.mine.access.text : t.mine.access.soon}</p>
          {access && <a className="button" href={`https://github.com/${work.repository}/invitations`} target="_blank" rel="noopener">{t.mine.access.button}</a>}
        </li>
      )}
      <li><h3>{t.mine.read.title}</h3><p className="soft">{t.mine.read.text}</p><pre className="told">{brief(work)}</pre></li>
      <li>
        <h3>{t.mine.open.title}</h3>
        <p className="soft">{t.mine.open.text}</p>
        {demo === 'local' && <p>{t.mine.demo}</p>}
        <a className="button strong large" href={claudeLink(work)} target="_blank" rel="noopener">{t.mine.open.button}</a>
      </li>
      <li><h3>{t.mine.wait.title}</h3><p className="soft">{t.mine.wait.text}</p></li>
    </ol>
  );
}

function Pretend({ work: { id, state, pullNumber } }: { work: MyWork }) {
  if (state !== 'reserved' && pullNumber === null) return null;
  const possible = state === 'reserved' ? ['send'] as const : state === 'checking' ? ['pass', 'fail', 'touch'] as const : ['fix'] as const;
  return (
    <form action={pretend} className="pretend">
      <h3>{t.mine.pretend.title}</h3>
      <p className="soft small">{t.mine.pretend.text}</p>
      <input type="hidden" name="reservation" value={id} />
      <div className="actions">{possible.map((a) => <button key={a} className="button" name="action" value={a}>{t.mine.pretend[a]}</button>)}</div>
    </form>
  );
}
