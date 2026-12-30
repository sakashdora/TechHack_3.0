import { BOOT_DONE, isBooting } from '../../lib/boot';

/**
 * Canvas motion for the space backdrops. Two independent layers share one loop helper:
 * - sky: stars drifting toward the viewer (a short warp on arrival) and an occasional shooting star;
 * - light: rays, a travelling ring flare and orbiting dust, blended with color-dodge so only the bright parts of the
 *   artwork react and the dark figure stays dark.
 * Loops stop off screen, behind the intro and in hidden tabs, and draw fewer pixels on devices that cannot keep up.
 */

export interface SceneHandle {
  destroy: () => void;
}

/** Where the stars fly from, in canvas pixels, and the round area they must not cross. */
export interface SkyFocus { x: number; y: number; avoid?: { x: number; y: number; r: number } }

const TAU = Math.PI * 2;

function runLoop(
  canvas: HTMLCanvasElement,
  maxRatio: number,
  resized: (width: number, height: number) => void,
  draw: (ctx: CanvasRenderingContext2D, dt: number, time: number) => void,
): SceneHandle {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { destroy: () => {} };
  let frame = 0;
  let last = 0;
  let time = 0;
  let visible = false;
  let quality = 1;
  let frames = 0;
  let slow = 0;

  const tick = (now: number) => {
    const elapsed = last ? (now - last) / 1000 : 0;
    const dt = Math.min(0.05, elapsed);
    last = now;
    time += elapsed; // real time, so a slow device does not stretch the opening warp
    draw(ctx, dt, time);
    // Mostly under 40 frames a second for a while: the same picture with fewer pixels.
    if (elapsed > 0.025) slow += 1;
    if (++frames === 60) {
      if (slow > 40 && quality > 0.5) { quality *= 0.7; resize(); }
      frames = slow = 0;
    }
    frame = requestAnimationFrame(tick);
  };
  const sync = () => {
    cancelAnimationFrame(frame);
    last = 0;
    if (visible && !document.hidden && !isBooting()) frame = requestAnimationFrame(tick);
  };
  const resize = () => {
    const ratio = Math.min(maxRatio, window.devicePixelRatio || 1) * quality;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    resized(width, height);
    draw(ctx, 0, time);
  };

  const inView = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  const size = new ResizeObserver(resize);
  inView.observe(canvas);
  size.observe(canvas);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener(BOOT_DONE, sync);

  return {
    destroy: () => {
      cancelAnimationFrame(frame);
      inView.disconnect();
      size.disconnect();
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener(BOOT_DONE, sync);
    },
  };
}

const STAR_COLOURS = ['#dcecff', '#ffd9a0', '#8ff0ff'];

