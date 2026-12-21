import { ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../lib/motion';
import { EventBrands } from '../Navbar';
import { createLoaderStage3D, type LoaderStage3DController } from './LoaderStage3D';
import techhackLogo from '../../assets/techhack-logo.webp';
import loaderTempleSunrise from '../../assets/loader-temple-sunrise.webp';
import loaderTheme from '../../assets/loader-theme.mp3';

const SESSION_KEY = 'th3-intro-seen';
const DURATION = 10000;
const EXIT_DURATION = 950;
const HERO_APPEAR_DELAY = 1600;
const AUDIO_FADE_MS = 900;

// Exact analyzed beat onsets (seconds) from loader-theme.mp3 (0–10s)
const BEAT_PEAKS = [
  0.92, 1.28, 1.6, 2.0, 2.32, 2.7, 3.02, 3.36, 3.74, 4.08,
  4.6, 4.96, 5.44, 5.84, 6.7, 7.04, 7.54, 7.92, 8.22, 8.76, 9.12, 9.46, 9.8,
];

const STEP_TIMES = [0.92, 2.0, 3.02, 4.6, 6.7] as const;
type LoaderAct = '0' | '1' | '1-out' | '2' | '3';

function shouldPlay(): boolean {
  if (prefersReducedMotion()) return false;
  try {
    return sessionStorage.getItem(SESSION_KEY) !== '1';
  } catch {
    return true;
  }
}

function beatAt(sec: number): number {
  let peak = 0.06;
  for (let i = 0; i < BEAT_PEAKS.length; i++) {
    const dt = sec - BEAT_PEAKS[i];
    if (dt >= -0.035 && dt < 0.34) {
      const env = dt < 0 ? (dt + 0.035) / 0.035 : Math.exp(-dt * 10);
      if (env > peak) peak = env;
    }
  }
  return Math.min(1, peak);
}

function stepAt(sec: number): number {
  let s = 0;
  for (let i = 0; i < STEP_TIMES.length; i++) {
    if (sec >= STEP_TIMES[i]) s = i + 1;
  }
  return s;
}

function actAt(sec: number): LoaderAct {
  if (sec >= 6.7) return '3';
  if (sec >= 4.6) return '2';
  if (sec >= 4.15) return '1-out';
  if (sec >= 0.92) return '1';
  return '0';
}

function fadeOutAudioAfterHero(el: HTMLAudioElement) {
  window.setTimeout(() => {
    const startVol = el.volume;
    const fadeStart = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - fadeStart) / AUDIO_FADE_MS);
      el.volume = Math.max(0, startVol * (1 - t));
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        el.pause();
        el.src = '';
      }
    };
    requestAnimationFrame(step);
  }, HERO_APPEAR_DELAY);
}

