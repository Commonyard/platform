'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { t } from '../texts/fr.ts';

/** Asks the server again now and then, while someone is looking. */
export function KeepFresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) router.refresh(); }, 15_000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}

/** `minutes` comes from the server, so that both show the same thing at first. */
export function TimeLeft({ until, minutes }: { until: number; minutes: number }) {
  const [left, setLeft] = useState(minutes);
  useEffect(() => {
    const update = () => setLeft(Math.ceil((until - Date.now()) / 60_000));
    update();
    const timer = setInterval(update, 10_000);
    return () => clearInterval(timer);
  }, [until]);
  return <p className="clock">{left > 0 ? <>{t.mine.left} <b>{t.mine.duration(left)}</b></> : t.mine.over}</p>;
}

export function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button className="button" type="button" aria-live="polite"
      onClick={() => { void navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 3000); }); }}>
      {done ? t.mine.copied : t.mine.copy}
    </button>
  );
}
