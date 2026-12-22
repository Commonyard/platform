import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { frameLink } from '../../../../core/roles.ts';
import { findProposal, mayEdit } from '../../../../db/proposals.ts';
import { changeProposal } from '../../../proposer/actions.ts';
import { DocForm } from '../../../proposer/forms.tsx';
import { allowed, database } from '../../../server.ts';
import { t } from '../../../texts/fr.ts';

type Props = { params: Promise<{ slug: string }> };
export const metadata: Metadata = { title: t.propose.frame };

export default async function FramePage({ params }: Props) {
  const { slug } = await params;
  const person = await allowed('propose_project', `/projets/${encodeURIComponent(slug)}/cadrer`);
  const proposal = await findProposal(await database(), slug);
  if (!proposal) redirect(`/projets/${encodeURIComponent(slug)}`); // started since, or never existed
  if (!mayEdit(person, proposal)) notFound();
  const f = t.propose;
  return (
    <section className="wide narrow opening">
      <span className={`tag ${proposal.state === 'proposed' ? 'active' : ''}`}>{t.manage.projectStates[proposal.state]}</span>
      <h1 className="page">{proposal.name}</h1>
      <p className="lead">{proposal.purpose}</p>
      <ol className="todo">
        <li>
          <h2>{f.steps.frame.title}</h2><p className="soft">{f.steps.frame.text}</p>
          {/* Their own words only: nobody opens their Claude with a text written by someone else. */}
          {person.id === proposal.author?.id && <a className="button strong large" href={frameLink(proposal)} target="_blank" rel="noopener">{f.frame}</a>}
        </li>
        <li><h2>{f.steps.paste.title}</h2><p className="soft">{f.steps.paste.text}</p><DocForm project={proposal.slug} purpose={proposal.purpose} doc={proposal.doc} /></li>
        <li>
          <h2>{f.steps.show.title}</h2><p className="soft">{proposal.doc ? f.steps.show.text : f.steps.show.notYet}</p>
          {proposal.doc && (
            <form action={changeProposal} className="actions">
              <input type="hidden" name="projet" value={proposal.slug} />
              {proposal.state === 'draft'
                ? <button className="button strong" name="action" value="show">{f.show}</button>
                : <><Link className="button strong" href={`/projets/${proposal.slug}`}>{f.see}</Link><button className="button" name="action" value="hide">{f.hide}</button></>}
            </form>
          )}
        </li>
      </ol>
      {proposal.state === 'draft' && (
        <details className="panel above">
          <summary>{f.delete}</summary>
          <form action={changeProposal}><input type="hidden" name="projet" value={proposal.slug} /><p>{f.deleteText}</p><button className="button danger" name="action" value="delete">{f.delete}</button></form>
        </details>
      )}
    </section>
  );
}