export function mountSky(canvas: HTMLCanvasElement, focus: (width: number, height: number) => SkyFocus): SceneHandle {
  type Star = { x: number; y: number; z: number; phase: number; colour: string };
  let width = 0;
  let height = 0;
  let origin: SkyFocus = { x: 0, y: 0 };
  let stars: Star[] = [];
  let shot: { x: number; y: number; vx: number; vy: number; age: number } | null = null;
  let nextShot = 3.5;

  const star = (z = 0.15 + Math.random() * 0.85): Star => ({
    x: (Math.random() - 0.5) * 2.4,
    y: (Math.random() - 0.5) * 1.8,
    z,
    phase: Math.random() * TAU,
    colour: STAR_COLOURS[Math.random() < 0.72 ? 0 : Math.random() < 0.6 ? 1 : 2],
  });

  return runLoop(canvas, 1.5, (w, h) => {
    width = w;
    height = h;
    origin = focus(w, h);
    const count = Math.round(Math.min(240, 70 + (w * h) / 6500));
    stars = Array.from({ length: count }, (_, i) => stars[i] ?? star());
  }, (ctx, dt, time) => {
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    const reach = Math.max(width, height) * 0.5;
    const warp = Math.max(0, 1 - time / 1.7) ** 2;
    const speed = 0.014 + warp * 1.1;
    const { avoid } = origin;

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.z -= speed * dt;
      const x = origin.x + (s.x / s.z) * reach;
      const y = origin.y + (s.y / s.z) * reach;
      if (s.z < 0.06 || x < -40 || x > width + 40 || y < -40 || y > height + 40) {
        stars[i] = star(warp > 0.02 ? 0.5 + Math.random() * 0.5 : undefined);
        continue;
      }
      if (avoid && Math.hypot(x - avoid.x, y - avoid.y) < avoid.r) continue;
      const tail = s.z + 0.0015 + speed * 0.07;
      const near = 1 - s.z;
      ctx.globalAlpha = (0.25 + near * 0.75) * (0.68 + 0.32 * Math.sin(time * 1.6 + s.phase));
      ctx.strokeStyle = s.colour;
      ctx.lineWidth = 0.7 + near * 1.5;
      ctx.beginPath();
      ctx.moveTo(origin.x + (s.x / tail) * reach, origin.y + (s.y / tail) * reach);
      ctx.lineTo(x, y);
      ctx.stroke();
    }

    nextShot -= dt;
    if (!shot && nextShot <= 0) {
      // Falls through the open sky on the right, clear of the headline.
      shot = { x: width * (0.72 + Math.random() * 0.25), y: height * Math.random() * 0.15, vx: -(260 + Math.random() * 160), vy: 170 + Math.random() * 90, age: 0 };
      nextShot = 6 + Math.random() * 6;
    }
    if (shot) {
      shot.age += dt;
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      const fade = Math.sin(Math.min(1, shot.age / 1.1) * Math.PI);
      const hidden = avoid && Math.hypot(shot.x - avoid.x, shot.y - avoid.y) < avoid.r;
      if (!hidden && fade > 0) {
        const tx = shot.x - shot.vx * 0.32;
        const ty = shot.y - shot.vy * 0.32;
        const trail = ctx.createLinearGradient(shot.x, shot.y, tx, ty);
        trail.addColorStop(0, '#fff');
        trail.addColorStop(1, 'rgb(143 240 255 / 0)');
        ctx.globalAlpha = fade;
        ctx.strokeStyle = trail;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(shot.x, shot.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      if (shot.age > 1.1) shot = null;
    }
    ctx.globalAlpha = 1;
  });
}

/** Positions inside virasat-cosmic-hero (1600 x 900). */
const ART = { width: 1600, height: 900, ringX: 800, ringY: 350, ringR: 168, figureY: 430, figureR: 340 };

/** Maps the artwork's own coordinates to the box it is painted in (object-fit: cover). */
export function artGeometry(img: HTMLImageElement) {
  const scale = Math.max(img.offsetWidth / ART.width, img.offsetHeight / ART.height);
  const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
  const left = img.offsetLeft + (img.offsetWidth - ART.width * scale) * px;
  const top = img.offsetTop + (img.offsetHeight - ART.height * scale) * py;
  return {
    scale,
    x: left + ART.ringX * scale,
    y: top + ART.ringY * scale,
    figure: { x: left + ART.ringX * scale, y: top + ART.figureY * scale, r: ART.figureR * scale },
  };
}

function sprite(size: number, paint: (ctx: CanvasRenderingContext2D, c: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) paint(ctx, size / 2);
  return canvas;
}

const glow = (colour: string) => sprite(64, (ctx, c) => {
  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, `rgb(${colour} / 1)`);
  g.addColorStop(0.3, `rgb(${colour} / .45)`);
  g.addColorStop(1, `rgb(${colour} / 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
});

const rays = (count: number) => sprite(512, (ctx, c) => {
  for (let i = 0; i < count; i++) {
    const angle = ((i + Math.random() * 0.7) / count) * TAU;
    const half = 0.025 + Math.random() * 0.075;
    ctx.globalAlpha = 0.35 + Math.random() * 0.65;
    ctx.fillStyle = '#a89a84';
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.arc(c, c, c, angle - half, angle + half);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createRadialGradient(c, c, c * 0.1, c, c, c);
  fade.addColorStop(0, 'rgb(0 0 0 / 0)');
  fade.addColorStop(0.22, 'rgb(0 0 0 / 1)');
  fade.addColorStop(1, 'rgb(0 0 0 / 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 512, 512);
});

export function mountLight(canvas: HTMLCanvasElement, img: HTMLImageElement, pointerArea: HTMLElement): SceneHandle {
  // Kept well below full white: dodge with a saturated channel turns near-black noise into coloured specks.
  const warm = glow('200 178 142');
  const cool = glow('120 150 160');
  const wide = rays(17);
  const fine = rays(29);
  const dust = Array.from({ length: 110 }, () => {
    const orbit = 330 + Math.random() ** 1.5 * 520;
    return { orbit, angle: Math.random() * TAU, speed: 0.22 * (330 / orbit) ** 1.5, size: 5 + Math.random() * 11, lift: (Math.random() - 0.5) * 14 };
  });
  let width = 0;
  let height = 0;
  let art = artGeometry(img);
  const pointer = { x: 0, y: 0, toX: 0, toY: 0, power: 0, on: false };

  // Everything here is a soft glow, so it needs far fewer pixels than the screen has.
  const loop = runLoop(canvas, 0.6, (w, h) => { width = w; height = h; art = artGeometry(img); }, (ctx, dt, time) => {
    ctx.clearRect(0, 0, width, height);
    const { x, y, scale } = art;
    const stamp = (image: HTMLCanvasElement, cx: number, cy: number, r: number) => ctx.drawImage(image, cx - r, cy - r, r * 2, r * 2);

    // Light pours out of the ring in two layers that turn against each other.
    const reach = 900 * scale;
    for (const [image, turn, alpha] of [[wide, time * 0.035, 0.95], [fine, -time * 0.05, 0.75]] as const) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.globalAlpha = alpha * (0.8 + 0.2 * Math.sin(time * 0.7));
      ctx.drawImage(image, -reach, -reach, reach * 2, reach * 2);
      ctx.restore();
    }

    // Two flares chase each other around the ring.
    for (const offset of [0, Math.PI]) {
      const a = time * 0.55 + offset;
      ctx.globalAlpha = 0.75;
      stamp(warm, x + Math.cos(a) * ART.ringR * scale, y + Math.sin(a) * ART.ringR * scale, 95 * scale);
    }

    // Dust in the disc: closer grains move faster, as they would around a real mass.
    for (const grain of dust) {
      grain.angle += grain.speed * dt;
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(grain.angle * 5 + grain.orbit);
      stamp(warm, x + Math.cos(grain.angle) * grain.orbit * scale, y + (15 + grain.lift + Math.sin(grain.angle) * grain.orbit * 0.15) * scale, grain.size * scale + 1.5);
    }

    // The visitor's own lamp: it brightens whatever dust and cloud it passes over.
    pointer.power += ((pointer.on ? 1 : 0) - pointer.power) * Math.min(1, dt * 4);
    pointer.x += (pointer.toX - pointer.x) * Math.min(1, dt * 7);
    pointer.y += (pointer.toY - pointer.y) * Math.min(1, dt * 7);
    if (pointer.power > 0.01) {
      ctx.globalAlpha = pointer.power * 0.8;
      stamp(cool, pointer.x, pointer.y, 300);
    }
    ctx.globalAlpha = 1;
  });

  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    const box = canvas.getBoundingClientRect();
    pointer.toX = event.clientX - box.left;
    pointer.toY = event.clientY - box.top;
    if (!pointer.on && pointer.power < 0.05) { pointer.x = pointer.toX; pointer.y = pointer.toY; }
    pointer.on = true;
  };
  const onLeave = () => { pointer.on = false; };
  pointerArea.addEventListener('pointermove', onMove, { passive: true });
  pointerArea.addEventListener('pointerleave', onLeave);

  return {
    destroy: () => {
      loop.destroy();
      pointerArea.removeEventListener('pointermove', onMove);
      pointerArea.removeEventListener('pointerleave', onLeave);
    },
  };
}
