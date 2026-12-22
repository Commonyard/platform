'use client';

import { useActionState } from 'react';
import { MAX_DOC } from '../../core/doc.ts';
import { t } from '../texts/fr.ts';
import { saveDoc, startProposal, type FormProblem } from './actions.ts';

export function ProposalForm() {
  const [result, action, waiting] = useActionState(startProposal, null);
  const f = t.propose.form;
  const bad = (...keys: FormProblem[]) => {
    const found = result?.problems.find((p) => keys.includes(p));
    return found ? <p className="bad" role="alert">{t.propose.problem[found]}</p> : null;
  };
  const value = (name: string) => result?.values[name] ?? '';
  return (
    // The key puts the sent text back after a mistake.
    <form action={action} className="fields" key={JSON.stringify(result?.values)}>
      <div><label htmlFor="nom">{f.name}</label><p id="nom-a" className="small soft">{f.nameHelp}</p><input id="nom" name="nom" maxLength={80} required defaultValue={value('nom')} aria-describedby="nom-a" />{bad('name', 'taken')}</div>
      <div><label htmlFor="but">{f.purpose}</label><p id="but-a" className="small soft">{f.purposeHelp}</p><textarea id="but" name="but" rows={3} maxLength={300} required defaultValue={value('but')} aria-describedby="but-a" />{bad('purpose')}</div>
      <div><label htmlFor="image">{f.cover}</label><p id="image-a" className="small soft">{f.coverHelp}</p><input id="image" name="image" type="file" accept="image/png,image/jpeg,image/webp" aria-describedby="image-a" />{bad('cover')}</div>
      <div><button className="button strong large" disabled={waiting}>{f.next}</button>{bad('not_invited', 'too_many')}</div>
    </form>
  );
}

export function DocForm({ project, purpose, doc }: { project: string; purpose: string; doc: string }) {
  const [result, action, waiting] = useActionState(saveDoc, null);
  const f = t.propose;
  return (
    <form action={action} className="fields" key={JSON.stringify(result)}>
      <input type="hidden" name="projet" value={project} />
      <div><label htmlFor="presentation">{f.doc}</label><textarea id="presentation" name="presentation" rows={12} maxLength={MAX_DOC} required defaultValue={result?.doc ?? doc} /></div>
      <div><label htmlFor="but">{f.form.purpose}</label><textarea id="but" name="but" rows={2} maxLength={300} required defaultValue={result?.purpose ?? purpose} /></div>
      <div>
        <button className="button strong" disabled={waiting}>{f.save}</button>
        {result && <p role={result.ok ? 'status' : 'alert'} className={result.ok ? 'soft' : 'bad'}>{result.ok ? f.saved : f.badDoc}</p>}
      </div>
    </form>
  );
}
