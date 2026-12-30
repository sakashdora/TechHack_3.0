import boitaUrl from '../../assets/boita-640.webp';

/** Boita Bandana by moonlight, painted live: full moon, temple skyline, sailing boitas and floating lamps. */
type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Small seeded generator, so the moon and the trees are identical on every visit. */
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function layer(w: number, h: number, dpr: number) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d')!;
  g.scale(dpr, dpr);
  return [c, g] as const;
}

function glow(g: Ctx, x: number, y: number, r: number, rgb: string, alpha: number) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, `rgba(${rgb},${alpha})`);
  grad.addColorStop(0.35, `rgba(${rgb},${alpha * 0.35})`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Full moon with soft grey seas and a darkened rim. */
function moon(g: Ctx, x: number, y: number, r: number) {
  const rnd = seeded(7);
  glow(g, x, y, Math.min(r * 4.5, y), '190,196,255', 0.42); // never reaches past the top edge
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.clip();
  const base = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  base.addColorStop(0, '#fff8e4');
  base.addColorStop(0.75, '#f6e2b4');
  base.addColorStop(1, '#dcb678');
  g.fillStyle = base;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  const seas = [[-0.3, -0.35, 0.34], [0.12, -0.18, 0.27], [0.34, 0.12, 0.22], [-0.42, 0.16, 0.2], [-0.05, 0.42, 0.16]];
  for (const [sx, sy, sr] of seas) {
    for (let i = 0; i < 14; i++) {
      glow(g, x + (sx + (rnd() - 0.5) * sr) * r, y + (sy + (rnd() - 0.5) * sr) * r, r * sr * (0.45 + rnd() * 0.5), '150,105,60', 0.14);
    }
  }
  for (let i = 0; i < 70; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(130,90,50,.16)' : 'rgba(255,252,236,.3)';
    g.beginPath();
    g.arc(x + (rnd() - 0.5) * 2 * r, y + (rnd() - 0.5) * 2 * r, r * (0.008 + rnd() * 0.03), 0, TAU);
    g.fill();
  }
  g.restore();
}

/** Kalinga-style temple: curvilinear spire, ribbed crown stone, finial and flag, with its porch. */
function temple(g: Ctx, x: number, base: number, h: number) {
  const w = h * 0.36;
  g.beginPath();
  g.moveTo(x - w / 2, base);
  g.lineTo(x - w / 2, base - h * 0.26);
  g.bezierCurveTo(x - w * 0.5, base - h * 0.6, x - w * 0.36, base - h * 0.76, x - w * 0.17, base - h * 0.82);
  g.lineTo(x + w * 0.17, base - h * 0.82);
  g.bezierCurveTo(x + w * 0.36, base - h * 0.76, x + w * 0.5, base - h * 0.6, x + w / 2, base - h * 0.26);
  g.lineTo(x + w / 2, base);
  g.fill();
  g.fillRect(x - w * 0.12, base - h * 0.855, w * 0.24, h * 0.045);
  g.beginPath();
  g.ellipse(x, base - h * 0.875, w * 0.27, h * 0.033, 0, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(x, base - h * 0.92, w * 0.11, h * 0.022, 0, 0, TAU);
  g.fill();
  g.fillRect(x - 0.6, base - h, 1.2, h * 0.08);
  g.beginPath();
  g.moveTo(x, base - h);
  g.lineTo(x + w * 0.36, base - h * 0.975);
  g.lineTo(x, base - h * 0.95);
  g.fill();
  // porch: a stepped pyramid roof
  const px = x + w * 1.05;
  for (let i = 0; i < 6; i++) {
    const tw = w * (1.15 - i * 0.16);
    g.fillRect(px - tw / 2, base - h * 0.2 - i * h * 0.042, tw, h * 0.032);
  }
  g.fillRect(px - w * 0.52, base - h * 0.2, w * 1.04, h * 0.2);
  g.fillRect(px - w * 0.04, base - h * 0.49, w * 0.08, h * 0.05);
}

function palm(g: Ctx, x: number, base: number, h: number, lean: number, rnd: () => number) {
  const tx = x + lean * h;
  const ty = base - h;
  g.lineCap = 'round';
  g.lineWidth = Math.max(1.4, h * 0.035);
  g.beginPath();
  g.moveTo(x, base);
  g.quadraticCurveTo(x, base - h * 0.55, tx, ty);
  g.stroke();
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i / 8) * Math.PI + (rnd() - 0.5) * 0.25;
    const len = h * (0.3 + rnd() * 0.12);
    const ex = tx + Math.cos(a) * len;
    const ey = ty + Math.sin(a) * len * 0.55 + len * 0.3;
    const mx = tx + Math.cos(a) * len * 0.55;
    const my = ty + Math.sin(a) * len * 0.75 - len * 0.12;
    g.beginPath();
    g.moveTo(tx, ty);
    g.quadraticCurveTo(mx, my - h * 0.035, ex, ey);
    g.quadraticCurveTo(mx, my + h * 0.04, tx, ty);
    g.fill();
  }
}

