import type { Metadata } from 'next';
import Link from 'next/link';
import { myProposals } from '../../db/proposals.ts';
import { allowed, database } from '../server.ts';
import { t } from '../texts/fr.ts';
import { ProposalForm } from './forms.tsx';

export const metadata: Metadata = { title: t.propose.title };

export default async function ProposePage() {
  const person = await allowed('propose_project', '/proposer');
  const mine = await myProposals(await database(), person.id);
  return (
    <section className="wide narrow opening">
      <h1 className="page">{t.propose.title}</h1>
      <p className="lead">{t.propose.lead}</p>
      {mine.length > 0 && (
        <div className="above">
          <h2 className="less">{t.propose.mine}</h2>
          <ul className="rows">
            {mine.map((p) => <li key={p.id}><Link href={`/projets/${p.slug}/cadrer`}><b>{p.name}</b><span className={`tag ${p.state === 'proposed' ? 'active' : ''}`}>{t.manage.projectStates[p.state]}</span></Link></li>)}
          </ul>
        </div>
      )}
      <ProposalForm />
    </section>
  );
}
