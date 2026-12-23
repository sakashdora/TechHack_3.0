import { X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import essplBrand from '../../assets/esspl-brand.png';
import konarkSunWheel from '../../assets/konark-sun-wheel.webp';
import loaderPoster from '../../assets/loader-temples-poster.webp';
import loaderVideo from '../../assets/loader-temples.mp4';
import loaderTheme from '../../assets/loader-theme.mp3';
import srustiShield from '../../assets/srusti-shield.png';
import techhackLogo from '../../assets/techhack-logo.webp';
import { prefersReducedMotion } from '../../lib/motion';
import '../../styles/loader.css';
import { createLoaderFx } from './loaderFx';

const SESSION_KEY = 'th3-intro-seen';
const EXIT_DURATION = 900;
const INTRO_END = 10.2;

// Real 20Hz RMS energy envelope extracted from loader-theme.mp3 (0.00s – 10.45s, 50ms bins)
const ENV = [
  0.02, 0.08, 0.24, 0.32, 0.34, 0.4, 0.2, 0.24, 0.31, 0.34, 0.44, 0.34, 0.26, 0.22, 0.22, 0.22, 0.27, 0.7, 0.91, 0.79,
  1.0, 0.8, 0.96, 0.49, 0.48, 0.78, 0.88, 0.74, 0.76, 0.73, 0.75, 0.54, 0.58, 0.69, 0.6, 0.64, 0.63, 0.69, 0.65, 0.81,
  0.75, 0.74, 0.59, 0.49, 0.49, 0.58, 0.71, 0.64, 0.55, 0.83, 0.91, 0.69, 0.48, 0.53, 0.63, 0.45, 0.53, 0.64, 0.47, 0.7,
  0.94, 0.78, 0.57, 0.41, 0.56, 0.32, 0.27, 0.7, 0.54, 0.57, 0.76, 0.84, 0.59, 0.36, 0.3, 0.63, 0.45, 0.49, 0.56, 0.57,
  0.69, 0.84, 0.76, 0.66, 0.39, 0.48, 0.49, 0.51, 0.6, 0.46, 0.57, 0.83, 0.81, 0.65, 0.57, 0.54, 0.59, 0.49, 0.53, 0.62,
  0.45, 0.93, 0.9, 0.93, 0.68, 0.51, 0.54, 0.3, 0.41, 0.71, 0.66, 0.66, 0.78, 0.81, 0.48, 0.39, 0.47, 0.6, 0.47, 0.61,
  0.66, 0.43, 0.9, 0.87, 0.83, 0.43, 0.41, 0.45, 0.49, 0.55, 0.58, 0.46, 0.66, 0.86, 0.88, 0.55, 0.22, 0.56, 0.55, 0.41,
  0.53, 0.59, 0.45, 0.91, 0.82, 0.71, 0.53, 0.37, 0.33, 0.25, 0.41, 0.67, 0.53, 0.67, 0.82, 0.79, 0.51, 0.35, 0.65, 0.56,
  0.42, 0.66, 0.69, 0.62, 0.86, 0.87, 0.76, 0.52, 0.39, 0.64, 0.51, 0.59, 0.61, 0.43, 0.72, 0.88, 0.75, 0.61, 0.49, 0.63,
  0.4, 0.31, 0.62, 0.56, 0.64, 0.99, 0.88, 0.82, 0.51, 0.68, 0.58, 0.4, 0.72, 0.76, 0.63, 0.76, 0.87, 0.66, 0.47, 0.35,
  0.62, 0.56, 0.52, 0.67, 0.6, 0.7, 0.75, 0.71, 0.64, 0.5,
] as const;

// Real acoustic drop timestamps from loader-theme.mp3:
// 0.90s Srusti shield slides in from left -> 2.50s ESSPL slides in from right ->
// 3.00s PRESENTS -> 4.55s beam charges -> 5.05s Konark Wheel + TECHHACK 3.0 ->
// 6.10s gold sheen -> 7.15s Virasat (ବିରାସତ) -> 8.20s tagline
const STEP_TIMES = [0.9, 2.5, 3.0, 4.55, 5.05, 6.1, 7.15, 8.2] as const;

function shouldPlay(): boolean {
  if (prefersReducedMotion()) return false;
  if (typeof navigator !== 'undefined') {
    if (navigator.webdriver) return false;
    if (/bot|googlebot|crawler|spider|bingbot|duckduckbot|applebot|twitterbot|facebookexternalhit|linkedinbot|lighthouse|pagespeed/i.test(navigator.userAgent)) {
      return false;
    }
  }
  try {
    return sessionStorage.getItem(SESSION_KEY) !== '1';
  } catch {
    return true;
  }
}

function sampleEnvelope(sec: number): number {
  const f = Math.max(0, Math.min(ENV.length - 1.001, sec * 20));
  const i = Math.floor(f);
  const frac = f - i;
  const raw = ENV[i] + (ENV[i + 1] - ENV[i]) * frac;
  // Emphasize kick/drop peaks above the track floor for crisp visual pulse
  return Math.max(0, Math.min(1, (raw - 0.28) / 0.68));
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
  const modeRef = useRef<AudioMode>('pending');
  const stoppedRef = useRef(false);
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
      stoppedRef.current = true;
      dialog.close();
      document.documentElement.classList.remove('is-intro');
      video?.pause();
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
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

    stoppedRef.current = false;
    modeRef.current = 'pending';
    let clockStart = performance.now();
    let lastCT = -1;
    let lastCTPerf = 0;

    if (video) {
      video.playbackRate = 0.8;
      void video.play().catch(() => {});
    }

    const clockSec = () => (performance.now() - clockStart) / 1000;

    const onPlaying = () => {
      if (!audio || stoppedRef.current) {
        audio?.pause();
        return;
      }
      if (modeRef.current === 'clock') audio.currentTime = Math.min(INTRO_END, clockSec());
      modeRef.current = 'audio';
    };
    audio?.addEventListener('playing', onPlaying);

    const tryAudio = () => {
      if (!audio || stoppedRef.current || !audio.paused) return;
      if (modeRef.current === 'clock') audio.currentTime = Math.min(INTRO_END, clockSec());
      audio.muted = false;
      audio.volume = 0.92;
      audio.play().then(
        () => {
          // Guard against a pending play() promise resolving after Skip/Leaving already started.
          if (stoppedRef.current) {
            audio.pause();
            audio.currentTime = 0;
          }
        },
        (error: unknown) => {
          if ((error as DOMException)?.name === 'NotAllowedError' && modeRef.current === 'pending') {
            modeRef.current = 'clock';
            clockStart = performance.now();
          }
        }
      );
    };
    tryAudio();

    const pendingTimer = window.setTimeout(() => {
      if (modeRef.current === 'pending') {
        modeRef.current = 'clock';
        clockStart = performance.now();
      }
    }, 600);

    const gestures = ['pointerdown', 'pointerup', 'keydown', 'touchstart', 'touchend', 'click'] as const;
    gestures.forEach((name) => window.addEventListener(name, tryAudio, { passive: true, capture: true }));

    const fx = canvas ? createLoaderFx(canvas, lite) : null;
    const onResize = () => fx?.resize();
    window.addEventListener('resize', onResize);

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

    let finished = false;
    let lastTickPerf = performance.now();
    let lastSync = 0;

    const finish = () => {
      if (finished) return;
      finished = true;
      stoppedRef.current = true;
      setPhase((current) => (current === 'open' ? 'leaving' : current));
    };

    const tick = (now: number, fromRaf: boolean) => {
      if (finished || stoppedRef.current) return;
      lastTickPerf = now;
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      if (audio && modeRef.current !== 'audio' && !audio.paused && audio.readyState >= 3 && audio.currentTime > 0.04) {
        onPlaying();
      }

      let sync = 0;
      const mode = modeRef.current;
      if (mode === 'audio' && audio) {
        if (audio.currentTime !== lastCT) {
          lastCT = audio.currentTime;
          lastCTPerf = now;
        }
        sync = lastCT + Math.min(0.05, (now - lastCTPerf) / 1000);
        if (now - lastCTPerf > 700) {
          modeRef.current = 'clock';
          clockStart = now - lastSync * 1000;
          sync = lastSync;
        }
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

      // Smooth asymmetric follower on the real waveform envelope (fast attack, smooth release)
      const env = sampleEnvelope(sync);
      const rate = env > beat ? 0.65 : 0.22;
      beat += (env - beat) * rate;

      px += (target.x - px) * Math.min(1, dt * 5);
      py += (target.y - py) * Math.min(1, dt * 5);
      const progress = Math.min(1, sync / INTRO_END);

      dialog.style.setProperty('--beat', beat.toFixed(3));
      dialog.style.setProperty('--prog', progress.toFixed(3));
      dialog.style.setProperty('--px', px.toFixed(3));
      dialog.style.setProperty('--py', py.toFixed(3));

      fx?.frame(dt, { time: sync, beat, energy: 0.25 + env * 0.75, px, py, pointer: target.moved });

      if (sync >= INTRO_END) finish();
      else if (fromRaf) frame = requestAnimationFrame((t) => tick(t, true));
    };
    frame = requestAnimationFrame((t) => tick(t, true));

    const watchdog = window.setInterval(() => {
      const now = performance.now();
      if (now - lastTickPerf > 400) tick(now, false);
    }, 250);
    const failsafe = window.setTimeout(finish, (INTRO_END + 3) * 1000);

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
    stoppedRef.current = true;
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // The intro can still finish when session storage is unavailable.
    }

    const audio = audioRef.current;
    const start = performance.now();
    const volume = audio?.volume ?? 0;
    let frame = 0;

    if (audio) {
      if (audio.paused) {
        audio.pause();
        audio.currentTime = 0;
      } else {
        const fade = (now: number) => {
          const t = Math.min(1, (now - start) / EXIT_DURATION);
          audio.volume = volume * (1 - t) * (1 - t);
          if (t < 1 && !audio.paused) frame = requestAnimationFrame(fade);
          else {
            audio.pause();
            audio.currentTime = 0;
          }
        };
        frame = requestAnimationFrame(fade);
      }
    }

    const timer = window.setTimeout(() => {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      setPhase('done');
    }, EXIT_DURATION);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    };
  }, [phase]);

  function skipIntro() {
    if (phase === 'open') {
      stoppedRef.current = true;
      setPhase('leaving');
    }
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
            onLoadedMetadata={(event) => { event.currentTarget.playbackRate = 0.8; }}
            onPlay={(event) => { event.currentTarget.playbackRate = 0.8; }}
            onError={(event) => { event.currentTarget.hidden = true; }}
          />
        )}
        <span className="loader-shade" />
        <canvas ref={fxRef} className="loader-fx" />
      </div>
      <audio ref={audioRef} src={loaderTheme} preload="auto" hidden />

      {/* Top-left corner branding: just Srusti TechHack 3.0 */}
      <div className="loader-corners" aria-hidden="true">
        <div className="loader-corner loader-corner--tl">
          <span className="loader-corner-kicker">
            Srusti TechHack <em>3.0</em>
          </span>
        </div>
      </div>

      <div className="loader-layout">
        <div className="loader-stage">
          {/* 0.90s SRUSTI shield (left) -> 2.50s ESSPL (right) -> 3.00s PRESENTS */}
          <div className="loader-partners">
            <div className="loader-brands">
              <img
                className="loader-brand-srusti"
                src={srustiShield}
                width={281}
                height={294}
                alt="Srusti College Logo"
              />
              <span className="loader-esspl-slot">
                <span className="loader-esspl-inner">
                  <span className="loader-brand-x" aria-hidden="true">
                    <X size={16} strokeWidth={2.2} />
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

          {/* 4.55s charge -> 5.05s Konark Wheel + TECHHACK 3.0 -> 6.10s sweep -> 7.15s theme -> 8.20s tagline */}
          <div className="loader-hero">
            <div className="loader-lockup">
              <div className="loader-wheel-bg" aria-hidden="true">
                <img className="loader-wheel" src={konarkSunWheel} width={960} height={960} alt="" />
              </div>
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
