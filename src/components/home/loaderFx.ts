// Atmospheric heritage backdrop for the intro: warm drifting golden dust motes,
// soft diya-amber light rays, and subtle pointer warmth synced to the beat envelope.

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  ph: number;
  warm: boolean;
}

export interface FxState {
  time: number;     // seconds on the master timeline
  beat: number;     // smoothed beat envelope 0..1
  energy: number;   // 0..1 overall intensity
  px: number;       // pointer -1..1
  py: number;
  pointer: boolean; // a fine pointer has moved
}

export interface LoaderFx {
  frame(dt: number, s: FxState): void;
  resize(): void;
}

export function createLoaderFx(canvas: HTMLCanvasElement, lite: boolean): LoaderFx {
  const ctx = canvas.getContext('2d', { alpha: true });
  const motes: Mote[] = [];
  const moteCount = lite ? 24 : 52;
  let w = 0;
  let h = 0;
  let cursorX = 0;
  let cursorY = 0;

  function spawnMote(randomY: boolean): Mote {
    return {
      x: Math.random() * Math.max(1, w),
      y: randomY ? Math.random() * Math.max(1, h) : h + 12,
      vx: (Math.random() - 0.5) * 8,
      vy: 10 + Math.random() * 22,
      r: 0.9 + Math.random() * 1.9,
      ph: Math.random() * Math.PI * 2,
      warm: Math.random() > 0.25,
    };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    motes.length = 0;
    for (let i = 0; i < moteCount; i++) motes.push(spawnMote(true));
  }

  function frame(dt: number, s: FxState) {
    if (!ctx || w === 0 || h === 0) return;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';

    const cx = w * 0.5 + s.px * -16;
    const cy = h * 0.5 + s.py * -10;
    const fade = Math.min(1, s.time / 1.2);

    // Subtle central warm diya-gold aura breathing with the music
    const auraR = Math.min(w, h) * (0.42 + s.energy * 0.14 + s.beat * 0.08);
    const aura = ctx.createRadialGradient(cx, cy, 0, cx, cy, auraR);
    aura.addColorStop(0, `rgba(236, 128, 56, ${((0.08 + s.beat * 0.16) * fade).toFixed(3)})`);
    aura.addColorStop(0.45, `rgba(233, 201, 143, ${((0.04 + s.energy * 0.07) * fade).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(236, 106, 44, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // Soft floating golden embers / temple dust motes
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.x += (m.vx + Math.sin(m.ph * 0.7) * 5) * dt;
      m.y -= m.vy * (0.85 + s.energy * 0.5) * dt;
      m.ph += dt * 1.6;
      if (m.y < -12 || m.x < -16 || m.x > w + 16) {
        motes[i] = spawnMote(false);
        continue;
      }

      const alpha = (0.16 + 0.22 * Math.sin(m.ph) + s.beat * 0.18) * fade;
      const mx = m.x + s.px * m.r * 5;
      const radius = m.r * (1 + s.beat * 0.22);
      ctx.fillStyle = m.warm
        ? `rgba(246, 214, 152, ${Math.max(0, alpha).toFixed(3)})`
        : `rgba(236, 120, 56, ${Math.max(0, alpha * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, m.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle pointer warmth
    if (s.pointer) {
      const tx = (s.px * 0.5 + 0.5) * w;
      const ty = (s.py * 0.5 + 0.5) * h;
      cursorX += (tx - cursorX) * Math.min(1, dt * 7);
      cursorY += (ty - cursorY) * Math.min(1, dt * 7);
      const r = Math.min(w, h) * 0.26;
      const g = ctx.createRadialGradient(cursorX, cursorY, 0, cursorX, cursorY, r);
      g.addColorStop(0, 'rgba(246, 214, 152, 0.09)');
      g.addColorStop(1, 'rgba(246, 214, 152, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cursorX - r, cursorY - r, r * 2, r * 2);
    }

    ctx.globalCompositeOperation = 'source-over';
  }

  resize();
  return { frame, resize };
}
