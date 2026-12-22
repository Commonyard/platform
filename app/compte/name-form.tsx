'use client';

import { useActionState } from 'react';
import { t } from '../texts/fr.ts';
import { saveName } from './actions.ts';

export function NameForm({ name }: { name: string }) {
  const [result, action, waiting] = useActionState(saveName, null);
  const bad = result?.ok === false;
  return (
    <form action={action}>
      <label htmlFor="nom">{t.account.name}</label>
      <p id="nom-aide" className="small soft">{t.account.nameHelp}</p>
      <div className="line">
        <input id="nom" name="nom" key={result?.name ?? name} defaultValue={result?.name ?? name} required maxLength={40}
          autoComplete="nickname" aria-describedby="nom-aide nom-message" aria-invalid={bad} />
        <button className="button strong" disabled={waiting}>{t.account.save}</button>
      </div>
      <p id="nom-message" role="status" className={bad ? 'bad' : 'soft'}>{result && (bad ? t.account.badName : t.account.saved)}</p>
    </form>
  );
}
