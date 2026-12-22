// Procedural "tech event" backdrop for the intro: a perspective grid floor, radial light
// trails and a few slow dust motes. Everything reacts to a single smoothed beat envelope
// and an `energy` value that rises through the build-up and settles after the logo reveal.
// No rings, no bursts, no strobing.

interface Trail { a: number; r: number; v: number; len: number; warm: boolean }
interface Mote { x: number; y: number; vy: number; s: number; ph: number }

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
  const trails: Trail[] = [];
  const motes: Mote[] = [];
  const maxTrails = lite ? 26 : 56;
  const moteCount = lite ? 18 : 40;
  let w = 0;
  let h = 0;
  let scroll = 0;
  let cursorX = 0;
  let cursorY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    motes.length = 0;
    for (let i = 0; i < moteCount; i++) {
      motes.push({ x: Math.random() * w, y: Math.random() * h, vy: 6 + Math.random() * 14, s: 0.6 + Math.random() * 1.1, ph: Math.random() * 6.28 });
    }
  }

  function spawnTrail(energy: number) {
    if (trails.length >= maxTrails) return;
    const base = Math.min(w, h);
    trails.push({
      a: Math.random() * Math.PI * 2,
      r: base * (0.2 + Math.random() * 0.12),
      v: base * (0.25 + Math.random() * 0.35) * (0.6 + energy),
      len: base * (0.05 + Math.random() * 0.12),
      warm: Math.random() > 0.22,
    });
  }

  function frame(dt: number, s: FxState) {
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';

    const cx = w / 2;
    const hy = h * 0.6;
    const fade = Math.min(1, s.time / 1.4);
    const glow = 0.1 + s.energy * 0.12 + s.beat * 0.16;

    // ── Perspective grid floor ──
    scroll = (scroll + dt * (0.18 + s.energy * 0.5)) % 1;
    const rows = lite ? 9 : 13;
    ctx.lineWidth = 1;
    for (let i = 0; i < rows; i++) {
      const z = (i + scroll) / rows;
      const y = hy + (h - hy) * Math.pow(z, 2.1);
      ctx.strokeStyle = `rgba(255, 190, 120, ${(z * glow * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    const cols = lite ? 12 : 20;
    const gap = (w * 1.6) / cols;
    ctx.strokeStyle = `rgba(255, 190, 120, ${(glow * 0.75 * fade).toFixed(3)})`;
    ctx.beginPath();
    for (let i = -cols / 2; i <= cols / 2; i++) {
      ctx.moveTo(cx + i * gap * 0.04, hy);
      ctx.lineTo(cx + i * gap, h);
    }
    ctx.stroke();

    // Horizon glow line
    const hg = ctx.createLinearGradient(0, 0, w, 0);
    hg.addColorStop(0, 'rgba(255,170,90,0)');
    hg.addColorStop(0.5, `rgba(255,200,140,${((0.18 + s.beat * 0.3) * fade).toFixed(3)})`);
    hg.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, hy - 0.5, w, 1.5);

    // ── Radial light trails (depth) ──
    let n = (0.35 + s.energy * 2.2) * dt * 22;
    while (n > 0) {
      if (Math.random() < n) spawnTrail(s.energy);
      n -= 1;
    }
    const tcx = cx + s.px * -14;
    const tcy = h * 0.5 + s.py * -10;
    const reach = Math.hypot(w, h) * 0.55;
    ctx.lineCap = 'round';
    for (let i = trails.length - 1; i >= 0; i--) {
      const t = trails[i];
      t.r += t.v * dt;
      t.v *= 1 + dt * 0.9;
      if (t.r > reach) { trails.splice(i, 1); continue; }
      const k = t.r / reach;
      const a = Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.5) * (1 - k * 0.55) * (0.22 + s.energy * 0.4);
      const x1 = tcx + Math.cos(t.a) * t.r;
      const y1 = tcy + Math.sin(t.a) * t.r;
      const x0 = tcx + Math.cos(t.a) * (t.r - t.len * (0.4 + k));
      const y0 = tcy + Math.sin(t.a) * (t.r - t.len * (0.4 + k));
      ctx.strokeStyle = t.warm ? `rgba(255, 180, 100, ${a.toFixed(3)})` : `rgba(110, 200, 255, ${(a * 0.8).toFixed(3)})`;
      ctx.lineWidth = 0.8 + k * 1.6;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // ── Slow dust ──
    for (const m of motes) {
      m.y -= m.vy * dt;
      m.ph += dt * 1.4;
      if (m.y < -4) { m.y = h + 4; m.x = Math.random() * w; }
      const a = (0.12 + 0.12 * Math.sin(m.ph)) * fade;
      ctx.fillStyle = `rgba(255, 224, 180, ${a.toFixed(3)})`;
      ctx.fillRect(m.x + s.px * m.s * 6, m.y, m.s, m.s);
    }

    // ── Cursor light (interactive) ──
    if (s.pointer) {
      const tx = (s.px * 0.5 + 0.5) * w;
      const ty = (s.py * 0.5 + 0.5) * h;
      cursorX += (tx - cursorX) * Math.min(1, dt * 8);
      cursorY += (ty - cursorY) * Math.min(1, dt * 8);
      const r = Math.min(w, h) * 0.28;
      const g = ctx.createRadialGradient(cursorX, cursorY, 0, cursorX, cursorY, r);
      g.addColorStop(0, 'rgba(255, 190, 120, 0.13)');
      g.addColorStop(1, 'rgba(255, 190, 120, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cursorX - r, cursorY - r, r * 2, r * 2);
    }

    ctx.globalCompositeOperation = 'source-over';
  }

  resize();
  return { frame, resize };
}
