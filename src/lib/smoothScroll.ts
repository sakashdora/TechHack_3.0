import type Lenis from 'lenis';
import { useEffect } from 'react';
import { prefersReducedMotion } from './motion';

let instance: Lenis | null = null;

/** Lenis can miss a jump made by other code; starting a glide from its old position would overshoot. */
function syncPosition(lenis: Lenis) {
  if (Math.abs(lenis.animatedScroll - window.scrollY) > 2) lenis.scrollTo(window.scrollY, { immediate: true, force: true });
}

/** Glides to a page offset through Lenis when it is running; a native smooth scroll would fight it. */
export function scrollToOffset(top: number) {
  if (instance) {
    syncPosition(instance);
    instance.scrollTo(top, { duration: 1.2 });
  } else window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

/** The active smooth-scroll instance (null on touch devices, reduced motion, or staff pages). */
export function getSmoothScroll(): Lenis | null {
  return instance;
}

/** Lands at the top at once, also when a glide is still running (a plain window.scrollTo would be overridden by it). */
export function jumpToTop() {
  if (instance) instance.scrollTo(0, { immediate: true, force: true });
  window.scrollTo({ top: 0, behavior: 'instant' });
}

const NAV_HEIGHT = 72;

/** Scrolls to a section id with the same easing as wheel scrolling; falls back to the browser when smoothing is off. */
export function scrollToSection(id: string, immediate = false): boolean {
  const target = document.getElementById(id);
  if (!target) return false;
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  // Sections skipped by content-visibility take their real height on the way, so the target can move.
  const missed = () => Math.abs(target.getBoundingClientRect().top - (margin || NAV_HEIGHT)) > 8;
  if (instance) {
    const glide = instance;
    syncPosition(glide);
    // Lenis already leaves room for the target's scroll-margin; only targets without one need the menu's height.
    const offset = margin ? 1 : 1 - NAV_HEIGHT;
    glide.scrollTo(target, {
      offset, duration: 1.5, immediate,
      onComplete: () => { if (missed()) glide.scrollTo(target, { offset, duration: 0.4 }); },
    });
    return true;
  }
  const smooth = !immediate && !prefersReducedMotion();
  target.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant' });
  if (smooth && 'onscrollend' in window) {
    // Land again if needed, unless the visitor has started scrolling themselves.
    const taken = new AbortController();
    const { signal } = taken;
    for (const type of ['touchstart', 'wheel', 'keydown'] as const) {
      window.addEventListener(type, () => taken.abort(), { passive: true, signal });
    }
    window.addEventListener('scrollend', () => {
      taken.abort();
      if (missed()) target.scrollIntoView({ behavior: 'smooth' });
    }, { signal });
  }
  return true;
}

/** Same-page links (#tracks, and /#tracks on the home page) glide to their section, with or without Lenis. */
export function useSectionLinks() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.('a[href^="#"], a[href^="/#"]');
      const [path, id] = link?.getAttribute('href')?.split('#') ?? [];
      if (!id || (path && path !== window.location.pathname) || !scrollToSection(id)) return;
      event.preventDefault();
      window.history.replaceState({}, '', `#${id}`);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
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

    let disposed = false;
    let stop: (() => void) | undefined;
    void import('lenis').then(({ default: LenisScroll }) => {
      if (disposed) return;
      const lenis = new LenisScroll({
        lerp: 0.1,
        wheelMultiplier: 1,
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

      stop = () => {
        cancelAnimationFrame(frame);
        document.documentElement.classList.remove('lenis-on');
        lenis.destroy();
        instance = null;
      };
    }).catch(() => {
      // Native scrolling remains available if the enhancement cannot load.
    });
    return () => { disposed = true; stop?.(); };
  }, [enabled]);
}
