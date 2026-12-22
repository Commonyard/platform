import Link from 'next/link';
import { listPeople } from '../../../db/manage.ts';
import { allowed, database } from '../../server.ts';
import { t } from '../../texts/fr.ts';
import { changePerson } from '../actions.ts';

export default async function PeoplePage() {
  await allowed('block_person', '/gestion/personnes');
  const people = await listPeople(await database());
  return (
    <>
      <p className="lead">{t.manage.peopleHelp}</p>
      <ul className="rows people">
        {people.map((p) => (
          <li key={p.id} className="row">
            <div>
              <Link href={`/personnes/${p.id}`}><b>{p.name}</b></Link>
              <a className="small soft" href={`https://github.com/${p.login}`} target="_blank" rel="noopener">{p.login}</a>
            </div>
            <span className="small soft">{t.person.work(p.accepted)}</span>
            <span className={`tag ${p.blocked ? '' : p.invited || p.role === 'owner' ? 'done' : 'active'}`}>
              {p.role === 'owner' ? t.manage.owner : p.blocked ? t.manage.blocked : p.invited ? t.manage.invited : t.manage.waiting}
            </span>
            {p.role !== 'owner' && (
              <form action={changePerson} className="actions">
                <input type="hidden" name="id" value={p.id} />
                {!p.invited && !p.blocked && <button className="button strong" name="action" value="invite">{t.manage.invite}</button>}
                <button className="button" name="action" value={p.blocked ? 'unblock' : 'block'}>{p.blocked ? t.manage.unblock : t.manage.block}</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
