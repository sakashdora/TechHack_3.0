import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { useReducedMotion } from '../../lib/motion';

export interface CoverSlide { src: string; title: string; text?: string; alt?: string }

interface CoverCarouselProps {
  label: string;
  slides: CoverSlide[];
  className?: string;
}

const HOLD_MS = 5200;

/**
 * A ring of photo cards seen in perspective: the front card faces you, the rest turn away on both sides.
 * One spring drives everything, so dragging, buttons, arrow keys and autoplay can interrupt each other cleanly.
 */
export function CoverCarousel({ label, slides, className = '' }: CoverCarouselProps) {
  const count = slides.length;
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLUListElement>(null);
  const motion = useRef({ at: 0, to: 0, speed: 0, frame: 0, last: 0 });
  const drag = useRef<{ id: number; x: number; from: number; moved: boolean; lastX: number; lastT: number; flick: number } | null>(null);
  const swallowClick = useRef(false);
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const [inView, setInView] = useState(false);
  const playing = !reduced && !busy && inView && count > 1;

  const paint = useCallback(() => {
    const { at } = motion.current;
    Array.from(stage.current?.children ?? []).forEach((node, i) => {
      let away = (((i - at) % count) + count) % count;
      if (away > count / 2) away -= count;
      const size = Math.abs(away);
      const near = Math.min(1, size);
      const side = Math.sign(away);
      const card = node as HTMLElement;
      card.style.transform =
        `translate3d(${(side * (near * 64 + Math.max(0, size - 1) * 44)).toFixed(2)}%, 0, ${(-near * 150 - Math.max(0, size - 1) * 110).toFixed(1)}px) rotateY(${(-side * near * 34).toFixed(2)}deg)`;
      card.style.zIndex = String(100 - Math.round(size * 10));
      // Cards fade out before they cross behind the ring, so the wrap-around is never seen.
      card.style.opacity = Math.max(0, Math.min(1, Math.min(count / 2, 2.6) - size + (count < 4 ? 0.6 : 0))).toFixed(3);
      card.style.setProperty('--shade', (near * 0.5 + Math.max(0, size - 1) * 0.15).toFixed(3));
    });
  }, [count]);

  const run = useCallback(() => {
    const m = motion.current;
    cancelAnimationFrame(m.frame);
    m.last = 0;
    const step = (now: number) => {
      const dt = m.last ? Math.min(0.032, (now - m.last) / 1000) : 0.016;
      m.last = now;
      m.speed += ((m.to - m.at) * 90 - m.speed * 17) * dt;
      m.at += m.speed * dt;
      if (Math.abs(m.to - m.at) < 0.001 && Math.abs(m.speed) < 0.01) {
        m.at = m.to;
        m.speed = 0;
        paint();
        return;
      }
      paint();
      m.frame = requestAnimationFrame(step);
    };
    m.frame = requestAnimationFrame(step);
  }, [paint]);

  /** `to` counts on past the last slide, so the ring always turns the short way. */
  const settle = useCallback((to: number) => {
    const m = motion.current;
    m.to = to;
    setActive(((to % count) + count) % count);
    if (reduced) { m.at = to; paint(); } else run();
  }, [count, paint, reduced, run]);
  const step = useCallback((by: number) => settle(motion.current.to + by), [settle]);
  const goTo = (index: number) => {
    const current = ((motion.current.to % count) + count) % count;
    let by = index - current;
    if (Math.abs(by) > count / 2) by -= Math.sign(by) * count;
    step(by);
  };

  useLayoutEffect(() => {
    paint();
    const m = motion.current;
    return () => cancelAnimationFrame(m.frame);
  }, [paint]);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => step(1), HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [playing, active, step]);

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || count < 2) return;
    swallowClick.current = false;
    drag.current = { id: event.pointerId, x: event.clientX, from: motion.current.at, moved: false, lastX: event.clientX, lastT: event.timeStamp, flick: 0 };
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = event.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < 7) return;
      d.moved = true;
      setBusy(true);
      event.currentTarget.setPointerCapture(event.pointerId);
      cancelAnimationFrame(motion.current.frame);
    }
    const card = (stage.current?.firstElementChild as HTMLElement | null)?.offsetWidth || 300;
    const elapsed = event.timeStamp - d.lastT;
    if (elapsed > 0) d.flick = (event.clientX - d.lastX) / elapsed;
    d.lastX = event.clientX;
    d.lastT = event.timeStamp;
    motion.current.at = d.from - dx / (card * 0.75);
    paint();
  };
  const onPointerEnd = (event: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    swallowClick.current = true;
    if (event.pointerType !== 'mouse') setBusy(false);
    // A quick flick carries on to the next card even when the drag was short.
    const flick = Math.abs(d.flick) > 0.35 ? -Math.sign(d.flick) * 0.45 : 0;
    settle(Math.round(motion.current.at + flick));
  };

  const front = slides[active];
  return (
    <div
      ref={root}
      className={`cover ${className}`}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      style={{ '--hold': `${HOLD_MS}ms` } as CSSProperties}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setBusy(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && !drag.current && setBusy(false)}
      onFocus={(e) => e.target.matches(':focus-visible') && setBusy(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setBusy(false)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        step(e.key === 'ArrowRight' ? 1 : -1);
      }}
    >
      <ul className="cover-stage" ref={stage}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
        {slides.map((slide, i) => {
          const current = i === active;
          return (
            <li key={slide.src} className="cover-card" aria-hidden={!current} data-front={current}
              onClick={() => {
                if (swallowClick.current) { swallowClick.current = false; return; }
                if (!current) goTo(i);
              }}>
              <img src={slide.src} alt={slide.alt ?? slide.title} loading="lazy" decoding="async" draggable={false} />
            </li>
          );
        })}
      </ul>
      <div className="cover-foot">
        <div className="cover-caption" aria-live={playing ? 'off' : 'polite'}>
          <div key={active}>
            <strong>{front.title}</strong>
            {front.text && <p>{front.text}</p>}
          </div>
        </div>
        {count > 1 && (
          <div className="cover-controls">
            <button type="button" onClick={() => step(-1)} aria-label="Previous slide"><ChevronLeft size={20} aria-hidden="true" /></button>
            <div className="cover-dots">
              {slides.map((slide, i) => (
                <button key={slide.src} type="button" onClick={() => goTo(i)} aria-label={`Show ${slide.title}`} aria-current={i === active}>
                  <span data-playing={playing && i === active} />
                </button>
              ))}
            </div>
            <button type="button" onClick={() => step(1)} aria-label="Next slide"><ChevronRight size={20} aria-hidden="true" /></button>
          </div>
        )}
      </div>
    </div>
  );
}
