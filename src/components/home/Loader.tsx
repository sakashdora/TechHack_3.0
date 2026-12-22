import { X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import essplBrand from '../../assets/esspl-brand.png';
import loaderPoster from '../../assets/loader-temples-poster.webp';
import loaderVideo from '../../assets/loader-temples.mp4';
import loaderTheme from '../../assets/loader-theme.mp3';
import srustiBrand from '../../assets/srusti-brand.png';
import techhackLogo from '../../assets/techhack-logo.webp';
import { prefersReducedMotion } from '../../lib/motion';
import '../../styles/loader.css';
import { createLoaderFx } from './loaderFx';

const SESSION_KEY = 'th3-intro-seen';
const EXIT_DURATION = 950;

// loader-theme.mp3 is a steady 115 BPM pulse: analysed beat period 0.522s, first beat 0.885s.
// Every cue below sits on that grid (beat index k -> T0 + k * P) so text, logos and light
// all land on the music instead of on guessed timestamps.
const BEAT = 0.522;
const FIRST_BEAT = 0.885;
const at = (k: number) => FIRST_BEAT + k * BEAT;
const BEAT_COUNT = 20;
const INTRO_END = at(18);

// Beat -> cue
// b0  SRUSTI card wipes in            b10 light sweeps across the logo
// b4  ESSPL joins                     b12 theme: Virasat
// b6  PRESENTS                        b14 tagline
// b7  light line charges (anticipation)  b18 shutter opens onto the site
// b8  TECHHACK 3.0 reveal (strongest accent in the track)
const STEP_TIMES = [at(0), at(4), at(6), at(7), at(8), at(10), at(12), at(14)];

const STATUS = [
  'Initialising',
  'Srusti Academy',
  'ESSPL',
  'Presents',
  'Charging',
  'TechHack 3.0',
  'IT Hackathon',
  'Theme · Virasat',
  'Entering',
];

const ENERGY: ReadonlyArray<readonly [number, number]> = [
  [0, 0.12],
  [at(0), 0.2],
  [at(4), 0.35],
  [at(6), 0.5],
  [at(8), 1],
  [at(10), 0.8],
  [at(14), 0.5],
  [INTRO_END, 0.6],
];

function shouldPlay(): boolean {
  if (prefersReducedMotion()) return false;
  try {
    return sessionStorage.getItem(SESSION_KEY) !== '1';
  } catch {
    return true;
  }
}

function beatStrength(k: number): number {
  if (k === 8 || k === 16) return 1;
  if (k % 4 === 0) return 0.8;
  if (k % 2 === 0) return 0.42;
  return 0.22;
}

function beatEnvelope(sec: number): number {
  let env = 0;
  for (let k = 0; k < BEAT_COUNT; k++) {
    const dt = sec - at(k);
    if (dt < 0) break;
    if (dt > 0.6) continue;
    const v = beatStrength(k) * Math.exp(-dt * 6.5);
    if (v > env) env = v;
  }
  return env;
}

function energyAt(sec: number): number {
  for (let i = 1; i < ENERGY.length; i++) {
    const [t1, v1] = ENERGY[i];
    if (sec <= t1) {
      const [t0, v0] = ENERGY[i - 1];
      return v0 + ((v1 - v0) * (sec - t0)) / (t1 - t0);
    }
  }
  return ENERGY[ENERGY.length - 1][1];
}

function stepAt(sec: number): number {
  let s = 0;
  for (let i = 0; i < STEP_TIMES.length; i++) if (sec >= STEP_TIMES[i]) s = i + 1;
  return s;
}

type AudioMode = 'pending' | 'audio' | 'clock';

export function Loader() {
  const [phase, setPhase] = useState<'open' | 'leaving' | 'done'>(() => (shouldPlay() ? 'open' : 'done'));
  const [step, setStep] = useState(0);
  const [lite] = useState(() => (
    typeof window !== 'undefined' && (window.innerWidth < 720 || window.matchMedia('(pointer: coarse)').matches)
  ));
  const [showVideo] = useState(() => {
    if (typeof window === 'undefined') return false;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    return window.innerWidth >= 720 && !connection?.saveData;
  });

  const dialogRef = useRef<HTMLDialogElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);
  const modeRef = useRef<AudioMode>('pending');
  const active = phase !== 'done';

  useLayoutEffect(() => {
    if (!active) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const audio = audioRef.current;
    const video = videoRef.current;
    dialog.showModal();
    document.documentElement.classList.add('is-intro');
    return () => {
      dialog.close();
      document.documentElement.classList.remove('is-intro');
      video?.pause();
      audio?.pause();
    };
  }, [active]);

  useLayoutEffect(() => {
    if (phase === 'leaving') document.documentElement.classList.remove('is-intro');
  }, [phase]);

  useEffect(() => {
    if (phase !== 'open') return;
    const dialog = dialogRef.current;
    const audio = audioRef.current;
    const video = videoRef.current;
    const canvas = fxRef.current;
    if (!dialog) return;

    modeRef.current = 'pending';
    let clockStart = performance.now();
    let audioStartedAt = 0;
    let lastCT = -1;
    let lastCTPerf = 0;

    if (video) {
      video.playbackRate = 0.8;
      void video.play().catch(() => {});
    }

    const clockSec = () => (performance.now() - clockStart) / 1000;

    const onPlaying = () => {
      if (!audio) return;
      if (modeRef.current === 'clock') audio.currentTime = Math.min(INTRO_END, clockSec());
      modeRef.current = 'audio';
      audioStartedAt = performance.now();
    };
    audio?.addEventListener('playing', onPlaying);

    const tryAudio = () => {
      if (!audio || !audio.paused) return;
      if (modeRef.current === 'clock') audio.currentTime = Math.min(INTRO_END, clockSec());
      audio.muted = false;
      audio.volume = 0;
      audio.play().catch((error: unknown) => {
        // Only a policy block (no user gesture yet) switches to the clock; the next tap starts the music in sync.
        if ((error as DOMException)?.name === 'NotAllowedError' && modeRef.current === 'pending') {
          modeRef.current = 'clock';
          clockStart = performance.now();
        }
      });
    };
    tryAudio();

    // If audio never reports "playing", run on the clock after a short grace period.
    const pendingTimer = window.setTimeout(() => {
      if (modeRef.current === 'pending') {
        modeRef.current = 'clock';
        clockStart = performance.now();
      }
    }, 1400);

    const gestures = ['pointerdown', 'pointerup', 'keydown', 'touchstart', 'touchend', 'click'] as const;
    gestures.forEach((name) => window.addEventListener(name, tryAudio, { passive: true, capture: true }));

    const fx = canvas ? createLoaderFx(canvas, lite) : null;
    const onResize = () => fx?.resize();
    window.addEventListener('resize', onResize);

    // Pointer parallax / cursor light
    const target = { x: 0, y: 0, moved: false };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      target.x = (event.clientX / window.innerWidth) * 2 - 1;
      target.y = (event.clientY / window.innerHeight) * 2 - 1;
      target.moved = true;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let frame = 0;
    let lastNow = performance.now();
    let lastStep = 0;
    let beat = 0;
    let px = 0;
    let py = 0;
    let lastPct = -1;

    let finished = false;
    let lastTickPerf = performance.now();
    let lastSync = 0;

    const finish = () => {
      finished = true;
      setPhase((current) => (current === 'open' ? 'leaving' : current));
    };

    const tick = (now: number, fromRaf: boolean) => {
      if (finished) return;
      lastTickPerf = now;
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      // Don't rely only on the 'playing' event: if the track is audibly running, lock to it.
      if (audio && modeRef.current !== 'audio' && !audio.paused && audio.readyState >= 3 && audio.currentTime > 0.05) onPlaying();

      let sync = 0;
      const mode = modeRef.current;
      if (mode === 'audio' && audio) {
        if (audio.currentTime !== lastCT) {
          lastCT = audio.currentTime;
          lastCTPerf = now;
        }
        sync = lastCT + Math.min(0.05, (now - lastCTPerf) / 1000);
        // Audio stalled (buffering / paused by the browser): carry on from the clock so the intro never freezes.
        if (now - lastCTPerf > 700) {
          modeRef.current = 'clock';
          clockStart = now - lastSync * 1000;
          sync = lastSync;
        }
        // Gentle fade-in so the track opens softly rather than abruptly
        audio.volume = Math.min(0.9, ((now - audioStartedAt) / 1400) * 0.9);
      } else if (mode === 'clock') {
        sync = clockSec();
      }

      sync = Math.max(sync, lastSync);
      lastSync = sync;

      if (video && video.paused) void video.play().catch(() => {});

      const nextStep = stepAt(sync);
      if (nextStep !== lastStep) {
        lastStep = nextStep;
        setStep(nextStep);
      }

      const env = beatEnvelope(sync);
      beat = env > beat ? beat + (env - beat) * 0.85 : env;
      px += (target.x - px) * Math.min(1, dt * 5);
      py += (target.y - py) * Math.min(1, dt * 5);
      const progress = Math.min(1, sync / INTRO_END);

      dialog.style.setProperty('--beat', beat.toFixed(3));
      dialog.style.setProperty('--prog', progress.toFixed(3));
      dialog.style.setProperty('--px', px.toFixed(3));
      dialog.style.setProperty('--py', py.toFixed(3));

      const pct = Math.round(progress * 100);
      if (pct !== lastPct && pctRef.current) {
        lastPct = pct;
        pctRef.current.textContent = String(pct).padStart(3, '0');
      }

      fx?.frame(dt, { time: sync, beat, energy: energyAt(sync), px, py, pointer: target.moved });

      if (sync >= INTRO_END) finish();
      else if (fromRaf) frame = requestAnimationFrame((t) => tick(t, true));
    };
    frame = requestAnimationFrame((t) => tick(t, true));

    // Fallbacks: if animation frames are throttled (background tab, busy pane) keep the timeline moving,
    // and never let the intro outlive its own length.
    const watchdog = window.setInterval(() => {
      const now = performance.now();
      if (now - lastTickPerf > 400) tick(now, false);
    }, 250);
    const failsafe = window.setTimeout(finish, (INTRO_END + 4) * 1000);

    return () => {
      finished = true;
      cancelAnimationFrame(frame);
      window.clearInterval(watchdog);
      window.clearTimeout(failsafe);
      window.clearTimeout(pendingTimer);
      audio?.removeEventListener('playing', onPlaying);
      gestures.forEach((name) => window.removeEventListener(name, tryAudio, { capture: true }));
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
    };
  }, [phase, lite]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // The intro can still finish when session storage is unavailable.
    }

    const audio = audioRef.current;
    const start = performance.now();
    const volume = audio?.volume ?? 0;
    let frame = 0;
    if (audio && !audio.paused) {
      const fade = (now: number) => {
        const t = Math.min(1, (now - start) / EXIT_DURATION);
        audio.volume = volume * (1 - t) * (1 - t);
        if (t < 1) frame = requestAnimationFrame(fade);
      };
      frame = requestAnimationFrame(fade);
    }

    const timer = window.setTimeout(() => {
      audio?.pause();
      setPhase('done');
    }, EXIT_DURATION);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [phase]);

  function skipIntro() {
    if (phase === 'open') setPhase('leaving');
  }

  if (!active) return null;

  const stepClasses = Array.from({ length: step }, (_, i) => `s-${i + 1}`).join(' ');

  return (
    <dialog
      ref={dialogRef}
      className={`loader ${stepClasses}`}
      data-phase={phase}
      aria-labelledby="loader-title"
      style={{
        '--intro-exit': `${EXIT_DURATION}ms`,
        '--intro-poster': `url("${loaderPoster}")`,
      } as CSSProperties}
      onCancel={(event) => {
        event.preventDefault();
        skipIntro();
      }}
    >
      <div className="loader-media" aria-hidden="true">
        {showVideo && (
          <video
            ref={videoRef}
            src={loaderVideo}
            poster={loaderPoster}
            autoPlay
            muted
            playsInline
            loop
            preload="auto"
            onError={(event) => { event.currentTarget.hidden = true; }}
          />
        )}
        <span className="loader-shade" />
        <canvas ref={fxRef} className="loader-fx" />
      </div>
      <audio ref={audioRef} src={loaderTheme} preload="auto" hidden />

      <div className="loader-hud" aria-hidden="true">
        <span className="loader-hud-tl">
          <b>TechHack // 3.0</b>
          <i key={step}>{STATUS[Math.min(step, STATUS.length - 1)]}</i>
        </span>
        <span className="loader-hud-tr"><span ref={pctRef}>000</span><u>%</u></span>
        <span className="loader-hud-bl">Virasat Edition</span>
      </div>

      <div className="loader-layout">
        <div className="loader-stage">
          {/* b0 SRUSTI -> b4 ESSPL -> b6 PRESENTS, then lifts away on b8 */}
          <div className="loader-partners">
            <div className="loader-plate">
              <span className="loader-glint" aria-hidden="true" />
              <img
                className="loader-brand-srusti"
                src={srustiBrand}
                width={408}
                height={87}
                alt="Srusti Academy of Management and Technology (Autonomous)"
              />
              <span className="loader-esspl-slot">
                <span className="loader-esspl-inner">
                  <span className="loader-brand-x" aria-hidden="true">
                    <X size={16} strokeWidth={2.4} />
                  </span>
                  <img className="loader-brand-esspl" src={essplBrand} width={185} height={49} alt="ESSPL" />
                </span>
              </span>
            </div>
            <p className="loader-presents">
              <span className="loader-rule" aria-hidden="true" />
              <span>Presents</span>
              <span className="loader-rule" aria-hidden="true" />
            </p>
          </div>

          {/* b7 light line charges -> b8 TECHHACK 3.0 opens from it -> b10 sweep -> b12 theme -> b14 tagline */}
          <div className="loader-hero">
            <div className="loader-lockup">
              <span className="loader-flare" aria-hidden="true" />
              <span className="loader-beam" aria-hidden="true" />
              <img className="loader-logo-glow" src={techhackLogo} width={1200} height={676} alt="" aria-hidden="true" />
              <div className="loader-logo-reveal">
                <img
                  className="loader-logo-img"
                  src={techhackLogo}
                  width={1200}
                  height={676}
                  alt="Srusti TechHack 3.0 — IT Hackathon"
                  draggable={false}
                />
                <span
                  className="loader-sheen"
                  aria-hidden="true"
                  style={{ WebkitMaskImage: `url(${techhackLogo})`, maskImage: `url(${techhackLogo})` }}
                />
              </div>
            </div>
            <h2 id="loader-title" className="sr-only">Srusti TechHack 3.0</h2>
            <p className="loader-theme" lang="or">
              <span className="loader-rule" aria-hidden="true" />
              <span>ବିରାସତ</span>
              <span className="loader-rule" aria-hidden="true" />
            </p>
            <p className="loader-tagline">Code the past. Protect the future.</p>
          </div>
        </div>

        <div className="loader-controls">
          <span className="loader-track" role="progressbar" aria-label="Loading intro" aria-hidden="true"><span /></span>
          <div className="loader-buttons">
            <button type="button" className="loader-btn" onClick={skipIntro} disabled={phase === 'leaving'}>
              Skip intro
            </button>
          </div>
        </div>
      </div>

      <span className="loader-bar loader-bar-top" aria-hidden="true" />
      <span className="loader-bar loader-bar-bottom" aria-hidden="true" />
    </dialog>
  );
}
