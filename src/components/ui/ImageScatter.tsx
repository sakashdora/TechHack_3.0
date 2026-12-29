import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes } from 'react';
import { prefersReducedMotion } from '../../lib/motion';

export interface ScatterItem {
  src: string;
  alt: string;
}

export interface ScatterSet {
  heading?: string;
  images: Array<string | ScatterItem>;
}

export interface ImageScatterProps extends HTMLAttributes<HTMLDivElement> {
  data: ScatterSet[];
  cardWidth?: number;
  cardHeight?: number;
}

interface CardSlot {
  x: number;
  y: number;
  dx: number;
  dy: number;
  rotate: number;
  exitRotate: number;
  parallaxX: number;
  parallaxY: number;
}

interface ExitingLayer {
  uid: number;
  index: number;
  items: ScatterItem[];
}

const DESKTOP_QUADRANTS = [
  { rx: 0.125, ry: 0.24, rot: -10, exitRot: -42, px: -0.9, py: 0.9 },
  { rx: 0.875, ry: 0.22, rot: 9, exitRot: 40, px: 1.0, py: -0.8 },
  { rx: 0.12, ry: 0.77, rot: 8, exitRot: -36, px: 0.85, py: 1.1 },
  { rx: 0.88, ry: 0.78, rot: -9, exitRot: 44, px: -1.0, py: -0.95 },
] as const;

const MOBILE_QUADRANTS = [
  { rx: 0.18, ry: 0.155, rot: -8, exitRot: -32, px: -0.5, py: 0.6 },
  { rx: 0.82, ry: 0.165, rot: 7, exitRot: 32, px: 0.5, py: -0.55 },
  { rx: 0.175, ry: 0.855, rot: 7, exitRot: -28, px: 0.45, py: 0.65 },
  { rx: 0.825, ry: 0.845, rot: -7, exitRot: 30, px: -0.5, py: -0.6 },
] as const;

function computeSlots(
  width: number,
  height: number,
  count: number,
  cardW: number,
  cardH: number,
  setSeed: number
): CardSlot[] {
  const isMobile = width < 768;
  const presets = isMobile ? MOBILE_QUADRANTS : DESKTOP_QUADRANTS;
  const padX = isMobile ? 10 : 26;
  const padY = isMobile ? 14 : 22;

  return Array.from({ length: count }, (_, idx) => {
    const q = presets[idx % presets.length];
    const phase = (idx + setSeed) % 3;
    const jitterX = (phase - 1) * (isMobile ? 6 : 18);
    const jitterY = (((idx + setSeed + 1) % 3) - 1) * (isMobile ? 5 : 16);

    const cx = Math.max(cardW / 2 + padX, Math.min(width - cardW / 2 - padX, width * q.rx + jitterX));
    const cy = Math.max(cardH / 2 + padY, Math.min(height - cardH / 2 - padY, height * q.ry + jitterY));
    const x = cx - cardW / 2;
    const y = cy - cardH / 2;

    const distLeft = cx;
    const distRight = width - cx;
    const distTop = cy;
    const distBottom = height - cy;
    const minDist = Math.min(distLeft, distRight, distTop, distBottom);

    let edgeX = x;
    let edgeY = y;
    if (minDist === distLeft) edgeX = -cardW - 110;
    else if (minDist === distRight) edgeX = width + 110;
    else if (minDist === distTop) edgeY = -cardH - 110;
    else edgeY = height + 110;

    return {
      x,
      y,
      dx: edgeX - x,
      dy: edgeY - y,
      rotate: q.rot + ((idx + setSeed) % 2 === 0 ? -1.5 : 1.5),
      exitRotate: q.exitRot,
      parallaxX: q.px,
      parallaxY: q.py,
    };
  });
}

function normalizeImage(item: string | ScatterItem): ScatterItem {
  return typeof item === 'string' ? { src: item, alt: '' } : item;
}

