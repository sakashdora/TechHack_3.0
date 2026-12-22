/** Boita Bandana at night, painted live: full moon, temple skyline, sailing boitas and floating lamps. */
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
  glow(g, x, y, Math.min(r * 4.5, y), '255,196,120', 0.4); // never reaches past the top edge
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
  g.fillStyle = g.strokeStyle = '#3d0605';
  g.beginPath();
  g.moveTo(0, base);
  for (let x = 0; x <= w + 12; x += 12) g.lineTo(x, base - u * (6 + Math.sin(x * 0.011) * 4 + rnd() * 6));
  g.lineTo(w, base);
  g.fill();
  temple(g, w * 0.13, base, u * 128);
  temple(g, w * 0.2, base, u * 76);
  temple(g, w * 0.89, base, u * 96);
  for (const [at, h, lean] of [[0.035, 74, 0.12], [0.055, 56, -0.14], [0.27, 62, 0.18], [0.3, 46, -0.08], [0.6, 52, 0.1], [0.945, 80, -0.16], [0.97, 58, 0.1]]) {
    palm(g, w * at, base - u * 4, u * h, lean, rnd);
  }
}

/** A boita, drawn around its waterline at (0, 0), about 220 units long. */
function boita(g: Ctx, t: number, phase: number) {
  const gust = Math.sin(t * 0.9 + phase) * 0.6 + Math.sin(t * 2.3 + phase * 2) * 0.4;
  // mast and rigging
  g.strokeStyle = '#2a0d06';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, -18);
  g.lineTo(0, -168);
  g.stroke();
  g.lineWidth = 0.8;
  g.strokeStyle = 'rgba(246,224,180,.55)';
  g.beginPath();
  g.moveTo(-104, -40);
  g.lineTo(0, -166);
  g.lineTo(110, -48);
  g.stroke();
  // sail: yards at top and foot, cloth bellying with the wind
  const belly = 26 + gust * 7;
  const sail = new Path2D();
  sail.moveTo(-44, -150);
  sail.quadraticCurveTo(0, -156, 46, -150);
  sail.bezierCurveTo(46 + belly, -122, 52 + belly, -78, 54, -48);
  sail.quadraticCurveTo(4, -36 + gust * 2, -50, -48);
  sail.bezierCurveTo(-50 + belly * 0.7, -80, -46 + belly * 0.6, -122, -44, -150);
  const cloth = g.createLinearGradient(-50, 0, 80, 0);
  cloth.addColorStop(0, '#b99a72');
  cloth.addColorStop(0.35, '#eeddba');
  cloth.addColorStop(0.68, '#fff3d6');
  cloth.addColorStop(1, '#c9a574');
  g.fillStyle = cloth;
  g.fill(sail);
  g.save();
  g.clip(sail);
  g.strokeStyle = 'rgba(110,70,35,.22)';
  g.lineWidth = 0.9;
  for (let s = -30; s <= 34; s += 16) {
    g.beginPath();
    g.moveTo(s, -152);
    g.quadraticCurveTo(s + belly * 0.9, -98, s + 4, -42);
    g.stroke();
  }
  g.strokeStyle = '#93150f';
  g.lineWidth = 9;
  for (const y of [-134, -64]) {
    g.beginPath();
    g.moveTo(-60, y);
    g.quadraticCurveTo(belly, y + 7, 90, y);
    g.stroke();
  }
  g.fillStyle = '#93150f';
  const cx = belly * 0.45 + 4;
  for (const [r, color] of [[20, '#93150f'], [13, '#f7bc2e'], [6, '#93150f']] as const) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(cx, -99 - r);
    g.lineTo(cx + r, -99);
    g.lineTo(cx, -99 + r);
    g.lineTo(cx - r, -99);
    g.fill();
  }
  g.restore();
  g.strokeStyle = '#2a0d06';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-46, -150);
  g.quadraticCurveTo(0, -157, 48, -150);
  g.moveTo(-52, -48);
  g.quadraticCurveTo(4, -36 + gust * 2, 56, -48);
  g.stroke();
  // pennant
  g.fillStyle = '#f7bc2e';
  g.beginPath();
  g.moveTo(0, -172);
  for (let i = 1; i <= 8; i++) g.lineTo(i * 6, -172 + i * 0.7 + Math.sin(t * 6 - i * 0.9 + phase) * i * 0.45);
  for (let i = 8; i >= 0; i--) g.lineTo(i * 6, -160 - i * 0.7 + Math.sin(t * 6 - i * 0.9 + phase) * i * 0.45);
  g.fill();
  // hull: planked timber with a gilded rail
  const hull = new Path2D();
  hull.moveTo(-122, -54);
  hull.bezierCurveTo(-104, -30, -78, -26, -36, -25);
  hull.lineTo(52, -25);
  hull.bezierCurveTo(86, -28, 108, -40, 128, -68);
  hull.bezierCurveTo(122, -30, 92, 6, 56, 10);
  hull.lineTo(-58, 10);
  hull.bezierCurveTo(-90, 6, -112, -18, -122, -54);
  const wood = g.createLinearGradient(0, -34, 0, 10);
  wood.addColorStop(0, '#7a3414');
  wood.addColorStop(0.45, '#4a1a09');
  wood.addColorStop(1, '#1e0803');
  g.fillStyle = wood;
  g.fill(hull);
  g.save();
  g.clip(hull);
  g.strokeStyle = 'rgba(20,6,2,.75)';
  g.lineWidth = 1.2;
  for (const y of [-14, -4, 4]) {
    g.beginPath();
    g.moveTo(-124, y - 20);
    g.quadraticCurveTo(-70, y, 0, y);
    g.quadraticCurveTo(80, y, 130, y - 28);
    g.stroke();
  }
  g.fillStyle = 'rgba(247,188,46,.8)';
  for (let x = -84; x <= 96; x += 18) {
    g.beginPath();
    g.arc(x, -19 - Math.max(0, x - 50) * 0.3, 1.8, 0, TAU);
    g.fill();
  }
  g.restore();
  g.strokeStyle = '#f2b737';
  g.lineWidth = 3.4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-122, -54);
  g.bezierCurveTo(-104, -30, -78, -26, -36, -25);
  g.lineTo(52, -25);
  g.bezierCurveTo(86, -28, 108, -40, 128, -68);
  g.stroke();
  diya(g, 70, -30, 0.62, t, phase + 3);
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

