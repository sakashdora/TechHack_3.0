import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../lib/motion';

const GLYPHS = '01<>/{}[]#$%&*+=_ABCDEFGHJKLMNPQRSTUVWXYZ';

interface ScrambleTextProps {
  text: string;
  /** Total decode time in ms. */
  duration?: number;
  /** Extra wait after the text enters the viewport, in ms. */
  delay?: number;
  className?: string;
}

/**
 * Terminal-style "decode" reveal: characters resolve left to right out of random glyphs, once,
 * the first time the text scrolls into view. Screen readers always get the plain text, and the
 * final string is in the DOM from the first render (no layout shift, works without JavaScript).
 */
export function ScrambleText({ text, duration = 900, delay = 0, className }: ScrambleTextProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || prefersReducedMotion() || !('IntersectionObserver' in window)) return;

    let frame = 0;
    let timer = 0;
    const chars = [...text];

    const run = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        // Each character settles at its own time, so the text resolves as a left-to-right wave.
        const settled = Math.floor(t * chars.length * 1.15 - chars.length * 0.15);
        let out = '';
        for (let i = 0; i < chars.length; i++) {
          const c = chars[i];
          if (i <= settled || c === ' ' || c === '·') out += c;
          else if (i <= settled + 6) out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
          else out += '\u00a0';
        }
        node.textContent = out;
        if (t < 1) frame = requestAnimationFrame(tick);
        else node.textContent = text;
      };
      frame = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        timer = window.setTimeout(run, delay);
      },
      { rootMargin: '0px 0px -10% 0px' }
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      node.textContent = text;
    };
  }, [text, duration, delay]);

  return (
    <span className={`scramble${className ? ` ${className}` : ''}`}>
      <span className="sr-only">{text}</span>
      <span ref={ref} aria-hidden="true">{text}</span>
    </span>
  );
}
