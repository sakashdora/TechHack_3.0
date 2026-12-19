import Lenis from 'lenis';
import { useEffect } from 'react';
import { prefersReducedMotion } from './motion';

let instance: Lenis | null = null;

/** The active smooth-scroll instance (null on touch devices, reduced motion, or staff pages). */
export function getSmoothScroll(): Lenis | null {
  return instance;
}

/** Scrolls to a section id with the same easing as wheel scrolling; falls back to the browser when smoothing is off. */
export function scrollToSection(id: string, immediate = false): boolean {
  const target = document.getElementById(id);
  if (!target) return false;
  const navHeight = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 72;
  if (instance) instance.scrollTo(target, { offset: -navHeight + 1, duration: 1.5, immediate });
  else target.scrollIntoView({ behavior: immediate || prefersReducedMotion() ? 'instant' : 'smooth' });
  return true;
}

/**
 * Inertial, eased scrolling for the public pages. It is a progressive enhancement:
 * - off for reduced motion, and on touch screens where native momentum scrolling is already smooth;
 * - off on staff pages (admin tables, scanners) via `enabled`;
 * - paused automatically while the loader plays or a menu locks the page;
 * - elements with `data-lenis-prevent` (dropdown lists, panels) keep their own native scrolling.
 */
export function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    if (!enabled || coarse || prefersReducedMotion()) return;

    const lenis = new Lenis({
      lerp: 0.085,
      wheelMultiplier: 0.95,
      smoothWheel: true,
      anchors: false,
    });
    instance = lenis;
    document.documentElement.classList.add('lenis-on');

    let frame = 0;
    let locked = false;
    const tick = (time: number) => {
      const shouldLock =
        document.body.style.overflow === 'hidden' || document.documentElement.classList.contains('is-intro');
      if (shouldLock !== locked) {
        locked = shouldLock;
        if (locked) lenis.stop();
        else lenis.start();
      }
      lenis.raf(time);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    // Same-page anchors (#tracks) glide instead of jumping.
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      const id = link?.getAttribute('href')?.slice(1);
      if (!link || !id || !document.getElementById(id)) return;
      event.preventDefault();
      scrollToSection(id);
      window.history.replaceState({}, '', `#${id}`);
    };
    document.addEventListener('click', onClick);

    return () => {
      document.removeEventListener('click', onClick);
      cancelAnimationFrame(frame);
      document.documentElement.classList.remove('lenis-on');
      lenis.destroy();
      instance = null;
    };
  }, [enabled]);
}
