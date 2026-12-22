'use client';

import { useEffect, useRef, useState } from 'react';
import { t } from '../texts/fr.ts';

/** People understand better by doing it once. Everything stays in their browser. */
export function TryIt() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [passed, setPassed] = useState(0);
  const board = useRef<HTMLDivElement>(null);
  const who = name.trim() || t.tryIt.someone;

  useEffect(() => {
    if (step !== 2) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wait = (n: number) => (calm ? 0 : n);
    const timers = [
      setTimeout(() => setPassed(1), wait(1400)), setTimeout(() => setPassed(2), wait(2300)), setTimeout(() => setStep(3), wait(3100)),
    ];
    return () => timers.forEach(clearTimeout);
  }, [step]);

  const go = (to: number) => {
    setPassed(0);
    setStep(to);
    board.current?.focus({ preventScroll: true }); // the button that was pressed is about to disappear
  };
  const mine = (kind: string) => <div className={`brick ${kind} tint0 mine`}><b>{t.tryIt.task}</b><span>{kind === 'free' ? t.brick.free : kind === 'done' ? who : t.brick.active(who)}</span></div>;

  return (
    <div className="try">
      <ol>
        {t.tryIt.steps.map(([title, text], i) => (
          <li key={title} className={i === step ? 'now' : i < step ? 'past' : undefined} aria-current={i === step ? 'step' : undefined}><h3>{title}</h3><p>{text}</p></li>
        ))}
      </ol>
      <div className="board" ref={board} tabIndex={-1} role="group" aria-label={t.tryIt.note}>
        <p className="small soft">{t.tryIt.note}</p>
        <div className="scene" key={step} aria-live="polite">
          {step === 0 && (
            <form onSubmit={(e) => { e.preventDefault(); go(1); }}>
              {mine('free')}
              <label htmlFor="prenom">{t.tryIt.name}</label>
              <div className="line"><input id="prenom" value={name} maxLength={16} autoComplete="given-name" onChange={(e) => setName(e.target.value)} /><button className="button strong">{t.tryIt.take}</button></div>
            </form>
          )}
          {step === 1 && (
            <>
              {mine('active')}
              <div className="letter"><p>{t.tryIt.message}</p><button className="button strong" type="button" onClick={() => go(2)}>{t.tryIt.send}</button></div>
            </>
          )}
          {step === 2 && (
            <>
              {mine('active')}
              <ul className="passing">
                <li className={passed ? 'ok' : 'busy'}>{t.tryIt.working}</li>
                {t.tryIt.checks.map((c, i) => <li key={c} className={passed > i ? 'ok' : undefined}>{c}</li>)}
              </ul>
            </>
          )}
          {step === 3 && (
            <>
              <div className="little">
                {t.tryIt.others.map(([task, person], i) => <div key={task} className={`brick done tint${i + 1}`}><b>{task}</b><span>{person}</span></div>)}
                {mine('done')}
              </div>
              <button className="button" type="button" onClick={() => go(0)}>{t.tryIt.again}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