/**
 * Scroll-driven scatter gallery: cards fly in from the nearest viewport edges across
 * chapters as the user scrolls through the parent section, with smoothed parallax,
 * subtle pointer tilt/depth, and non-blocking card focus on hover or tap.
 */
export function ImageScatter({
  data,
  cardWidth = 220,
  cardHeight = 270,
  className = '',
  ...props
}: ImageScatterProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const exitUidRef = useRef(0);
  const [sectionIndex, setSectionIndex] = useState(0);
  const [exitingLayers, setExitingLayers] = useState<ExitingLayer[]>([]);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<{ w: number; h: number; cw: number; ch: number }>({
    w: 1200,
    h: 800,
    cw: cardWidth,
    ch: cardHeight,
  });

  // Eagerly preload scatter thumbnails so chapter transitions never flicker
  useEffect(() => {
    const preloaded: HTMLImageElement[] = [];
    for (const set of data) {
      for (const raw of set.images) {
        const { src } = normalizeImage(raw);
        if (!src) continue;
        const img = new window.Image();
        img.decoding = 'async';
        img.src = src;
        preloaded.push(img);
      }
    }
    return () => {
      preloaded.length = 0;
    };
  }, [data]);

  // Measure viewport & responsive card dimensions
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      const isMobile = w < 768;
      const isTablet = w >= 768 && w < 1024;
      const cw = isMobile
        ? Math.round(Math.max(88, Math.min(126, w * 0.245)))
        : isTablet
          ? Math.round(Math.min(cardWidth, w * 0.175))
          : Math.min(cardWidth, Math.round(w * 0.175));
      const ch = Math.round(cw * (cardHeight / cardWidth));
      setMetrics({ w, h, cw, ch });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    window.addEventListener('resize', updateSize, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [cardWidth, cardHeight]);

  // Smoothed scroll scrubbing + pointer depth parallax locked to the parent section
  useEffect(() => {
    const el = containerRef.current;
    const pinHost = el?.closest<HTMLElement>('[data-scroll]') ?? el?.parentElement;
    if (!el || !pinHost) return;

    const reduced = prefersReducedMotion();
    let rafId = 0;
    let currentIdx = 0;
    let targetP = 0;
    let smoothP = 0;
    let targetMx = 0;
    let smoothMx = 0;
    let targetMy = 0;
    let smoothMy = 0;

    const syncScrollTarget = () => {
      const rect = pinHost.getBoundingClientRect();
      const vh = window.innerHeight;
      // A pinned (taller than the screen) host scrubs while it is stuck; otherwise scrub as it passes through.
      const pinned = pinHost.dataset.scroll === 'pin' && rect.height > vh;
      const progress = pinned ? -rect.top / (rect.height - vh) : (vh - rect.top) / (vh + rect.height);
      targetP = Math.max(0, Math.min(1, progress));

      if (data.length > 1 && !reduced) {
        const nextIdx = Math.min(data.length - 1, Math.floor(targetP * data.length * 0.999));
        if (nextIdx !== currentIdx) {
          const prevIdx = currentIdx;
          currentIdx = nextIdx;
          const prevItems = (data[prevIdx]?.images ?? []).map(normalizeImage);
          const uid = ++exitUidRef.current;
          setFocusedKey(null);
          setExitingLayers((prev) => [...prev.slice(-2), { uid, index: prevIdx, items: prevItems }]);
          window.setTimeout(() => {
            setExitingLayers((prev) => prev.filter((layer) => layer.uid !== uid));
          }, 760);
          setSectionIndex(nextIdx);
        }
      }
    };

    const tick = () => {
      rafId = 0;
      if (reduced) {
        el.style.setProperty('--scatter-p', targetP.toFixed(4));
        return;
      }

      smoothP += (targetP - smoothP) * 0.16;
      smoothMx += (targetMx - smoothMx) * 0.12;
      smoothMy += (targetMy - smoothMy) * 0.12;

      el.style.setProperty('--scatter-p', smoothP.toFixed(4));
      el.style.setProperty('--mx', smoothMx.toFixed(4));
      el.style.setProperty('--my', smoothMy.toFixed(4));

      const stillMoving =
        Math.abs(targetP - smoothP) > 0.0005 ||
        Math.abs(targetMx - smoothMx) > 0.0008 ||
        Math.abs(targetMy - smoothMy) > 0.0008;

      if (stillMoving) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const ensureRunning = () => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      syncScrollTarget();
      ensureRunning();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || reduced) return;
      const rect = pinHost.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetMx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      targetMy = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      ensureRunning();
    };

    const onPointerLeave = () => {
      targetMx = 0;
      targetMy = 0;
      ensureRunning();
    };

    syncScrollTarget();
    smoothP = targetP;
    el.style.setProperty('--scatter-p', smoothP.toFixed(4));

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    pinHost.addEventListener('pointermove', onPointerMove, { passive: true });
    pinHost.addEventListener('pointerleave', onPointerLeave, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      pinHost.removeEventListener('pointermove', onPointerMove);
      pinHost.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [data]);

  const activeItems = (data[sectionIndex]?.images ?? []).map(normalizeImage);
  const activeSlots = computeSlots(metrics.w, metrics.h, activeItems.length, metrics.cw, metrics.ch, sectionIndex);

  return (
    <div
      ref={containerRef}
      className={`image-scatter ${className}`.trim()}
      aria-hidden="true"
      {...props}
    >
      {exitingLayers.map((layer) => {
        const exitSlots = computeSlots(metrics.w, metrics.h, layer.items.length, metrics.cw, metrics.ch, layer.index);
        return layer.items.map((item, idx) => {
          const s = exitSlots[idx];
          if (!s) return null;
          return (
            <div
              key={`exit-${layer.uid}-${idx}`}
              className="scatter-card"
              style={
                {
                  width: `${metrics.cw}px`,
                  height: `${metrics.ch}px`,
                  '--sx': `${s.x}px`,
                  '--sy': `${s.y}px`,
                  '--px': s.parallaxX,
                  '--py': s.parallaxY,
                } as CSSProperties
              }
            >
              <div
                className="scatter-card-motion scatter-card--out"
                style={
                  {
                    '--dx': `${s.dx}px`,
                    '--dy': `${s.dy}px`,
                    '--sr': `${s.rotate}deg`,
                    '--er': `${s.exitRotate}deg`,
                    '--sd': `${idx * 40}ms`,
                  } as CSSProperties
                }
              >
                <figure className="scatter-card-frame">
                  <img src={item.src} alt="" loading="eager" decoding="async" />
                </figure>
              </div>
            </div>
          );
        });
      })}

      {activeItems.map((item, idx) => {
        const s = activeSlots[idx];
        if (!s) return null;
        const cardKey = `${sectionIndex}-${idx}`;
        const isFocused = focusedKey === cardKey;
        return (
          <div
            key={`in-${cardKey}`}
            className="scatter-card"
            style={
              {
                width: `${metrics.cw}px`,
                height: `${metrics.ch}px`,
                '--sx': `${s.x}px`,
                '--sy': `${s.y}px`,
                '--px': s.parallaxX,
                '--py': s.parallaxY,
              } as CSSProperties
            }
          >
            <div
              className="scatter-card-motion scatter-card--in"
              style={
                {
                  '--dx': `${s.dx}px`,
                  '--dy': `${s.dy}px`,
                  '--sr': `${s.rotate}deg`,
                  '--er': `${s.exitRotate}deg`,
                  '--sd': `${idx * 65}ms`,
                } as CSSProperties
              }
            >
              <figure
                className={`scatter-card-frame${isFocused ? ' is-focused' : ''}`}
                onClick={() => setFocusedKey((prev) => (prev === cardKey ? null : cardKey))}
              >
                <img src={item.src} alt={item.alt} loading="eager" decoding="async" />
                {item.alt && <figcaption className="scatter-card-caption">{item.alt}</figcaption>}
              </figure>
            </div>
          </div>
        );
      })}
    </div>
  );
}
