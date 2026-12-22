'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Brick } from '../../db/reading.ts';
import { t } from '../texts/fr.ts';

type Kind = 'free' | 'active' | 'accepted';
const kindOf = (b: Brick): Kind => (b.state === 'free' || b.state === 'accepted' ? b.state : 'active');
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function TaskList({ tasks }: { tasks: Brick[] }) {
  const count = (kind: Kind) => tasks.filter((b) => kindOf(b) === kind).length;
  const [kind, setKind] = useState<Kind>(count('free') ? 'free' : count('active') ? 'active' : 'accepted');
  const [words, setWords] = useState('');
  const shown = tasks.filter((b) => kindOf(b) === kind && plain(`${b.number} ${b.title} ${b.person?.name ?? ''}`).includes(plain(words.trim())))
    .sort((a, b) => a.number - b.number);
  return (
    <>
      <div className="tools">
        <div className="switch" role="group" aria-label={t.project.all}>
          {(['free', 'active', 'accepted'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>{t.project.filters[k]} <span>{count(k)}</span></button>
          ))}
        </div>
        {tasks.length > 8 && <input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder={t.project.search} aria-label={t.project.search} />}
      </div>
      {shown.length === 0 && <p className="soft">{kind === 'free' && !words ? t.project.noFree : t.project.nothing}</p>}
      <ul className="rows">
        {shown.map((b) => (
          <li key={b.id}>
            <Link href={`/projets/${b.slug}/taches/${b.number}`}>
              <span className="soft">{b.number}</span><b>{b.title}</b>
              {b.person && <span className="soft">{b.person.name}</span>}
              {kind === 'active' && <span className="tag active">{t.task.states[b.state]}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
