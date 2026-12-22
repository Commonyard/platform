import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { Brick } from '../../db/reading.ts';
import { t } from '../texts/fr.ts';

/** Each person always has the same colour. */
export const tint = (personId: number) => `tint${personId % 6}`;

const kindOf = (b: Brick) => (b.state === 'free' ? 'free' : b.state === 'accepted' ? 'done' : 'active');

/** The work of everyone. It grows from the bottom, like a real wall: the first bricks are at the foot. */
export function Wall({ bricks, builds = false, label }: { bricks: Brick[]; builds?: boolean; label: string }) {
  return (
    <ul className={`wall ${builds ? 'builds' : ''}`} aria-label={label}>
      {bricks.map((b, i) => (
        <li key={b.id} className={kindOf(b)} style={{ '--i': i } as CSSProperties}>
          <Link className={`brick ${kindOf(b)} ${b.person ? tint(b.person.id) : ''}`} href={`/projets/${b.slug}/taches/${b.number}`}>
            <b>{b.title}</b>
            <span>{b.state === 'free' ? t.brick.free : b.state === 'accepted' ? b.person?.name : t.brick.active(b.person?.name ?? '')}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The same wall, tiny and without words, to compare projects at a glance. */
export function TinyWall({ total, accepted, active }: { total: number; accepted: number; active: number }) {
  const shown = Math.min(total, 120);
  const at = (n: number) => Math.round(total ? (n / total) * shown : 0);
  return (
    <div className="tiny" aria-hidden="true">
      {Array.from({ length: shown }, (_, i) => <i key={i} className={i < at(accepted) ? 'done' : i < at(accepted + active) ? 'active' : undefined} />)}
    </div>
  );
}
