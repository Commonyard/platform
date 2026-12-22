import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { listToReview } from '../../db/review.ts';
import { keepUp } from '../keep-up.ts';
import { allowed, database } from '../server.ts';
import { t } from '../texts/fr.ts';
import { Tabs } from './tabs.tsx';

export const metadata: Metadata = { title: t.manage.title };

export default async function ManageLayout({ children }: { children: ReactNode }) {
  await allowed('judge_work', '/gestion');
  await keepUp();
  const waiting = (await listToReview(await database())).length;
  return (
    <section className="wide opening">
      <h1 className="page">{t.manage.title}</h1>
      <Tabs waiting={waiting} />
      {children}
    </section>
  );
}