/** The far bank. Painted once per size. */
function bank(g: Ctx, w: number, base: number, u: number) {
  const rnd = seeded(23);
  g.fillStyle = g.strokeStyle = '#070524';
  g.beginPath();
  g.moveTo(0, base);
  for (let x = 0; x <= w + 12; x += 12) g.lineTo(x, base - u * (6 + Math.sin(x * 0.011) * 4 + rnd() * 6));
  g.lineTo(w, base);
  g.fill();
  temple(g, w * 0.13, base, u * 104);
  temple(g, w * 0.19, base, u * 66);
  temple(g, w * 0.89, base, u * 96);
  for (const [at, h, lean] of [[0.035, 74, 0.12], [0.055, 56, -0.14], [0.27, 62, 0.18], [0.3, 46, -0.08], [0.72, 52, 0.1], [0.945, 80, -0.16], [0.97, 58, 0.1]]) {
    palm(g, w * at, base - u * 4, u * h, lean, rnd);
  }
}

/** The boita is a 3D render (scripts/render) with its waterline at y = 0: 310 x 198 units, of which 3 sit below the water. */
const BOAT = { w: 310, h: 198, up: 195 };

/** Broken light where the hull meets the water. */
function wake(g: Ctx, x: number, y: number, s: number, t: number) {
  for (let i = 0; i < 7; i++) {
    const w = (150 - i * 14 + Math.sin(t * 1.7 + i * 2) * 16) * s;
    g.fillStyle = `rgba(214,216,255,${0.34 - i * 0.045})`;
    g.fillRect(x - w / 2 + Math.sin(t * 1.1 + i * 1.6) * 9 * s, y + i * 2.1 * s, w, Math.max(0.8, 1.3 * s));
  }
}

/** Flicker from two unrelated rhythms, so no lamp ever visibly repeats. */
const flicker = (t: number, p: number) => Math.sin(t * 9.1 + p * 5) * 0.5 + Math.sin(t * 14.7 + p * 11) * 0.3 + Math.sin(t * 4.3 + p) * 0.2;

