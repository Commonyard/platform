import type { Metadata } from 'next';
import Link from 'next/link';
import { t } from '../texts/fr.ts';

export const metadata: Metadata = { title: t.how.title };

export default function HowPage() {
  return (
    <section className="wide narrow opening">
      <h1 className="page">{t.how.title}</h1>
      <ol className="steps">{t.how.steps.map(([title, text]) => <li key={title}><h3>{title}</h3><p className="soft">{text}</p></li>)}</ol>
      <div className="actions"><Link className="button strong large" href="/#projets">{t.how.choose}</Link></div>
      <h2 className="after">{t.how.questionsTitle}</h2>
      <div className="questions">{t.how.questions.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
    </section>
  );
}
