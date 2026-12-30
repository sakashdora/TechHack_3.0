import { X } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import heroTemples from '../../assets/hero-odisha-temples.webp';
import konarkSunWheel from '../../assets/konark-sun-wheel-720.webp';
import essplBrand from '../../assets/loader/esspl.webp';
import logoFull from '../../assets/loader/logo-full-900.webp';
import logoHack from '../../assets/loader/logo-hack.webp';
import logoIt from '../../assets/loader/logo-it.webp';
import logoSrusti from '../../assets/loader/logo-srusti.webp';
import logoSwoosh from '../../assets/loader/logo-swoosh.webp';
import logoTech from '../../assets/loader/logo-tech.webp';
import logoTower from '../../assets/loader/logo-tower.webp';
import srustiShield from '../../assets/loader/srusti-shield.webp';
import temples from '../../assets/loader/temples-1400.webp';
import loaderTheme from '../../assets/loader/theme.mp3';
import { finishIntro } from '../../lib/boot';
import { prefersReducedMotion } from '../../lib/motion';
import '../../styles/loader.css';
import { createLoaderAudio } from './loaderAudio';
import { BEAT, beat, beatStrength, CUE, FIRST_BEAT, pulseAt, wheelAngleAt } from './loaderBeats';
import { createLoaderScene } from './loaderScene';

const SESSION_KEY = 'th3-intro-seen';
const EXIT_SECONDS = 1;
/** Longest wait for artwork and music before the intro starts with whatever has arrived. */
const MAX_WAIT = 1500;
const LAST_BEAT = 17;

// The TechHack logo cut into layers, back to front: [name, image, left, top, width] on its 1200 × 676 canvas.
const LOGO_LAYERS = [
  ['tower', logoTower, 628, 0, 335],
  ['swoosh', logoSwoosh, 280, 462, 497],
  ['tech', logoTech, 0, 124, 449],
  ['hack', logoHack, 440, 217, 760],
  ['srusti', logoSrusti, 321, 92, 341],
  ['it', logoIt, 626, 427, 409],
] as const;

