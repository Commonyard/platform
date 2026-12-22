import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { findProposal, mayEdit, type Proposal } from '../../../db/proposals.ts';
import { findProject, projectDoc, taskRows } from '../../../db/reading.ts';
import { launchProject } from '../../gestion/actions.ts';
import { keepUp } from '../../keep-up.ts';
import { Cover, Progress } from '../../parts/pieces.tsx';
import { Doc } from '../../parts/doc.tsx';
import { TaskList } from '../../parts/task-list.tsx';
import { database, visitor } from '../../server.ts';
import { t } from '../../texts/fr.ts';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, unknown>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const db = await database();
  const { slug } = await params;
  const proposal = await findProposal(db, slug);
  const project = proposal?.state === 'proposed' ? proposal : await findProject(db, slug);
  return project ? { title: project.name, description: project.purpose } : {};
}

export default async function ProjectPage({ params, searchParams }: Props) {
  await keepUp();
  const db = await database();
  const { slug } = await params;
  const project = await findProject(db, slug);
  if (!project) {
    const proposal = await findProposal(db, slug);
    if (proposal?.state === 'proposed') return <ProposalPage proposal={proposal} changed={(await searchParams).suite === 'change'} />;
    if (proposal && mayEdit(await visitor(), proposal)) redirect(`/projets/${proposal.slug}/cadrer`);
    notFound();
  }
  const [tasks, doc] = await Promise.all([taskRows(db, project.id), projectDoc(db, project.id)]);
  return (
    <>
      <section className="wide split">
        <div>
          <h1 className="page">{project.name}</h1>
          <p className="lead">{project.purpose}</p>
          <Progress project={project} />
          <p className="facts"><span>{t.project.progress(project.accepted, project.total)}</span><b>{t.project.free(project.free)}</b></p>
          {project.free > 0 && <div className="actions"><a className="button strong large" href="#taches">{t.project.help}</a></div>}
        </div>
        <Cover project={project} />
      </section>
      <section className="wide bottom" id="taches"><h2>{t.project.all}</h2><TaskList slug={project.slug} tasks={tasks} />
        {doc && <div className="questions after"><details><summary>{t.propose.readDoc}</summary><Doc text={doc} name={project.name} /></details></div>}
      </section>
    </>
  );
}

/** Everyone can read it. The person in charge launches it from here, after reading. */
async function ProposalPage({ proposal, changed }: { proposal: Proposal; changed: boolean }) {
  const person = await visitor();
  return (
    <section className="wide narrow opening">
      <span className="tag active">{t.manage.projectStates.proposed}</span>
      <h1 className="page">{proposal.name}</h1>
      <p className="lead">{proposal.purpose}</p>
      {proposal.author && <p className="small soft above-small">{t.propose.by(proposal.author.name)}</p>}
      {mayEdit(person, proposal) && <div className="actions"><Link className="button" href={`/projets/${proposal.slug}/cadrer`}>{t.propose.edit}</Link></div>}
      {changed && <p className="message bad" role="alert">{t.propose.changed}</p>}
      <Doc text={proposal.doc} name={proposal.name} />
      {person?.role === 'owner' && (
        <form action={launchProject} className="panel after">
          <input type="hidden" name="projet" value={proposal.slug} /><input type="hidden" name="version" value={proposal.version} />
          <p>{t.propose.launchText}</p>
          <button className="button strong large">{t.propose.launch}</button>
        </form>
      )}
    </section>
  );
}
