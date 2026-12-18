import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../lib/motion';

interface EmbersProps {
  className?: string;
  density?: number;
  color?: string;
}

/**
 * Drifting diya-light particles.
 * Performance: the glow is pre-rendered once into a small sprite and stamped with drawImage
 * (no per-particle gradients), the canvas renders at 1× resolution and ~30 fps, and the loop
 * stops when the canvas is off-screen or the tab is hidden. Disabled for reduced motion.
 */
export function Embers({ className, density = 30, color = '255, 196, 120' }: EmbersProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || prefersReducedMotion()) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // One soft glow sprite, reused for every particle.
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 32;
    const sctx = sprite.getContext('2d');
    if (!sctx) return;
    const g = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, `rgba(${color}, 1)`);
    g.addColorStop(0.35, `rgba(${color}, 0.45)`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 32, 32);

    let width = 0;
    let height = 0;
    let frame = 0;
    let running = false;
    let lastDraw = 0;

    type P = { x: number; y: number; r: number; vy: number; vx: number; phase: number; life: number };
    let particles: P[] = [];

    const spawn = (anywhere: boolean): P => ({
      x: Math.random() * width,
      y: anywhere ? Math.random() * height : height + 10,
      r: 3 + Math.random() * 8,
      vy: 0.3 + Math.random() * 0.8,
      vx: (Math.random() - 0.5) * 0.4,
      phase: Math.random() * Math.PI * 2,
      life: 0.35 + Math.random() * 0.65,
    });

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(width));
      canvas.height = Math.max(1, Math.round(height));
      const count = Math.round(density * Math.min(1, width / 1200) + 6);
      particles = Array.from({ length: count }, () => spawn(true));
    };

    const draw = (t: number) => {
      frame = requestAnimationFrame(draw);
      if (t - lastDraw < 32) return; // ~30 fps is plenty for slow drifting lights
      lastDraw = t;
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.y -= p.vy;
        p.x += p.vx + Math.sin(t / 1400 + p.phase) * 0.3;
        if (p.y < -16) Object.assign(p, spawn(false));
        const flicker = 0.55 + 0.45 * Math.sin(t / 380 + p.phase * 3);
        ctx.globalAlpha = Math.max(0, p.life * flicker * Math.min(1, p.y / (height * 0.25)));
        ctx.drawImage(sprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
      ctx.globalAlpha = 1;
    };

    const start = () => {
      if (running || document.hidden) return;
      running = true;
      frame = requestAnimationFrame(draw);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(frame);
    };

    resize();
    const observer = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()));
    observer.observe(canvas);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    return () => {
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [density, color]);

  return <canvas ref={canvasRef} className={`embers${className ? ` ${className}` : ''}`} aria-hidden="true" />;
}
