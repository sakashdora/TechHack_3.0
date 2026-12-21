import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * Lightweight, dependency-free motion helpers.
 * Every effect is written to CSS custom properties / data attributes so scrolling never re-renders React.
 */

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return;
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/**
 * Marks every `[data-reveal]` element inside `root` with `data-shown="true"` once it enters the viewport.
 * CSS owns the actual transition, so content stays visible if JavaScript or IntersectionObserver is unavailable.
 */
export function useRevealOnScroll(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const host = root.current;
    if (!host) return;
    // Runs after every render so late-arriving content (e.g. tracks loaded from the API) is picked up.
    const nodes = Array.from(host.querySelectorAll<HTMLElement>('[data-reveal]:not([data-shown])'));
    if (nodes.length === 0) return;
    if (!('IntersectionObserver' in window) || prefersReducedMotion()) {
      nodes.forEach((node) => (node.dataset.shown = 'true'));
      return;
    }
    host.dataset.motion = 'on';
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).dataset.shown = 'true';
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.08 }
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  });
}

/**
 * Writes the scroll progress (0 → 1) of each `[data-scroll]` element inside `root` to its `--p` custom property.
 * - data-scroll="through": 0 when the element's top hits the viewport bottom, 1 when its bottom leaves the top.
 * - data-scroll="exit": 0 when the element's top hits the viewport top, 1 when its bottom leaves the top.
 * - data-scroll="pin": 0 when the element's top reaches the viewport top, 1 when its bottom reaches the viewport bottom
 *   (use on tall wrappers around a `position: sticky` child).
 */
export function useScrollProgress(root: RefObject<HTMLElement | null>, refreshKey: unknown = 0) {
  useEffect(() => {
    const host = root.current;
    if (!host) return;
    const nodes = Array.from(host.querySelectorAll<HTMLElement>('[data-scroll]'));
    if (nodes.length === 0) return;
    if (prefersReducedMotion()) {
      // Static end-state per element (data-scroll-static), otherwise "fully read" for pins and "centred" otherwise.
      nodes.forEach((node) =>
        node.style.setProperty('--p', node.dataset.scrollStatic ?? (node.dataset.scroll === 'pin' ? '1' : '0.5'))
      );
      return;
    }

    let frame = 0;
    const visible = new Set<HTMLElement>(nodes);
    // Elements that just scrolled out get one last update so they settle at 0 or 1, not mid-way.
    const leaving = new Set<HTMLElement>();
    const observer =
      'IntersectionObserver' in window
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (entry.isIntersecting) visible.add(entry.target as HTMLElement);
                else {
                  visible.delete(entry.target as HTMLElement);
                  leaving.add(entry.target as HTMLElement);
                }
              }
              // A jump (scroll restoration, deep link) can land before this callback runs:
              // recompute so newly visible elements never keep a stale progress value.
              onScroll();
            },
            { rootMargin: '25% 0px 25% 0px' }
          )
        : null;
    nodes.forEach((node) => observer?.observe(node));

    const update = () => {
      frame = 0;
      const vh = window.innerHeight || 1;
      // Read every rect first, then write — interleaving would force a layout per element.
      const updates: [HTMLElement, string][] = [];
      const targets = [...visible, ...leaving];
      leaving.clear();
      targets.forEach((node) => {
        const rect = node.getBoundingClientRect();
        let progress: number;
        if (node.dataset.scroll === 'pin') {
          const distance = rect.height - vh;
          progress = distance <= 0 ? (rect.top <= 0 ? 1 : 0) : -rect.top / distance;
        } else if (node.dataset.scroll === 'exit') {
          progress = -rect.top / Math.max(1, rect.height);
        } else {
          progress = (vh - rect.top) / (vh + rect.height);
        }
        const value = Math.min(1, Math.max(0, progress)).toFixed(3);
        if (node.dataset.p !== value) updates.push([node, value]);
      });
      for (const [node, value] of updates) {
        node.dataset.p = value;
        node.style.setProperty('--p', value);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
    // refreshKey re-scans the DOM when the set of scroll-linked elements changes (e.g. tracks arrive from the API).
  }, [root, refreshKey]);
}

/** Returns true once the element has entered the viewport. */
export function useInView<T extends Element>(options: IntersectionObserverInit = { threshold: 0.35 }) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || inView) return;
    if (!('IntersectionObserver' in window)) {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setInView(true);
        observer.disconnect();
      }
    }, options);
    observer.observe(node);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView]);
  return [ref, inView] as const;
}

/** Eased count-up that starts when `start` flips to true. */
export function useCountUp(target: number, start: boolean, duration = 1600) {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0));
  useEffect(() => {
    if (!start) return;
    if (prefersReducedMotion()) {
      setValue(target);
      return;
    }
    let frame = 0;
    const began = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - began) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      setValue(Math.round(target * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, start, duration]);
  return value;
}
