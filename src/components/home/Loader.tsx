import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '../../lib/motion';
import { KonarkWheel } from './KonarkWheel';

const SESSION_KEY = 'th3-intro-seen';

function shouldPlay(): boolean {
  if (prefersReducedMotion()) return false;
  try {
    return sessionStorage.getItem(SESSION_KEY) !== '1';
  } catch {
    return true;
  }
}

/**
 * Opening sequence: the Konark wheel draws itself while a counter runs, then the curtain lifts.
 * Plays once per browser session, never under reduced motion, and any click / key skips it.
 */
export function Loader() {
  const [phase, setPhase] = useState<'playing' | 'leaving' | 'done'>(() => (shouldPlay() ? 'playing' : 'done'));
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (phase !== 'playing') return;
    document.documentElement.classList.add('is-intro');
    let frame = 0;
    const start = performance.now();
    const DURATION = 1700;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION);
      setCount(Math.round(100 * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
      else setPhase('leaving');
    };
    frame = requestAnimationFrame(tick);
    const skip = () => setPhase('leaving');
    window.addEventListener('keydown', skip, { once: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', skip);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      /* private mode */
    }
    document.documentElement.classList.remove('is-intro');
    const timer = window.setTimeout(() => setPhase('done'), 900);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => () => document.documentElement.classList.remove('is-intro'), []);

  if (phase === 'done') return null;

  return (
    <div
      className="intro"
      data-phase={phase}
      role="status"
      aria-label="Loading Srusti TechHack 3.0"
      onClick={() => setPhase('leaving')}
    >
      <div className="intro-stage">
        <KonarkWheel draw className="intro-wheel" />
        <p className="intro-word" aria-hidden="true">
          {'Virasat'.split('').map((ch, i) => (
            <span key={i} style={{ ['--i' as string]: i }}>{ch}</span>
          ))}
        </p>
        <p className="intro-sub">Srusti TechHack 3.0</p>
      </div>
      <p className="intro-count" aria-hidden="true">{String(count).padStart(3, '0')}</p>
      <p className="intro-skip" aria-hidden="true">Tap to skip</p>
    </div>
  );
}
