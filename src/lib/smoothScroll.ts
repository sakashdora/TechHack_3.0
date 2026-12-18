import { useEffect } from 'react';
import { prefersReducedMotion } from './motion';

function canScrollInside(start: EventTarget | null, deltaY: number): boolean {
  let node = start instanceof Element ? start : null;
  while (node && node !== document.body && node !== document.documentElement) {
    const style = getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) {
      const atTop = node.scrollTop <= 0;
      const atBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 1;
      if ((deltaY < 0 && !atTop) || (deltaY > 0 && !atBottom)) return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Inertial mouse-wheel scrolling (a tiny Lenis-style lerp) for desktop pointers.
 * Native scrolling is kept for touch, keyboard, scrollbar drags, nested scroll areas, pinch-zoom
 * and anyone who prefers reduced motion. Sticky / scroll-linked effects keep working because the
 * page still scrolls natively — only the wheel input is eased.
 */
export function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled || prefersReducedMotion()) return;
    if (!window.matchMedia?.('(pointer: fine)').matches) return;

    let target = window.scrollY;
    let current = window.scrollY;
    let frame = 0;
    let animating = false;

    const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

    const step = () => {
      // A short glide: smooth, but responsive enough not to feel like input lag.
      current += (target - current) * 0.2;
      if (Math.abs(target - current) < 0.5) current = target;
      window.scrollTo({ top: current, behavior: 'instant' as ScrollBehavior });
      if (current !== target) {
        frame = requestAnimationFrame(step);
      } else {
        animating = false;
      }
    };

    const onWheel = (event: WheelEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      if (document.documentElement.classList.contains('is-intro') || document.body.style.overflow === 'hidden') return;
      if (canScrollInside(event.target, event.deltaY)) return;

      event.preventDefault();
      const unit = event.deltaMode === 1 ? 36 : event.deltaMode === 2 ? window.innerHeight : 1;
      if (!animating) {
        target = window.scrollY;
        current = window.scrollY;
      }
      target = Math.max(0, Math.min(maxScroll(), target + event.deltaY * unit));
      if (!animating) {
        animating = true;
        frame = requestAnimationFrame(step);
      }
    };

    // Any scroll we did not cause (keyboard, anchor link, scrollbar) resets the easing state.
    const onScroll = () => {
      if (!animating) {
        target = window.scrollY;
        current = window.scrollY;
      }
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      animating = false;
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', stop);
    window.addEventListener('pointerdown', stop);
    return () => {
      stop();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', stop);
      window.removeEventListener('pointerdown', stop);
    };
  }, [enabled]);
}