/** Clay lamp with a three-layer flame. */
function diya(g: Ctx, x: number, y: number, s: number, t: number, phase: number) {
  const f = flicker(t, phase);
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.globalCompositeOperation = 'lighter';
  glow(g, 0, -20, 66 + f * 6, '255,150,40', 0.34 + f * 0.05);
  g.globalCompositeOperation = 'source-over';
  const tip = -38 - f * 6;
  const sway = Math.sin(t * 3 + phase) * 3 + f * 1.5;
  for (const [wide, high, color] of [[9, 1, 'rgba(255,120,20,.92)'], [6, 0.76, '#ffc23a'], [3, 0.46, '#fff6d0']] as const) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, -6);
    g.bezierCurveTo(wide * 1.4, -10, wide * 0.7, -6 + (tip + 6) * high * 0.55, sway * high, -6 + (tip + 6) * high);
    g.bezierCurveTo(-wide * 0.7, -6 + (tip + 6) * high * 0.55, -wide * 1.4, -10, 0, -6);
    g.fill();
  }
  const clay = g.createLinearGradient(0, -6, 0, 13);
  clay.addColorStop(0, '#d8793a');
  clay.addColorStop(1, '#5c2109');
  g.fillStyle = clay;
  g.beginPath();
  g.moveTo(-22, -5);
  g.quadraticCurveTo(0, 0, 22, -7);
  g.quadraticCurveTo(14, 13, 0, 13);
  g.quadraticCurveTo(-18, 12, -22, -5);
  g.fill();
  g.strokeStyle = '#ffd58a';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(-22, -5);
  g.quadraticCurveTo(0, 0, 22, -7);
  g.stroke();
  g.restore();
}

/** Mirrors the strip above `line` into the water below it, broken up by ripples. */
function reflect(g: Ctx, src: HTMLCanvasElement, dpr: number, line: number, depth: number, x: number, y: number, t: number, alpha: number) {
  const width = src.width / dpr;
  for (let d = 0; d < depth; d += 2) {
    const k = d / depth;
    const from = line - d / 0.8 - 2;
    if (from < 0) break;
    const shift = Math.sin(d * 0.34 - t * 2.1) * (0.6 + k * 5) + Math.sin(d * 0.11 + t * 1.3) * k * 4;
    g.globalAlpha = alpha * (1 - k * 0.85);
    g.drawImage(src, 0, from * dpr, src.width, 2 * dpr, x + shift, y + d, width, 2.4);
  }
  g.globalAlpha = 1;
}

export interface River {
  /** Sets a lamp on the water at a viewport point, or somewhere open if none is given. False if the point is not water. */
  float: (at?: { x: number; y: number }) => boolean;
  destroy: () => void;
}

const MAX_FLOATED = 24;
const MOON_AT = 0.6;

