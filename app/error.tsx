'use client';

import { t } from './texts/fr.ts';

export default function ErrorPage() {
  return (
    <section className="wide narrow opening">
      <h1 className="page">{t.error.title}</h1>
      <p className="lead">{t.error.lead}</p>
      <div className="actions"><button className="button strong" onClick={() => location.reload()}>{t.error.retry}</button></div>
    </section>
  );
}
