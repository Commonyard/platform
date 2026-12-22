import type { ReactNode } from 'react';
import { blocks, type Span } from '../../core/doc.ts';

const draw = (spans: Span[]): ReactNode[] => spans.map((s, i) =>
  s.kind === 'bold' ? <b key={i}>{s.text}</b>
    : s.kind === 'code' ? <code key={i}>{s.text}</code>
      : s.kind === 'link' ? <a key={i} className="text" href={s.url} target="_blank" rel="noopener nofollow">{s.text}</a>
        : s.text);

/** A presentation written by someone else. React writes every word as text, never as code. */
export function Doc({ text, name }: { text: string; name: string }) {
  return (
    <div className="doc">
      {blocks(text, name).map((b, i) => {
        if (b.kind === 'title') return b.level === 2 ? <h2 key={i} className="less">{draw(b.spans)}</h2> : <h3 key={i}>{draw(b.spans)}</h3>;
        if (b.kind === 'code') return <pre key={i} className="told">{b.text}</pre>;
        if (b.kind === 'text') return <p key={i}>{draw(b.spans)}</p>;
        const items = b.items.map((item, n) => <li key={n}>{draw(item)}</li>);
        return b.ordered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
      })}
    </div>
  );
}
