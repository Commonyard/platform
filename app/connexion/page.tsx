import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { safeReturn } from '../../github/sign-in.ts';
import { SAMPLE_OWNER, SAMPLE_PEOPLE } from '../../db/samples.ts';
import { demo, githubApp, visitor } from '../server.ts';
import { t } from '../texts/fr.ts';
import { enterAsSample } from './actions.ts';

export const metadata: Metadata = { title: t.signIn.title };

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { retour, erreur } = await searchParams;
  const back = safeReturn(retour);
  if (await visitor()) redirect(back);
  return (
    <section className="wide narrow opening">
      <h1 className="page">{t.signIn.title}</h1>
      <p className="lead">{t.signIn.lead}</p>
      {erreur !== undefined && <p className="message bad" role="alert">{t.signIn.failed}</p>}
      <ul className="points">{t.signIn.points.map((p) => <li key={p}>{p}</li>)}</ul>
      {githubApp()
        // A plain link on purpose: Next.js would visit a <Link> in advance.
        ? <div className="actions"><a className="button strong large" href={`/connexion/github?retour=${encodeURIComponent(back)}`}>{t.signIn.button}</a></div>
        : demo !== 'local' && <p className="message">{demo ? t.signIn.closed : t.signIn.missing}</p>}
      {demo === 'local' && (
        <form action={enterAsSample} className="panel above">
          <p>{t.signIn.demo}</p>
          <input type="hidden" name="retour" value={back} />
          <div className="actions">
            {SAMPLE_PEOPLE.map((p) => <button key={p.id} className="button on-panel" name="personne" value={p.id}>{t.signIn.enterAs(p.name, p.id === SAMPLE_OWNER)}</button>)}
          </div>
        </form>
      )}
    </section>
  );
}
