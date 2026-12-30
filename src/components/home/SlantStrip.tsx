import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { useReducedMotion } from '../../lib/motion';

/** Pixels per second when nobody is touching the strip. */
const DRIFT = 30;

/** Slanted photo panels that drift past in an endless loop. Drag, flick or use the arrow keys to move them. */
export function SlantStrip({ label, photos }: { label: string; photos: { src: string; alt: string }[] }) {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const reduced = useReducedMotion();
  const motion = useRef({ at: 0, speed: 0, hover: false, drag: null as null | { id: number; x: number; t: number } });
  const drift = reduced ? 0 : DRIFT;

  useEffect(() => {
    const list = track.current!;
    const m = motion.current;
    let frame = 0;
    let last = 0;
    let period = 0;
    const measure = () => {
      const second = list.children[photos.length] as HTMLElement;
      period = second.offsetLeft - (list.children[0] as HTMLElement).offsetLeft;
    };
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (!m.drag) {
        // A flick dies away into the resting drift.
        m.speed += ((m.hover ? 0 : drift) - m.speed) * Math.min(1, dt * 3);
        m.at += m.speed * dt;
      }
      if (period) list.style.transform = `translate3d(${(-(((m.at % period) + period) % period)).toFixed(2)}px, 0, 0)`;
      frame = requestAnimationFrame(tick);
    };
    const size = new ResizeObserver(measure);
    size.observe(list);
    const view = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    view.observe(root.current!);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      view.disconnect();
    };
  }, [drift, photos.length]);

  const onDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    motion.current.drag = { id: event.pointerId, x: event.clientX, t: event.timeStamp };
    motion.current.speed = 0;
  };
  const onMove = (event: PointerEvent) => {
    const m = motion.current;
    if (m.drag?.id !== event.pointerId) return;
    const by = m.drag.x - event.clientX;
    const seconds = Math.max(0.004, (event.timeStamp - m.drag.t) / 1000);
    m.at += by;
    m.speed = Math.max(-1600, Math.min(1600, m.speed * 0.6 + (by / seconds) * 0.4));
    m.drag = { id: event.pointerId, x: event.clientX, t: event.timeStamp };
  };
  const onUp = (event: PointerEvent) => {
    const m = motion.current;
    if (m.drag && event.timeStamp - m.drag.t > 90) m.speed = 0; // held still before letting go
    m.drag = null;
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    motion.current.speed = event.key === 'ArrowRight' ? 620 : -620;
  };

  return (
    <div className="slant" ref={root}>
      <div className="slant-view" role="group" aria-label={`${label}. Use the left and right arrow keys to move.`} tabIndex={0}
        onKeyDown={onKey} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onPointerEnter={(e) => { motion.current.hover = e.pointerType === 'mouse'; }}
        onPointerLeave={() => { motion.current.hover = false; }}>
        <ul className="slant-track" ref={track}>
          {[0, 1].flatMap((copy) => photos.map((photo) => (
            <li key={`${copy}-${photo.src}`} aria-hidden={copy === 1 || undefined}>
              <img src={photo.src} alt={copy ? '' : photo.alt} loading="lazy" decoding="async" draggable={false} />
            </li>
          )))}
        </ul>
      </div>
    </div>
  );
}