export function Loader() {
  const [phase, setPhase] = useState<'gate' | 'playing' | 'leaving' | 'done'>(() => (shouldPlay() ? 'gate' : 'done'));
  const [step, setStep] = useState(0);
  const [act, setAct] = useState<LoaderAct>('0');
  const [pct, setPct] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const stage3dRef = useRef<HTMLDivElement>(null);
  const controller3dRef = useRef<LoaderStage3DController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const handedOffRef = useRef(false);

  // Preload audio & mount Three.js 3D stage while on the Option A Enter Gate.
  useEffect(() => {
    if (phase === 'done') return;
    document.documentElement.classList.add('is-intro');

    if (stage3dRef.current && !controller3dRef.current) {
      controller3dRef.current = createLoaderStage3D(stage3dRef.current);
      controller3dRef.current?.updateGate(0);
    }

    if (!audioRef.current) {
      const el = new Audio(loaderTheme);
      el.preload = 'auto';
      el.volume = 0.95;
      el.muted = false;
      audioRef.current = el;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Gentle 3D ember drift while waiting on the Option A Enter Gate.
  useEffect(() => {
    if (phase !== 'gate') return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      controller3dRef.current?.updateGate((now - start) / 1000);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  // Synchronous user-gesture start from the Enter button -> 100% reliable unmuted audio from 0.00s.
  const startExperience = () => {
    if (phase !== 'gate') return;
    const el = audioRef.current;
    if (el) {
      el.currentTime = 0;
      el.muted = false;
      el.volume = 0.95;
      void el.play().catch(() => {});
    }
    setPhase('playing');
  };

  // Lock 3D camera shots, beat drops, and bass pulse directly to audio.currentTime (10s total).
  useEffect(() => {
    if (phase !== 'playing') return;

    let frame = 0;
    let smoothBeat = 0;
    let lastStep = 0;
    let lastAct: LoaderAct = '0';
    let lastPct = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsedSec = (now - start) / 1000;
      const el = audioRef.current;
      const syncSec = el && !el.paused && el.currentTime > 0 ? el.currentTime : elapsedSec;
      const progress = Math.min(1, syncSec / (DURATION / 1000));
      const root = rootRef.current;

      const nextStep = stepAt(syncSec);
      if (nextStep !== lastStep) {
        lastStep = nextStep;
        setStep(nextStep);
      }

      const nextAct = actAt(syncSec);
      if (nextAct !== lastAct) {
        lastAct = nextAct;
        setAct(nextAct);
      }

      const nextPct = Math.round(progress * 100);
      if (nextPct !== lastPct) {
        lastPct = nextPct;
        setPct(nextPct);
      }

      const bass = beatAt(syncSec);
      smoothBeat = smoothBeat * 0.42 + bass * 0.58;

      if (root) {
        root.style.setProperty('--prog', progress.toFixed(3));
        root.style.setProperty('--beat', smoothBeat.toFixed(3));
        root.style.setProperty('--bass', bass.toFixed(3));
      }

      controller3dRef.current?.update(syncSec, bass, smoothBeat);

      if (progress < 1) frame = requestAnimationFrame(tick);
      else setPhase((current) => (current === 'playing' ? 'leaving' : current));
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'playing' && phase !== 'gate') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPhase('leaving');
      else if (phase === 'gate' && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        startExperience();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      /* private mode */
    }

    const el = audioRef.current;
    if (el && !handedOffRef.current) {
      handedOffRef.current = true;
      fadeOutAudioAfterHero(el);
    }

    const release = window.setTimeout(() => document.documentElement.classList.remove('is-intro'), 260);
    const timer = window.setTimeout(() => setPhase('done'), EXIT_DURATION);
    return () => {
      window.clearTimeout(release);
      window.clearTimeout(timer);
    };
  }, [phase]);

  useEffect(() => {
    return () => {
      document.documentElement.classList.remove('is-intro');
      controller3dRef.current?.dispose();
      controller3dRef.current = null;
      const el = audioRef.current;
      if (el && !handedOffRef.current) {
        el.pause();
        el.src = '';
      }
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div className="loader" ref={rootRef} data-phase={phase} data-act={act} data-step={step}>
      <p className="sr-only" role="status">Srusti TechHack 3.0 — Virasat</p>

      {/* Split-curtain panels that part open onto the Virasat hero */}
      <span className="loader-curtain loader-curtain--top" aria-hidden="true" />
      <span className="loader-curtain loader-curtain--bottom" aria-hidden="true" />

      {/* Cinema letterbox bars during 10s sequence */}
      <span className="loader-letterbox loader-letterbox--top" aria-hidden="true" />
      <span className="loader-letterbox loader-letterbox--bottom" aria-hidden="true" />

      {/* Real Temple Sunrise & Nilachakra photograph */}
      <div className="loader-temple-bg" aria-hidden="true">
        <img src={loaderTempleSunrise} alt="" width={736} height={1307} fetchPriority="high" decoding="async" />
        <span className="loader-temple-scrim" />
      </div>

      {/* Real-time 3D WebGL Camera Rig (Konark Sun Wheel + 3D Particle Field + Dynamic Lighting) */}
      <div className="loader-3d" ref={stage3dRef} aria-hidden="true" />
      <div className="loader-aura" aria-hidden="true" />
      <div className="loader-impact-flare" aria-hidden="true" />
      <span className="loader-filament" aria-hidden="true" />

      {/* OPTION A ENTER GATE: Real temple sunrise backdrop + refined editorial typography */}
      {phase === 'gate' && (
        <div className="loader-gate">
          <p className="loader-gate-eyebrow">
            <span className="loader-rule" aria-hidden="true" />
            <span>Srusti Academy × ESSPL</span>
            <span className="loader-rule" aria-hidden="true" />
          </p>
          <h2 className="loader-gate-title">
            Srusti TechHack <em>3.0</em>
          </h2>
          <p className="loader-gate-odia" lang="or">ବିରାସତ</p>
          <p className="loader-gate-sub">Code the past · Protect the future</p>

          <button type="button" className="loader-enter-btn" onClick={startExperience} autoFocus>
            <span>Enter Experience</span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* ACT I (0.92s – 4.55s): 3D Perspective Organisers Lockup */}
      {phase !== 'gate' && (
        <div className="loader-act1" aria-hidden={act === '2' || act === '3'}>
          <div className="loader-partners">
            <EventBrands />
            <p>
              <span className="loader-rule" aria-hidden="true" />
              <span>Presents</span>
              <span className="loader-rule" aria-hidden="true" />
            </p>
          </div>
        </div>
      )}

      {/* ACT II & III (4.60s – 10.00s): 3D Title Drop over the 3D Konark Sun Wheel */}
      {phase !== 'gate' && (
        <div className="loader-act2">
          <div className="loader-logo">
            <img src={techhackLogo} width={1200} height={676} alt="Srusti TechHack 3.0 — IT Hackathon" draggable={false} />
            <span
              className="loader-sheen"
              aria-hidden="true"
              style={{ WebkitMaskImage: `url(${techhackLogo})`, maskImage: `url(${techhackLogo})` }}
            />
          </div>

          <div className="loader-theme-reveal">
            <p className="loader-odia" lang="or">
              <span className="loader-rule" aria-hidden="true" />
              <span>ବିରାସତ</span>
              <span className="loader-rule" aria-hidden="true" />
            </p>
            <p className="loader-tagline">Code the past · Protect the future</p>
          </div>
        </div>
      )}

      {/* Minimal bottom HUD during playback */}
      {phase !== 'gate' && (
        <div className="loader-hud" aria-hidden="true">
          <span className="loader-counter tabular-nums">{String(pct).padStart(2, '0')}%</span>
          <div className="loader-progress">
            <span className="loader-bar" />
          </div>
        </div>
      )}

      {phase !== 'leaving' && (
        <button type="button" className="loader-skip" onClick={() => setPhase('leaving')}>
          {phase === 'gate' ? 'Skip to site' : 'Skip intro'}
        </button>
      )}
    </div>
  );
}
