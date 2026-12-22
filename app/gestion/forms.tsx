'use client';

import { useActionState } from 'react';
import { t } from '../texts/fr.ts';
import { createProject, importTasks, type FormResult } from './actions.ts';

type Problems = NonNullable<FormResult>['problems'];

export function ProjectForm() {
  const [result, action, waiting] = useActionState(createProject, null);
  const f = t.manage.form;
  const bad = (...keys: Problems) => {
    const found = result?.problems.find((p) => keys.includes(p));
    return found ? <p className="bad" role="alert">{t.manage.formProblem[found]}</p> : null;
  };
  const value = (name: string) => result?.values[name] ?? '';
  return (
    // The key puts the sent text back after a mistake.
    <form action={action} className="fields" key={JSON.stringify(result?.values)}>
      <div><label htmlFor="nom">{f.name}</label><p id="nom-a" className="small soft">{f.nameHelp}</p><input id="nom" name="nom" maxLength={80} required defaultValue={value('nom')} aria-describedby="nom-a" />{bad('name')}</div>
      <div><label htmlFor="but">{f.purpose}</label><p id="but-a" className="small soft">{f.purposeHelp}</p><textarea id="but" name="but" rows={3} maxLength={300} required defaultValue={value('but')} aria-describedby="but-a" />{bad('purpose')}</div>
      <div><label htmlFor="image">{f.cover}</label><p id="image-a" className="small soft">{f.coverHelp}</p><input id="image" name="image" type="file" accept="image/png,image/jpeg,image/webp" aria-describedby="image-a" />{bad('cover')}</div>
      <div><label htmlFor="regles">{f.rules}</label><p id="regles-a" className="small soft">{f.rulesHelp}</p><textarea id="regles" name="regles" rows={4} maxLength={5000} defaultValue={value('regles')} aria-describedby="regles-a" />{bad('rules')}</div>
      <div><label htmlFor="adresse">{f.slug}</label><p id="adresse-a" className="small soft">{f.slugHelp}</p><input id="adresse" name="adresse" maxLength={60} defaultValue={value('adresse')} aria-describedby="adresse-a" />{bad('slug', 'taken')}</div>
      <button className="button strong large" disabled={waiting}>{waiting ? f.wait : f.create}</button>
    </form>
  );
}

export function TasksForm({ project, isNew }: { project: string; isNew: boolean }) {
  const [result, action, waiting] = useActionState(importTasks, null);
  return (
    <form action={action} className="fields" key={result?.ok ? result.messages.join() : 'form'}>
      <input type="hidden" name="projet" value={project} />
      <div>
        <label htmlFor="taches">{t.manage.addTasks}</label><p id="taches-a" className="small soft">{isNew ? t.manage.firstHelp : t.manage.tasksHelp}</p>
        <textarea id="taches" name="taches" className="data" rows={8} required spellCheck={false} placeholder={t.manage.tasksExample} defaultValue={result?.text || (isNew ? t.manage.firstTask : '')} aria-describedby="taches-a" />
        {result && <ul role={result.ok ? 'status' : 'alert'} className={result.ok ? 'soft' : 'bad'}>{result.messages.map((m) => <li key={m}>{m}</li>)}</ul>}
      </div>
      <button className="button strong" disabled={waiting}>{t.manage.addTasks}</button>
    </form>
  );
}
