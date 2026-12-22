'use client';

import { useActionState } from 'react';
import { t } from '../texts/fr.ts';
import { importTasks } from './actions.ts';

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
