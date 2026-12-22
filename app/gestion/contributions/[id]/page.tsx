import { notFound } from 'next/navigation';
import { MAX_MESSAGE, reviewLink } from '../../../../core/roles.ts';
import { findReview } from '../../../../db/review.ts';
import { allowed, database, demo } from '../../../server.ts';
import { t } from '../../../texts/fr.ts';
import { acceptWork, replyToWork } from '../../actions.ts';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, unknown>> };

export default async function ReviewPage({ params, searchParams }: Props) {
  await allowed('judge_work', '/gestion');
  const { id } = await params;
  const { suite } = await searchParams;
  const work = /^[1-9]\d{0,14}$/.test(id) ? await findReview(await database(), Number(id)) : null;
  const notice = suite === 'message' ? t.manage.needMessage
    : typeof suite === 'string' && Object.hasOwn(t.manage.outcome, suite) ? t.manage.outcome[suite as keyof typeof t.manage.outcome] : null;
  if (!work) {
    if (!notice) notFound();
    return <p className="message" role="alert">{notice}</p>;
  }
  return (
    <>
      {notice && <p className="message bad" role="alert">{notice}</p>}
      <div className="review">
        <div>
          {work.hasPicture ? <img className="cover" src={`/gestion/contributions/${work.id}/image?${work.sha}`} alt={t.task.picture(work.title)} /> : <div className="blank">{t.manage.noPicture}</div>}
          <h2 className="less above">{t.manage.asked}</h2>
          <p className="brief">{work.brief}</p>
        </div>
        <div>
          <p className="soft">{work.project}</p>
          <h2>{work.title}</h2>
          <p className="lead">{t.manage.from(work.person)}</p>
          <p className="message">{work.rules.length ? t.manage.rulesChange : t.manage.checksOk}</p>
          {work.rules.length > 0 && <ul className="points">{work.rules.map((path) => <li key={path}>{path}</li>)}</ul>}
          {!demo && (
            <div className="actions">
              <a className="button" href={reviewLink({ name: work.project, repository: work.repository }, work.pullNumber, work)} target="_blank" rel="noopener">{t.manage.askClaude}</a>
              <a className="text" href={`https://github.com/${work.repository}/pull/${work.pullNumber}/files`} target="_blank" rel="noopener">{t.manage.seeCode}</a>
            </div>
          )}
          {work.accepting ? <p className="message">{t.manage.accepting}</p> : (
            <>
              <form action={acceptWork} className="fields">
                <input type="hidden" name="id" value={work.id} /><input type="hidden" name="version" value={work.sha} />
                <div><button className="button strong large">{t.manage.accept}</button><p className="small soft">{t.manage.acceptText}</p></div>
              </form>
              <form action={replyToWork} className="fields">
                <h3>{t.manage.messageTitle}</h3>
                <input type="hidden" name="id" value={work.id} /><input type="hidden" name="version" value={work.sha} />
                <div>
                  <label htmlFor="message">{t.manage.message}</label><p id="aide" className="small soft">{t.manage.messageHelp}</p>
                  <textarea id="message" name="message" rows={4} maxLength={MAX_MESSAGE} aria-describedby="aide" required />
                </div>
                <div className="actions">
                  <button className="button" name="decision" value="correction_asked">{t.manage.ask}</button>
                  <button className="button" name="decision" value="refused">{t.manage.refuse}</button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </>
  );
}