export function mountRiver(canvas: HTMLCanvasElement, isPaused: () => boolean) {
  const g = canvas.getContext('2d')!;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, horizon = 0, u = 1, dpr = 1;
  let sky: HTMLCanvasElement, skyG: Ctx, sprite: HTMLCanvasElement, spriteG: Ctx;
  let visible = true, frame = 0, last = 0, time = 4;
  const rnd = seeded(91);
  const ripples = Array.from({ length: 90 }, () => ({ x: rnd(), d: rnd(), w: rnd(), p: rnd() * TAU }));
  // speed in widths per second; start is where the boat sits on a still frame
  const boats = [
    { start: 0.74, speed: 0.006, depth: 0.16, size: 0.36 },
    { start: 0.2, speed: 0.009, depth: 0.34, size: 0.55 },
    { start: 0.52, speed: 0.013, depth: 0.66, size: 1 },
  ];
  const lamps = [[0.08, 0.72, 0.8], [0.24, 0.9, 1], [0.37, 0.5, 0.6], [0.68, 0.86, 0.95], [0.82, 0.56, 0.66], [0.93, 0.8, 0.85]];

  function resize() {
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    W = box.width;
    H = box.height;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    u = Math.max(0.62, Math.min(1.1, W / 1300));
    horizon = Math.round(H * 0.52);
    [sky, skyG] = layer(W, horizon, dpr);
    const dusk = skyG.createLinearGradient(0, 0, 0, horizon);
    dusk.addColorStop(0, '#93150f');
    dusk.addColorStop(0.6, '#9e2112');
    dusk.addColorStop(1, '#c4491c');
    skyG.fillStyle = dusk;
    skyG.fillRect(0, 0, W, horizon);
    moon(skyG, W * 0.73, horizon * 0.42, 44 * u);
    bank(skyG, W, horizon, u * 1.15);
    [sprite, spriteG] = layer(320 * u, 250 * u, dpr);
    draw();
  }

  function draw() {
    const t = time;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.drawImage(sky, 0, 0, W, horizon);
    for (const [start, high, wide, speed] of [[0.7, 0.47, 190, 7], [0.78, 0.34, 130, 11], [0.3, 0.26, 160, 5]]) {
      const x = ((start * W + (t - 4) * speed) % (W + 400 * u)) ;
      for (let i = 0; i < 7; i++) {
        g.save();
        g.translate(x + (i - 3) * wide * 0.19 * u, horizon * high + Math.sin(i * 2.3) * 7 * u);
        g.scale(2.6, 0.42);
        glow(g, 0, 0, (30 - Math.abs(i - 3) * 4) * u, '120,28,18', 0.8);
        g.restore();
      }
    }
    const water = g.createLinearGradient(0, horizon, 0, H);
    water.addColorStop(0, '#6d130c');
    water.addColorStop(0.45, '#3a0806');
    water.addColorStop(1, '#1c0403');
    g.fillStyle = water;
    g.fillRect(0, horizon, W, H - horizon);
    reflect(g, sky, dpr, horizon, (H - horizon) * 0.8, 0, horizon, t, 0.55);

    // moonlight broken on the water, then faint ripples everywhere else
    for (let i = 0; i < ripples.length; i++) {
      const r = ripples[i];
      const y = horizon + 3 + r.d * r.d * (H - horizon - 6);
      const onPath = i % 2 === 0;
      const x = onPath ? W * 0.73 + (r.x - 0.5) * (30 + r.d * 190) * u : r.x * W + Math.sin(t * 0.3 + r.p) * 14;
      const a = (0.5 + 0.5 * Math.sin(t * 1.8 + r.p * 3)) * (onPath ? 0.75 : 0.2) * (1 - r.d * 0.5);
      g.fillStyle = `rgba(255,214,140,${a})`;
      g.fillRect(x, y, (6 + r.w * 26) * (0.4 + r.d) * u, 1 + r.d);
    }

    const scene = [
      ...boats.map((b, i) => ({ depth: b.depth, paint: () => {
        const span = W + 320 * u;
        const x = (((b.start * W + 160 * u + (t - 4) * b.speed * W) % span) + span) % span - 160 * u;
        const y = horizon + (H - horizon) * b.depth;
        const s = b.size * u;
        const bob = Math.sin(t * 1.25 + i * 2.1) * 2.5 * s;
        spriteG.setTransform(dpr, 0, 0, dpr, 0, 0);
        spriteG.clearRect(0, 0, 320 * u, 250 * u);
        spriteG.translate(160 * u, 222 * u);
        spriteG.rotate(Math.sin(t * 0.95 + i * 1.7) * 0.028);
        spriteG.scale(s, s);
        boita(spriteG, t, i * 2.4);
        g.lineCap = 'round';
        for (let k = 0; k < 5; k++) {
          const age = (t * 0.45 + k / 5) % 1;
          g.strokeStyle = `rgba(255,222,170,${0.5 * (1 - age)})`;
          g.lineWidth = 1.6 * s;
          for (const side of [-1, 1]) {
            g.beginPath();
            g.moveTo(x - (75 + age * 70) * s, y + (9 + side * age * 4) * s);
            g.quadraticCurveTo(x - (105 + age * 100) * s, y + (9 + side * age * 20) * s, x - (140 + age * 130) * s, y + (9 + side * age * 30) * s);
            g.stroke();
          }
        }
        reflect(g, sprite, dpr, 232 * u, 150 * s, x - 160 * u, y + bob + 9 * s, t + i, 0.42);
        g.drawImage(sprite, x - 160 * u, y + bob - 222 * u, 320 * u, 250 * u);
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
        const lit = Math.min(1, Math.max(0, (t - 0.6 - i * 0.45) * 2));
        diya(g, x, y, s * (0.6 + 0.4 * lit), t, i);
        for (let k = 0; k < 5; k++) {
          const age = (t * 0.33 + k / 5 + i * 0.17) % 1;
          g.fillStyle = `rgba(255,205,110,${lit * (1 - age)})`;
          g.beginPath();
          g.arc(x + Math.sin(age * 7 + k * 2 + i) * 9 * s, y - (34 + age * 80) * s, (2 - age) * s, 0, TAU);
          g.fill();
        }
      } })),
    ];
    scene.sort((a, b) => a.depth - b.depth).forEach((item) => item.paint());

    // the water settles into the dark band below without a visible edge
    const shore = g.createLinearGradient(0, H - 48, 0, H);
    shore.addColorStop(0, 'rgba(28,4,3,0)');
    shore.addColorStop(1, '#1c0403');
    g.fillStyle = shore;
    g.fillRect(0, H - 48, W, 48);
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    if (now - last < 32 && last) return;
    last = now;
    if (!visible || isPaused() || calm.matches || !W) return;
    time += dt;
    draw();
  }

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const sight = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  sight.observe(canvas);
  resize();
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    sight.disconnect();
  };
}
