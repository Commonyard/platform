import type { Metadata } from 'next';
import Link from 'next/link';
import { allowed } from '../server.ts';
import { t } from '../texts/fr.ts';
import { removeAccount, signOut } from './actions.ts';
import { NameForm } from './name-form.tsx';

export const metadata: Metadata = { title: t.account.title };

export default async function AccountPage({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const person = await allowed('see_own_work', '/compte');
  const isNew = 'bienvenue' in (await searchParams);
  return (
    <section className="wide narrow opening">
      <h1 className="page">{isNew ? t.account.welcome : t.account.title}</h1>
      {isNew && <p className="lead">{t.account.welcomeLead}</p>}
      {person.blocked ? <p className="message bad">{t.account.blocked}</p> : <NameForm name={person.displayName} />}
      <p className="soft">{t.account.github(person.githubLogin)}</p>
      <div className="actions">
        <Link className="button" href={`/personnes/${person.id}`}>{t.account.page}</Link>
        <form action={signOut}><button className="button">{t.account.signOut}</button></form>
      </div>
      <details className="panel above">
        <summary>{t.account.deleteTitle}</summary>
        <p>{t.account.deleteText}</p>
        {person.blocked && <p>{t.account.deleteBlocked}</p>}
        <form action={removeAccount}>
          <label className="tick"><input type="checkbox" name="confirmation" value="oui" required />{t.account.deleteConfirm}</label>
          <button className="button danger">{t.account.deleteButton}</button>
        </form>
      </details>
    </section>
  );
}
