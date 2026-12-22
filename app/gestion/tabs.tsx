'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { t } from '../texts/fr.ts';

export function Tabs({ waiting }: { waiting: number }) {
  const path = usePathname();
  const tab = path.startsWith('/gestion/projets') ? '/gestion/projets' : path.startsWith('/gestion/personnes') ? '/gestion/personnes' : '/gestion';
  const link = (href: string, text: string, extra?: number) => (
    <Link className="button" href={href} aria-current={tab === href ? 'page' : undefined}>{text}{extra ? <span className="count">{extra}</span> : null}</Link>
  );
  return (
    <nav className="tabs" aria-label={t.manage.title}>
      {link('/gestion', t.manage.tabs.review, waiting)}{link('/gestion/projets', t.manage.tabs.projects)}{link('/gestion/personnes', t.manage.tabs.people)}
    </nav>
  );
}