function shouldPlay(): boolean {
  if (prefersReducedMotion()) return false;
  if (typeof navigator !== 'undefined') {
    if (navigator.webdriver) return false;
    // Slow connections and low-memory phones go straight to the page.
    const { connection, deviceMemory } = navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
      deviceMemory?: number;
    };
    if (connection?.saveData || /2g/.test(connection?.effectiveType ?? '') || (deviceMemory ?? 8) <= 2) return false;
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

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const easeOut = (value: number) => 1 - (1 - clamp01(value)) ** 3;
const easeInOut = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

// Accelerate into the beat, then settle after it.
const HIT = 'cubic-bezier(.6, 0, .9, .4)';
const SETTLE = 'cubic-bezier(.2, .8, .3, 1)';

type Track = [time: number, frame: Keyframe, easing?: string][];

/**
 * Builds every DOM move as one timeline measured in track seconds. The browser runs them on the
 * compositor (transform / opacity), and the frame loop only corrects them if they drift from the music.
 */
function buildTimeline(root: HTMLElement): Animation[] {
  const total = beat(LAST_BEAT) + EXIT_SECONDS;
  const animations: Animation[] = [];
  const add = (selector: string, track: Track) => {
    const element = root.querySelector<HTMLElement>(selector);
    if (!element) return;
    const frames = track.map(([time, frame, easing = 'linear']) => ({
      ...frame,
      offset: clamp01(time / total),
      easing,
    }));
    const animation = element.animate(
      [{ ...track[0][1], offset: 0 }, ...frames, { ...track[track.length - 1][1], offset: 1 }],
      { duration: total * 1000, fill: 'both' }
    );
    animation.pause();
    animations.push(animation);
  };

  // ── College and partner: large in the wheel, then up to the top as the light gathers ──
  const partners = root.querySelector<HTMLElement>('.loader-partners');
  const shield = root.querySelector<HTMLElement>('.loader-shield');
  const lockup = root.querySelector<HTMLElement>('.loader-lockup');
  if (partners && shield && lockup) {
    const groupWidth = partners.offsetWidth;
    const lift = lockup.offsetTop - (partners.offsetTop + partners.offsetHeight / 2);
    const solo = Math.min(2.1, (window.innerWidth * 0.5) / shield.offsetWidth);
    const duo = Math.min(1.75, (window.innerWidth * 0.86) / groupWidth);
    const centred = groupWidth / 2 - (shield.offsetLeft + shield.offsetWidth / 2);
    const at = (y: number, scale: number) => ({ transform: `translateY(${y.toFixed(1)}px) scale(${scale.toFixed(3)})` });

    add('.loader-partners', [
      [CUE.esspl - 0.36, at(lift, solo), 'cubic-bezier(.65, 0, .35, 1)'],
      [CUE.esspl, at(lift, duo)],
      [CUE.charge, at(lift, duo), 'cubic-bezier(.7, 0, .2, 1)'],
      [CUE.drop, at(0, 1)],
    ]);
    add('.loader-shield', [
      [CUE.shield - 0.42, { opacity: 0, transform: `translateX(${centred}px) scale(2.3) rotate(-7deg)` }, HIT],
      [CUE.shield - 0.2, { opacity: 1, transform: `translateX(${centred}px) scale(1.72) rotate(-5deg)` }, HIT],
      [CUE.shield, { opacity: 1, transform: `translateX(${centred}px) scale(.95) rotate(0deg)` }, SETTLE],
      [CUE.shield + 0.2, { opacity: 1, transform: `translateX(${centred}px) scale(1) rotate(0deg)` }],
      [CUE.esspl - 0.36, { opacity: 1, transform: `translateX(${centred}px) scale(1) rotate(0deg)` }, HIT],
      [CUE.esspl, { opacity: 1, transform: 'translateX(0px) scale(1) rotate(0deg)' }],
    ]);
    add('.loader-esspl', [
      [CUE.esspl - 0.36, { opacity: 0, transform: `translateX(${groupWidth * 0.9}px)` }, HIT],
      [CUE.esspl - 0.16, { opacity: 1, transform: `translateX(${groupWidth * 0.45}px)` }, HIT],
      [CUE.esspl, { opacity: 1, transform: 'translateX(-6px)' }, SETTLE],
      [CUE.esspl + 0.22, { opacity: 1, transform: 'translateX(0px)' }],
    ]);
  }
  add('.loader-cross', [
    [CUE.cross - 0.18, { opacity: 0, transform: 'rotate(-180deg) scale(0)' }, HIT],
    [CUE.cross, { opacity: 1, transform: 'rotate(0deg) scale(1.5)' }, SETTLE],
    [CUE.cross + 0.25, { opacity: 1, transform: 'rotate(0deg) scale(1)' }],
  ]);
  add('.loader-presents', [
    [CUE.presents - 0.14, { opacity: 0, transform: 'scaleX(.6)' }, HIT],
    [CUE.presents, { opacity: 1, transform: 'scaleX(1.05)' }, SETTLE],
    [CUE.presents + 0.25, { opacity: 1, transform: 'scaleX(1)' }],
  ]);

  // Cream on the night sky, ink once the sun is up.
  add('.loader-partners > .loader-presents', [
    [CUE.drop, { color: 'rgb(246 223 174)' }],
    [CUE.drop + 0.35, { color: '#1d1046' }],
  ]);
  add('.loader-cross > svg', [
    [CUE.drop, { color: 'rgb(246 223 174)' }],
    [CUE.drop + 0.35, { color: '#1d1046' }],
  ]);

  // ── TechHack logo: one layer per hit ──
  add('.loader-layer--tech', [
    [CUE.drop - 0.24, { opacity: 0, transform: 'translateX(-170%) skewX(-14deg)' }, HIT],
    [CUE.drop - 0.1, { opacity: 1, transform: 'translateX(-70%) skewX(-14deg)' }, HIT],
    [CUE.drop, { opacity: 1, transform: 'translateX(2.5%) skewX(5deg)' }, SETTLE],
    [CUE.drop + 0.26, { opacity: 1, transform: 'translateX(0%) skewX(0deg)' }],
    [CUE.hack, { opacity: 1, transform: 'translateX(0%) skewX(0deg)' }, SETTLE],
    [CUE.hack + 0.05, { opacity: 1, transform: 'translateX(-2.2%) skewX(-2deg)' }, SETTLE],
    [CUE.hack + 0.3, { opacity: 1, transform: 'translateX(0%) skewX(0deg)' }],
  ]);
  add('.loader-layer--hack', [
    [CUE.hack - 0.24, { opacity: 0, transform: 'translateX(110%) skewX(14deg)' }, HIT],
    [CUE.hack - 0.1, { opacity: 1, transform: 'translateX(46%) skewX(14deg)' }, HIT],
    [CUE.hack, { opacity: 1, transform: 'translateX(-1%) skewX(-4deg)' }, SETTLE],
    [CUE.hack + 0.28, { opacity: 1, transform: 'translateX(0%) skewX(0deg)' }],
  ]);
  add('.loader-layer--srusti', [
    [CUE.srusti - 0.2, { opacity: 0, transform: 'translateY(-150%)' }, HIT],
    [CUE.srusti, { opacity: 1, transform: 'translateY(8%)' }, SETTLE],
    [CUE.srusti + 0.2, { opacity: 1, transform: 'translateY(0%)' }],
  ]);
  add('.loader-layer--tower', [
    [CUE.tower - 0.26, { opacity: 1, clipPath: 'inset(100% 0 0 0)', transform: 'translateY(9%)' }, HIT],
    [CUE.tower, { opacity: 1, clipPath: 'inset(0% 0 0 0)', transform: 'translateY(-1.5%)' }, SETTLE],
    [CUE.tower + 0.24, { opacity: 1, clipPath: 'inset(0% 0 0 0)', transform: 'translateY(0%)' }],
  ]);
  add('.loader-layer--swoosh', [
    [CUE.swoosh - 0.2, { clipPath: 'inset(0 100% 0 0)' }, HIT],
    [CUE.swoosh + 0.04, { clipPath: 'inset(0 0% 0 0)' }],
  ]);
  add('.loader-layer--it', [
    [CUE.it - 0.18, { opacity: 0, transform: 'scale(2)' }, HIT],
    [CUE.it, { opacity: 1, transform: 'scale(.95)' }, SETTLE],
    [CUE.it + 0.2, { opacity: 1, transform: 'scale(1)' }],
  ]);
  // The untouched logo takes over once every layer is seated, so no seams can show.
  add('.loader-logo', [
    [CUE.it + 0.3, { opacity: 0 }],
    [CUE.it + 0.32, { opacity: 1 }],
  ]);
  add('.loader-layers', [
    [CUE.it + 0.36, { opacity: 1 }],
    [CUE.it + 0.38, { opacity: 0 }],
  ]);
  add('.loader-sheen > span', [
    [CUE.sheen - 0.1, { transform: 'translateX(-110%)' }, 'cubic-bezier(.4, 0, .2, 1)'],
    [CUE.sheen + 0.75, { transform: 'translateX(330%)' }],
  ]);

  add('.loader-theme', [
    [CUE.theme - 0.16, { opacity: 0, transform: 'scale(1.5)' }, HIT],
    [CUE.theme, { opacity: 1, transform: 'scale(.96)' }, SETTLE],
    [CUE.theme + 0.24, { opacity: 1, transform: 'scale(1)' }],
  ]);
  add('.loader-tagline', [
    [CUE.tagline - 0.2, { opacity: 0, transform: 'translateY(16px)' }, HIT],
    [CUE.tagline, { opacity: 1, transform: 'translateY(-2px)' }, SETTLE],
    [CUE.tagline + 0.2, { opacity: 1, transform: 'translateY(0px)' }],
  ]);

  // ── Everything on stage breathes with each beat ──
  const pulse = (selector: string, first: number, last: number, amount: number) => {
    const track: Track = [];
    for (let n = first; n <= last; n++) {
      track.push([beat(n) - 0.05, { transform: 'scale(1)' }, 'ease-in']);
      track.push([beat(n) + 0.015, { transform: `scale(${1 + amount * beatStrength(n)})` }, SETTLE]);
      track.push([beat(n) + BEAT * 0.7, { transform: 'scale(1)' }]);
    }
    add(selector, track);
  };
  pulse('.loader-brands', 1, LAST_BEAT, 0.045);
  pulse('.loader-lockup-pulse', 10, LAST_BEAT, 0.03);
  return animations;
}

export function Loader() {
  const [phase, setPhase] = useState<'open' | 'leaving' | 'done'>(() => (shouldPlay() ? 'open' : 'done'));
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const exitRef = useRef<() => void>(() => {});
  const active = phase !== 'done';

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const canvas = canvasRef.current;
    if (!active || !dialog || !canvas) return;

    const page = document.documentElement;
    dialog.showModal();
    page.classList.add('is-intro');

    const lite = window.innerWidth < 720 || window.matchMedia('(pointer: coarse)').matches;
    const audio = createLoaderAudio(loaderTheme);
    const scene = createLoaderScene(canvas, temples, konarkSunWheel, lite);
    // Without WebGL (or if the device takes it away mid-intro) the logos play over the still temples.
    const useStill = () => {
      dialog.classList.add('loader--still');
      dialog.style.backgroundImage = `url("${heroTemples}")`;
    };
    if (!scene) useStill();
    canvas.addEventListener('webglcontextlost', useStill);
    const stage = dialog.querySelector<HTMLElement>('.loader-stage');
    const lockup = dialog.querySelector<HTMLElement>('.loader-lockup');
    const kick = dialog.querySelector<HTMLElement>('.loader-kick');
    const progress = dialog.querySelector<HTMLElement>('.loader-track > span');

    let animations: Animation[] = [];
    let center = { x: 0, y: 0 };
    let smallRadius = 0;
    let bigRadius = 0;

    let time = 0;            // position on the music timeline, seconds
    let ambient = 0;         // free-running time for drifting things
    let started = false;
    let exitAt = -1;         // `ambient` time at which the exit began
    let lastNow = performance.now();
    let lastTick = lastNow;
    let lastBeat = -1;
    let frame = 0;
    let closed = false;
    let spin = 0;            // extra wheel angle from the visitor
    let spinSpeed = 0;
    let cursor = 0;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0, px: 0, py: 0, seen: false, trail: 0 };

    const layout = () => {
      if (!lockup) return;
      center = { x: window.innerWidth / 2, y: lockup.offsetTop };
      smallRadius = Math.min(window.innerWidth * 0.4, window.innerHeight * 0.25);
      bigRadius = Math.min(window.innerWidth * 0.46, lockup.offsetWidth * 0.39);
      scene?.resize(center);
      animations.forEach((animation) => animation.cancel());
      animations = buildTimeline(dialog);
      animations.forEach((animation) => {
        animation.currentTime = time * 1000;
        if (started && !document.hidden) animation.play();
      });
    };
    layout();

    const start = () => {
      if (started || closed || exitAt >= 0) return;
      started = true;
      lastNow = performance.now(); // a slow frame while loading must not eat into the opening
      if (document.hidden) return;
      audio.unlock();
      audio.follow(() => time + (performance.now() - lastNow) / 1000);
      animations.forEach((animation) => animation.play());
    };

    const beginExit = () => {
      if (exitAt >= 0 || closed) return;
      exitAt = ambient;
      audio.fadeOut(EXIT_SECONDS * 0.95);
      finishIntro(); // the hero underneath starts its own entrance
      try {
        sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // The intro can still finish when session storage is unavailable.
      }
      stage?.animate(
        [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, offset: 0.36 }, { opacity: 0, transform: 'scale(1.35)' }],
        { duration: EXIT_SECONDS * 620, easing: 'cubic-bezier(.5, 0, .9, .5)', fill: 'forwards' }
      );
      setPhase('leaving');
      window.setTimeout(() => setPhase('done'), EXIT_SECONDS * 1000);
    };
    exitRef.current = beginExit;

    const tick = (now: number) => {
      if (closed) return;
      const dt = Math.max(0, (now - lastNow) / 1000);
      lastNow = now;
      lastTick = now;
      ambient += dt;

      if (started && exitAt < 0) {
        time += dt;
        const heard = audio.time();
        if (heard !== null) {
          const error = heard - time;
          time += Math.abs(error) > 0.12 ? error : error * 0.12;
        }
        const target = time * 1000;
        if (Math.abs(Number(animations[0]?.currentTime ?? target) - target) > 30) {
          animations.forEach((animation) => { animation.currentTime = target; });
        }
      }

      const beatNow = started ? Math.floor((time - FIRST_BEAT) / BEAT) : -1;
      if (beatNow > lastBeat && exitAt < 0) {
        lastBeat = beatNow;
        const big = beatNow === 0 || beatNow === 4 || beatNow === 8 || beatNow === 9;
        scene?.ring(center.x, center.y, beatStrength(beatNow) * (big ? 1.5 : 0.55));
      }

      const follow = 1 - Math.exp(-dt * 7);
      pointer.x += (pointer.tx - pointer.x) * follow;
      pointer.y += (pointer.ty - pointer.y) * follow;
      cursor += ((pointer.seen ? 1 : 0) - cursor) * follow;
      spin += spinSpeed * dt;
      spinSpeed *= Math.exp(-dt * 1.7);

      const sinceDrop = started ? time - CUE.drop : -1;
      const charge = sinceDrop < 0 ? easeInOut((time - CUE.charge) / BEAT) : 0;
      const grown = sinceDrop < 0 ? 0 : easeOut(sinceDrop / 0.7);
      const pulse = started ? pulseAt(time) : 0;
      const leaving = exitAt < 0 ? -1 : clamp01((ambient - exitAt) / (EXIT_SECONDS * 0.92));
      const reach = Math.hypot(Math.max(center.x, window.innerWidth - center.x), Math.max(center.y, window.innerHeight - center.y));

      scene?.frame({
        time: ambient,
        beat: pulse,
        dawn: sinceDrop < 0 ? 0 : easeOut(sinceDrop / 1.5),
        charge,
        angle: wheelAngleAt(started ? time : 0) + spin + ambient * 0.05,
        radius: (smallRadius * (1 - charge * 0.16) * (1 - grown) + bigRadius * grown) * (1 + pulse * 0.03),
        wheel: easeInOut(ambient / 1.1),
        spread: sinceDrop < -0.1 ? 0 : easeOut((sinceDrop + 0.1) / 1.5),
        sinceDrop,
        iris: leaving < 0 ? -1 : leaving * leaving * (reach + 60),
        fade: easeOut(ambient / 0.5),
        pointerX: pointer.x,
        pointerY: pointer.y,
        cursor,
      }, Math.min(dt, 0.1));

      if (stage && exitAt < 0) {
        stage.style.transform = `translate3d(${(pointer.x * 9).toFixed(2)}px, ${(pointer.y * 6).toFixed(2)}px, 0)`;
      }
      if (progress) progress.style.transform = `scaleX(${clamp01(time / CUE.exit).toFixed(4)})`;
      if (started && time >= CUE.exit) beginExit();
    };

    const loop = (now: number) => {
      tick(now);
      if (!closed) frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    // Keeps the intro finishing where the browser throttles animation frames in a visible page.
    const watchdog = window.setInterval(() => {
      if (!document.hidden && performance.now() - lastTick > 400) tick(performance.now());
    }, 250);

    const images = Array.from(dialog.querySelectorAll('img'), (image) => image.decode().catch(() => {}));
    const wait = window.setTimeout(start, MAX_WAIT);
    void Promise.allSettled([scene?.ready, audio.ready, ...images]).then(start);

    // ── Touch it: every tap strikes the wheel, dragging spins it ──
    const place = (event: PointerEvent) => {
      pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
      pointer.seen = true;
    };
    const onMove = (event: PointerEvent) => {
      const dx = event.clientX - pointer.px;
      const dy = event.clientY - pointer.py;
      const first = !pointer.seen;
      pointer.px = event.clientX;
      pointer.py = event.clientY;
      place(event);
      if (first) return;
      const rx = event.clientX - center.x;
      const ry = event.clientY - center.y;
      const distance = Math.hypot(rx, ry);
      if (distance < bigRadius * 1.7) {
        const push = (rx * dy - ry * dx) / Math.max(distance, bigRadius * 0.35) / bigRadius;
        spinSpeed = Math.max(-9, Math.min(9, spinSpeed + push * (event.buttons ? 5 : 1.6)));
      }
      pointer.trail += Math.hypot(dx, dy);
      if (pointer.trail > 170) {
        pointer.trail = 0;
        scene?.ring(event.clientX, event.clientY, event.buttons ? 0.5 : 0.22);
      }
    };
    const onDown = (event: PointerEvent) => {
      if ((event.target as Element).closest('button')) return;
      pointer.px = event.clientX;
      pointer.py = event.clientY;
      place(event);
      scene?.ring(event.clientX, event.clientY, 1.3);
      scene?.tap(event.clientX, event.clientY);
      spinSpeed += event.clientX < center.x ? -3.2 : 3.2;
      kick?.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(.965)', offset: 0.2 }, { transform: 'scale(1.02)', offset: 0.55 }, { transform: 'scale(1)' }],
        { duration: 380, easing: 'ease-out' }
      );
    };
    const onLeave = (event: PointerEvent) => {
      if (event.type === 'pointerup' && event.pointerType === 'mouse') return;
      pointer.seen = false;
    };
    dialog.addEventListener('pointermove', onMove, { passive: true });
    dialog.addEventListener('pointerdown', onDown, { passive: true });
    dialog.addEventListener('pointerleave', onLeave);
    dialog.addEventListener('pointerup', onLeave);

    // Any gesture at all lets the sound in; nobody has to look for a control.
    const unlock = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key === 'Escape') return;
      if (event.target instanceof Element && event.target.closest('button')) return;
      audio.unlock();
    };
    audio.unlock();
    const gestures = ['touchstart', 'pointerdown', 'mousedown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
    gestures.forEach((name) => window.addEventListener(name, unlock, { passive: true, capture: true }));

    // A background tab holds the intro until somebody is there to see it.
    const onVisibility = () => {
      if (document.hidden) {
        audio.pause();
        animations.forEach((animation) => animation.pause());
        cancelAnimationFrame(frame);
        return;
      }
      lastNow = performance.now();
      audio.resume();
      if (started) {
        audio.follow(() => time + (performance.now() - lastNow) / 1000);
        animations.forEach((animation) => animation.play());
      }
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(loop);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', layout);

    return () => {
      closed = true;
      canvas.removeEventListener('webglcontextlost', useStill);
      cancelAnimationFrame(frame);
      window.clearInterval(watchdog);
      window.clearTimeout(wait);
      gestures.forEach((name) => window.removeEventListener(name, unlock, { capture: true }));
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', layout);
      dialog.removeEventListener('pointermove', onMove);
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerleave', onLeave);
      dialog.removeEventListener('pointerup', onLeave);
      animations.forEach((animation) => animation.cancel());
      audio.dispose();
      scene?.dispose();
      dialog.close();
      if (exitAt < 0) finishIntro();
    };
  }, [active]);

  if (!active) return null;

  return (
    <dialog
      ref={dialogRef}
      className="loader"
      data-phase={phase}
      aria-labelledby="loader-title"
      onCancel={(event) => {
        event.preventDefault();
        exitRef.current();
      }}
    >
      <canvas ref={canvasRef} className="loader-scene" aria-hidden="true" />

      <div className="loader-corner" aria-hidden="true">
        Srusti TechHack <em>3.0</em>
      </div>

      <div className="loader-stage">
        <div className="loader-kick">
          <div className="loader-partners">
            <div className="loader-brands">
              <img className="loader-shield" src={srustiShield} width={843} height={882} alt="Srusti College Logo" fetchPriority="high" draggable={false} />
              <span className="loader-cross" aria-hidden="true"><X size={18} strokeWidth={2.4} /></span>
              <img className="loader-esspl" src={essplBrand} width={727} height={187} alt="ESSPL" fetchPriority="high" draggable={false} />
            </div>
            <p className="loader-presents">
              <span className="loader-rule" aria-hidden="true" />
              <span>Presents</span>
              <span className="loader-rule" aria-hidden="true" />
            </p>
          </div>

          <div className="loader-lockup">
            <div className="loader-lockup-pulse">
              <div className="loader-layers" aria-hidden="true">
                {LOGO_LAYERS.map(([name, src, left, top, width]) => (
                  <img
                    key={name}
                    className={`loader-layer loader-layer--${name}`}
                    src={src}
                    alt=""
                    fetchPriority="high" draggable={false}
                    style={{ left: `${left / 12}%`, top: `${top / 6.76}%`, width: `${width / 12}%` }}
                  />
                ))}
              </div>
              <img
                className="loader-logo"
                src={logoFull}
                width={1200}
                height={676}
                alt="Srusti TechHack 3.0 — IT Hackathon"
                fetchPriority="high" draggable={false}
              />
              <span
                className="loader-sheen"
                aria-hidden="true"
                style={{ WebkitMaskImage: `url(${logoFull})`, maskImage: `url(${logoFull})` }}
              >
                <span />
              </span>
            </div>
            <div className="loader-words">
              <h2 id="loader-title" className="sr-only">Srusti TechHack 3.0</h2>
              <p className="loader-theme" lang="or">
                <span className="loader-rule" aria-hidden="true" />
                <span>ବିରାସତ</span>
                <span className="loader-rule" aria-hidden="true" />
              </p>
              <p className="loader-tagline">Code the past. Protect the future.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="loader-controls">
        <span className="loader-track" aria-hidden="true"><span /></span>
        <button type="button" className="loader-btn" onClick={() => exitRef.current()} disabled={phase === 'leaving'}>
          Skip intro
        </button>
      </div>
    </dialog>
  );
}
