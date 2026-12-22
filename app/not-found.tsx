import Link from 'next/link';
import { t } from './texts/fr.ts';

export default function NotFound() {
  return (
    <section className="wide narrow opening">
      <h1 className="page">{t.notFound.title}</h1>
      <p className="lead">{t.notFound.lead}</p>
      <div className="actions"><Link className="button strong" href="/#projets">{t.notFound.back}</Link></div>
    </section>
  );
}