export function mountRiver(canvas: HTMLCanvasElement, isPaused: () => boolean): River {
  const g = canvas.getContext('2d')!;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, horizon = 0, u = 1, dpr = 1;
  let sky: HTMLCanvasElement, skyG: Ctx, sprite: HTMLCanvasElement, spriteG: Ctx;
  let hulls: HTMLCanvasElement[] = [];
  const boatImage = new Image();
  // Decoded off the main thread, so its arrival never stalls a scroll.
  boatImage.src = boitaUrl;
  boatImage.decode().then(() => { if (W) { fitBoats(); draw(); } }, () => {});
  let visible = true, frame = 0, last = 0, time = 4;
  const rnd = seeded(91);
  const ripples = Array.from({ length: 90 }, () => ({ x: rnd(), d: rnd(), w: rnd(), p: rnd() * TAU }));
  // speed in widths per second; start is where the boat sits on a still frame
  const boats = [
    { start: 0.74, speed: 0.006, depth: 0.16, size: 0.36 },
    { start: 0.2, speed: 0.009, depth: 0.34, size: 0.55 },
    { start: 0.52, speed: 0.013, depth: 0.66, size: 1 },
  ];
  const floated: { x: number; depth: number; born: number }[] = [];
  const lamps = [[0.08, 0.72, 0.8], [0.24, 0.9, 1], [0.37, 0.5, 0.6], [0.68, 0.86, 0.95], [0.82, 0.56, 0.66], [0.93, 0.8, 0.85]];

  /** One copy of the boat per size, so scaling is done once and far boats stay clean. */
  function fitBoats() {
    if (!W || !boatImage.complete || !boatImage.naturalWidth) return;
    hulls = boats.map((b) => {
      const [c, cg] = layer(BOAT.w * b.size * u, BOAT.h * b.size * u, dpr);
      cg.imageSmoothingQuality = 'high';
      cg.drawImage(boatImage, 0, 0, BOAT.w * b.size * u, BOAT.h * b.size * u);
      // boats further off sink into the night
      cg.globalCompositeOperation = 'source-atop';
      cg.fillStyle = `rgba(40,34,140,${(1 - b.size) * 0.45})`;
      cg.fillRect(0, 0, c.width, c.height);
      return c;
    });
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    W = box.width;
    H = box.height;
    dpr = Math.min(window.devicePixelRatio || 1, W < 700 ? 1 : 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    u = Math.max(0.62, Math.min(1.1, W / 1300));
    // the water keeps its depth; the sky takes whatever height the links above need
    horizon = Math.round(H - Math.max(190, Math.min(250, W * 0.19)));
    [sky, skyG] = layer(W, horizon, dpr);
    const dusk = skyG.createLinearGradient(0, 0, 0, horizon);
    dusk.addColorStop(0, '#0e0b36');
    dusk.addColorStop(0.6, '#17115c');
    dusk.addColorStop(1, '#3a33ad');
    skyG.fillStyle = dusk;
    skyG.fillRect(0, 0, W, horizon);
    moon(skyG, W * MOON_AT, horizon - 92 * u, 42 * u);
    bank(skyG, W, horizon, u * 1.15);
    [sprite, spriteG] = layer(320 * u, 250 * u, dpr);
    fitBoats();
    draw();
  }

  function draw() {
    const t = time;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.drawImage(sky, 0, 0, W, horizon);
    const water = g.createLinearGradient(0, horizon, 0, H);
    water.addColorStop(0, '#28219a');
    water.addColorStop(0.45, '#130f55');
    water.addColorStop(1, '#0a0824');
    g.fillStyle = water;
    g.fillRect(0, horizon, W, H - horizon);
    reflect(g, sky, dpr, horizon, (H - horizon) * 0.8, 0, horizon, t, 0.55);

    // moonlight broken on the water, then faint ripples everywhere else
    for (let i = 0; i < ripples.length; i++) {
      const r = ripples[i];
      const y = horizon + 3 + r.d * r.d * (H - horizon - 6);
      const onPath = i % 2 === 0;
      const x = onPath ? W * MOON_AT + (r.x - 0.5) * (30 + r.d * 190) * u : r.x * W + Math.sin(t * 0.3 + r.p) * 14;
      const a = (0.5 + 0.5 * Math.sin(t * 1.8 + r.p * 3)) * (onPath ? 0.75 : 0.2) * (1 - r.d * 0.5);
      g.fillStyle = `rgba(226,228,255,${a})`;
      g.fillRect(x, y, (6 + r.w * 26) * (0.4 + r.d) * u, 1 + r.d);
    }

    const scene = [
      ...boats.slice(0, hulls.length).map((b, i) => ({ depth: b.depth, paint: () => {
        const span = W + 320 * u;
        const x = (((b.start * W + 160 * u + (t - 4) * b.speed * W) % span) + span) % span - 160 * u;
        const y = horizon + (H - horizon) * b.depth;
        const s = b.size * u;
        const bob = Math.sin(t * 1.25 + i * 2.1) * 2.5 * s;
        spriteG.setTransform(dpr, 0, 0, dpr, 0, 0);
        spriteG.clearRect(0, 0, 320 * u, 250 * u);
        spriteG.translate(160 * u, 222 * u);
        spriteG.rotate(Math.sin(t * 0.95 + i * 1.7) * 0.028);
        spriteG.drawImage(hulls[i], (-BOAT.w / 2) * s, -BOAT.up * s, BOAT.w * s, BOAT.h * s);
        diya(spriteG, 68 * s, -41 * s, 0.5 * s, t, i * 2.4 + 3);
        reflect(g, sprite, dpr, 222 * u, 150 * s, x - 160 * u, y + bob, t + i, 0.45);
        g.drawImage(sprite, x - 160 * u, y + bob - 222 * u, 320 * u, 250 * u);
        wake(g, x, y + bob, s, t + i);
      } })),
      ...lamps.map(([fx, depth, size], i) => ({ depth, paint: () => {
        const x = fx * W + Math.sin(t * 0.22 + i * 1.9) * 26 * u;
        const y = horizon + (H - horizon) * depth + Math.sin(t * 1.5 + i) * 1.8;
        const s = size * u;
        const f = flicker(t, i);
        for (let d = 0; d < 46 * s; d += 4) {
          const w = (13 - d / (6 * s)) * s * (1 + 0.35 * Math.sin(d + t * 5 + i));
          g.fillStyle = `rgba(255,170,60,${(0.55 - d / (100 * s)) * (0.85 + f * 0.15)})`;
          g.fillRect(x - w / 2 + Math.sin(d * 0.4 - t * 2.4) * d * 0.09, y + 14 * s + d, w, 1.8);
        }
        diya(g, x, y, s, t, i);
      } })),
      ...floated.map((lamp, i) => ({ depth: lamp.depth, paint: () => {
        const age = calm.matches || isPaused() ? 9 : t - lamp.born;
        const y = horizon + (H - horizon) * lamp.depth;
        const s = (0.45 + lamp.depth * 0.5) * u * Math.min(1, 0.5 + age * 1.6);
        const x = lamp.x * W + Math.min(age, t - lamp.born) * 3 * u + Math.sin(t * 0.4 + i) * 5;
        // the ring it makes as it touches the water
        if (age < 2.2) {
          g.strokeStyle = `rgba(255,214,140,${0.7 * (1 - age / 2.2)})`;
          g.lineWidth = 1.5;
          g.beginPath();
          g.ellipse(x, y + 10 * s, 20 + age * 45, 6 + age * 13, 0, 0, TAU);
          g.stroke();
        }
        for (let d = 0; d < 40 * s; d += 4) {
          const w = (12 - d / (6 * s)) * s;
          g.fillStyle = `rgba(255,170,60,${0.5 - d / (90 * s)})`;
          g.fillRect(x - w / 2 + Math.sin(d * 0.4 - t * 2.4) * d * 0.09, y + 14 * s + d, w, 1.8);
        }
        diya(g, x, y + Math.sin(t * 1.5 + i) * 1.6, s, t, i + 20);
      } })),
    ];
    scene.sort((a, b) => a.depth - b.depth).forEach((item) => item.paint());

    // the water settles into the dark band below without a visible edge
    const shore = g.createLinearGradient(0, H - 48, 0, H);
    shore.addColorStop(0, 'rgba(10,8,36,0)');
    shore.addColorStop(1, '#0a0824');
    g.fillStyle = shore;
    g.fillRect(0, H - 48, W, 48);
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    if (now - last < 32 && last) return;
    last = now;
    // The water holds still while the page is moving, so scrolling gets the whole frame.
    if (!visible || isPaused() || calm.matches || !W || now - scrolled < 120) return;
    time += dt;
    draw();
  }

  let scrolled = -1000;
  const onScroll = () => { scrolled = performance.now(); };
  window.addEventListener('scroll', onScroll, { passive: true });

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  // Off screen, the loop stops completely.
  const sight = new IntersectionObserver(([e]) => {
    if (e.isIntersecting === visible) return;
    visible = e.isIntersecting;
    cancelAnimationFrame(frame);
    last = 0;
    if (visible) frame = requestAnimationFrame(tick);
  });
  sight.observe(canvas);
  resize();
  frame = requestAnimationFrame(tick);
  return {
    float(at) {
      if (!W) return false;
      const box = canvas.getBoundingClientRect();
      const x = at ? (at.x - box.left) / W : 0.08 + Math.random() * 0.84;
      const depth = at ? (at.y - box.top - horizon) / (H - horizon) : 0.2 + Math.random() * 0.5;
      if (depth < 0.04) return false;
      floated.push({ x, depth: Math.min(depth, 0.92), born: time });
      if (floated.length > MAX_FLOATED) floated.shift();
      draw();
      return true;
    },
    destroy() {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      sizes.disconnect();
      sight.disconnect();
    },
  };
}
