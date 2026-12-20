import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../lib/motion';
import konarkSunWheel from '../../assets/konark-sun-wheel.webp';
import techhackLogo from '../../assets/techhack-logo.webp';
import srustiBrand from '../../assets/srusti-brand.png';
import essplBrand from '../../assets/esspl-brand.png';

const SESSION_KEY = 'th3-intro-seen';
const DURATION = 2300; // ms of counting once the logo is ready
const STATUS = [
  'Opening the problem statements',
  'Lighting up the Konark wheel',
  'Counting the team slots',
  'Ready. Let’s build.',
] as const;

function shouldPlay(): boolean {
  if (prefersReducedMotion()) return false;
  try {
    return sessionStorage.getItem(SESSION_KEY) !== '1';
  } catch {
    return true;
  }
}

/**
 * Opening sequence (once per browser session; skipped for reduced motion; click or any key skips it):
 * the TechHack 3.0 logo wipes in with a light sweep over a slowly turning Konark wheel, a progress
 * line counts to 100, the organiser logos rise in, then the screen splits open onto the hero.
 * Everything animated is transform / opacity / clip-path so it stays on the compositor.
 */
export function Loader() {
  const [phase, setPhase] = useState<'waiting' | 'playing' | 'leaving' | 'done'>(() => (shouldPlay() ? 'waiting' : 'done'));
  const [count, setCount] = useState(0);
  const barRef = useRef<HTMLSpanElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Wait for the logo to be decoded so the reveal never shows a half-loaded image (max 900 ms).
  useEffect(() => {
    if (phase !== 'waiting') return;
    document.documentElement.classList.add('is-intro');
    let done = false;
    const go = () => {
      if (!done) {
        done = true;
        setPhase('playing');
      }
    };
    const img = new Image();
    img.src = techhackLogo;
    (img.decode ? img.decode() : Promise.resolve()).then(go, go);
    const timer = window.setTimeout(go, 900);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'playing') return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION);
      // Ease-in-out with a little pause near the end feels like real loading.
      const eased = t < 0.85 ? 0.92 * (1 - Math.pow(1 - t / 0.85, 3)) : 0.92 + 0.08 * ((t - 0.85) / 0.15);
      const value = Math.round(eased * 100);
      setCount((c) => (c === value ? c : value));
      if (barRef.current) barRef.current.style.transform = `scaleX(${eased})`;
      // Drives the wheel: it turns as the progress line fills.
      rootRef.current?.style.setProperty('--prog', eased.toFixed(3));
      if (t < 1) frame = requestAnimationFrame(tick);
      else window.setTimeout(() => setPhase('leaving'), 250);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  // Skip on any key or click.
  useEffect(() => {
    if (phase !== 'playing' && phase !== 'waiting') return;
    const skip = () => setPhase('leaving');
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
    // Let the hero start its own entrance while the curtain opens.
    const release = window.setTimeout(() => document.documentElement.classList.remove('is-intro'), 350);
    const timer = window.setTimeout(() => setPhase('done'), 1300);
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
      role="status"
      aria-live="polite"
      aria-label={`Loading Srusti TechHack 3.0, ${count} percent`}
      onClick={() => setPhase('leaving')}
    >
      {/* Two curtains that split apart on exit */}
      <span className="loader-curtain loader-curtain--top" aria-hidden="true" />
      <span className="loader-curtain loader-curtain--bottom" aria-hidden="true" />

      <div className="loader-content">
        <div className="loader-halo" aria-hidden="true">
          <img className="loader-wheel" src={konarkSunWheel} width={960} height={960} alt="" />
        </div>

        <div className="loader-logo">
          <img src={techhackLogo} width={1200} height={676} alt="Srusti TechHack 3.0 — IT Hackathon" draggable={false} />
          <span
            className="loader-sheen"
            aria-hidden="true"
            style={{ WebkitMaskImage: `url(${techhackLogo})`, maskImage: `url(${techhackLogo})` }}
          />
        </div>

        <p className="loader-tagline" aria-hidden="true">
          <span>Virasat Hack</span>
          <i />
          <span>Code the past</span>
          <i />
          <span>Protect the future</span>
        </p>

        <div className="loader-progress" aria-hidden="true">
          <span className="loader-bar" ref={barRef} />
        </div>
        <p className="loader-count" aria-hidden="true">
          <span>{String(count).padStart(3, '0')}</span>%
        </p>
        <p className="loader-status" aria-hidden="true">
          {STATUS[count < 30 ? 0 : count < 62 ? 1 : count < 94 ? 2 : 3]}
        </p>

        <div className="loader-partners">
          <p>Presented by</p>
          <div>
            <img src={srustiBrand} width={408} height={87} alt="Srusti Academy of Management and Technology (Autonomous)" />
            <span className="event-brands-x" aria-hidden="true">
              <X size={14} strokeWidth={2.2} />
            </span>
            <img src={essplBrand} width={185} height={49} alt="ESSPL" />
          </div>
        </div>
      </div>

      <p className="loader-skip" aria-hidden="true">Click or press any key to skip</p>
    </div>
  );
}
