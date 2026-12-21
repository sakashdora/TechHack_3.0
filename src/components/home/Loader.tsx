import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../lib/motion';
import { EventBrands } from '../Navbar';
import konarkSunWheel from '../../assets/konark-sun-wheel.webp';
import techhackLogo from '../../assets/techhack-logo.webp';

const SESSION_KEY = 'th3-intro-seen';
const DURATION = 3300;
const EXIT_DURATION = 680;

function shouldPlay(): boolean {
  if (prefersReducedMotion()) return false;
  try {
    return sessionStorage.getItem(SESSION_KEY) !== '1';
  } catch {
    return true;
  }
}

export function Loader() {
  const [phase, setPhase] = useState<'waiting' | 'playing' | 'leaving' | 'done'>(() => (shouldPlay() ? 'waiting' : 'done'));
  const rootRef = useRef<HTMLDivElement>(null);

  // Give the logos and wheel up to 900 ms to decode before starting the sequence.
  useEffect(() => {
    if (phase !== 'waiting') return;
    document.documentElement.classList.add('is-intro');
    let cancelled = false;
    const go = () => {
      if (!cancelled) setPhase((current) => current === 'waiting' ? 'playing' : current);
    };
    const images = rootRef.current?.querySelectorAll('img') ?? [];
    void Promise.allSettled(Array.from(images, (img) => img.decode?.())).then(go);
    const timer = window.setTimeout(go, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'playing') return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / DURATION);
      rootRef.current?.style.setProperty('--prog', progress.toFixed(3));
      if (progress < 1) frame = requestAnimationFrame(tick);
      else setPhase((current) => current === 'playing' ? 'leaving' : current);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'playing' && phase !== 'waiting') return;
    const skip = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPhase('leaving');
    };
    window.addEventListener('keydown', skip);
    return () => window.removeEventListener('keydown', skip);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      /* private mode */
    }
    const release = window.setTimeout(() => document.documentElement.classList.remove('is-intro'), 180);
    const timer = window.setTimeout(() => setPhase('done'), EXIT_DURATION);
    return () => {
      window.clearTimeout(release);
      window.clearTimeout(timer);
    };
  }, [phase]);

  useEffect(() => () => document.documentElement.classList.remove('is-intro'), []);

  if (phase === 'done') return null;

  return (
    <div
      className="loader"
      ref={rootRef}
      data-phase={phase}
    >
      <p className="sr-only" role="status">Loading Srusti TechHack 3.0</p>
      <div className="loader-content">
        <div className="loader-partners">
          <EventBrands />
          <p>Present</p>
        </div>

        <div className="loader-reveal">
          <div className="loader-logo">
            <img src={techhackLogo} width={1200} height={676} alt="Srusti TechHack 3.0 — IT Hackathon" draggable={false} />
            <span
              className="loader-sheen"
              aria-hidden="true"
              style={{ WebkitMaskImage: `url(${techhackLogo})`, maskImage: `url(${techhackLogo})` }}
            />
          </div>
          <div className="loader-wheel-stage" aria-hidden="true">
            <img className="loader-wheel" src={konarkSunWheel} width={960} height={960} alt="" />
          </div>
        </div>

        <p className="loader-odia" lang="or">ବିରାସତ</p>

        <div className="loader-progress" aria-hidden="true">
          <span className="loader-bar" />
        </div>
      </div>

      {phase !== 'leaving' && (
        <button type="button" className="loader-skip" onClick={() => setPhase('leaving')}>Skip intro</button>
      )}
    </div>
  );
}
