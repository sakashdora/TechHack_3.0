import * as THREE from 'three';

export interface KonarkTextureSet {
  stoneColor: THREE.CanvasTexture;
  stoneNormal: THREE.CanvasTexture;
  stoneRoughness: THREE.CanvasTexture;
  rimFaceColor: THREE.CanvasTexture;
  rimFaceNormal: THREE.CanvasTexture;
  rimFaceRoughness: THREE.CanvasTexture;
  rimTreadNormal: THREE.CanvasTexture;
  spokeCarvingColor: THREE.CanvasTexture;
  spokeCarvingNormal: THREE.CanvasTexture;
  hubColor: THREE.CanvasTexture;
  hubNormal: THREE.CanvasTexture;
  axleRosetteColor: THREE.CanvasTexture;
  axleRosetteNormal: THREE.CanvasTexture;
  medallionMaps: Array<{
    color: THREE.CanvasTexture;
    normal: THREE.CanvasTexture;
  }>;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale height canvas into a crisp tangent-space RGB Normal Map
 * using a fast 3x3 Sobel filter directly on pixel buffers (zero GC, runs in milliseconds).
 */
function heightCanvasToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.6): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;

      const tl = sample(xm, ym);
      const t = sample(x, ym);
      const tr = sample(xp, ym);
      const l = sample(xm, y);
      const r = sample(xp, y);
      const bl = sample(xm, yp);
      const b = sample(x, yp);
      const br = sample(xp, yp);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;

      let nx = -dX;
      let ny = dY;
      let nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Derives a calibrated roughness map from a height canvas:
 * recessed carved crevices become matte dusty stone (~0.92),
 * while raised carved crowns become gently hand-burnished (~0.56).
 */
function heightCanvasToRoughnessCanvas(heightCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const [outCanvas, outCtx] = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  for (let i = 0; i < src.length; i += 4) {
    const heightVal = src[i] / 255; // 0 = deep crevice, 1 = high ridge
    // Invert so crevices are rougher (238) and raised ridges are subtly burnished (148)
    const r = Math.round((0.94 - heightVal * 0.36) * 255);
    dst[i] = r;
    dst[i + 1] = r;
    dst[i + 2] = r;
    dst[i + 3] = 255;
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Fast batched khondalite sandstone grain, warm mineral strata, and dressed chisel micro-pitting.
 */
function overlayStoneGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  intensity = 0.18,
  isHeight = false,
): void {
  const rand = mulberry32(seed);

  // Subtle horizontal sedimentary sandstone strata
  ctx.fillStyle = isHeight
    ? `rgba(42, 42, 42, ${(intensity * 0.2).toFixed(3)})`
    : `rgba(74, 50, 26, ${(intensity * 0.18).toFixed(3)})`;
  for (let y = 0; y < h; y += 10) {
    if (Math.sin(y * 0.09 + seed) > 0.1) {
      ctx.fillRect(0, y, w, 3.5);
    }
  }

  // Fine sandstone mineral speckles & chisel marks (2 fixed fillStyles, zero string allocation)
  const count = Math.min(2800, Math.floor((w * h) / 190));
  const half = Math.floor(count / 2);

  ctx.fillStyle = isHeight
    ? `rgba(255,255,255,${(intensity * 0.5).toFixed(3)})`
    : `rgba(255,244,224,${(intensity * 0.44).toFixed(3)})`;
  for (let i = 0; i < half; i++) {
    const s = 1 + rand() * 2.1;
    ctx.fillRect(rand() * w, rand() * h, s, s);
  }

  ctx.fillStyle = isHeight
    ? `rgba(22,22,22,${(intensity * 0.54).toFixed(3)})`
    : `rgba(62,40,18,${(intensity * 0.48).toFixed(3)})`;
  for (let i = 0; i < half; i++) {
    const s = 1 + rand() * 2.1;
    ctx.fillRect(rand() * w, rand() * h, s, s);
  }
}

/**
 * Seamless tileable dressed khondalite sandstone albedo, tangent-space normal, and roughness maps.
 */
function buildBaseStoneTextures(anisotropy: number) {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  ctxCol.fillStyle = '#ddd0ba';
  ctxCol.fillRect(0, 0, size, size);
  ctxHgt.fillStyle = '#929292';
  ctxHgt.fillRect(0, 0, size, size);

  const rand = mulberry32(1250);
  // Subtle natural stone mineral mottling & hand-dressed chisel strokes
  for (let i = 0; i < 110; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 12 + rand() * 34;
    const ry = 7 + rand() * 22;
    const dark = rand() > 0.46;
    ctxCol.fillStyle = dark ? 'rgba(96, 68, 38, 0.075)' : 'rgba(255, 245, 228, 0.065)';
    ctxCol.beginPath();
    ctxCol.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctxCol.fill();

    ctxHgt.fillStyle = dark ? 'rgba(55, 55, 55, 0.09)' : 'rgba(215, 215, 215, 0.09)';
    ctxHgt.beginPath();
    ctxHgt.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctxHgt.fill();
  }

  // Fine diagonal stone-mason chisel dressing marks
  ctxHgt.strokeStyle = 'rgba(235, 235, 235, 0.08)';
  ctxHgt.lineWidth = 1.2;
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctxHgt.beginPath();
    ctxHgt.moveTo(x, y);
    ctxHgt.lineTo(x + 8 + rand() * 10, y + 3 + rand() * 5);
    ctxHgt.stroke();
  }

  overlayStoneGrain(ctxCol, size, size, 1251, 0.2, false);
  overlayStoneGrain(ctxHgt, size, size, 1252, 0.25, true);

  const cNorm = heightCanvasToNormalCanvas(cHgt, 2.2);
  const cRgh = heightCanvasToRoughnessCanvas(cHgt);

  return {
    stoneColor: finalizeTexture(cCol, true, anisotropy, 2, 2),
    stoneNormal: finalizeTexture(cNorm, false, anisotropy, 2, 2),
    stoneRoughness: finalizeTexture(cRgh, false, anisotropy, 2, 2),
  };
}

/**
 * Dense museum-grade Konark rim scrollwork face:
 * 36 interlocking carved stone vine-scrolls, lotus rosettes, spandrel tendrils,
 * and double-stepped beaded border fillets with full Sobel normal & roughness maps.
 */
function buildRimFaceTextures(anisotropy: number) {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  const drawPass = (ctx: CanvasRenderingContext2D, isHeight: boolean) => {
    ctx.fillStyle = isHeight ? '#5a5a5a' : '#ad9a80';
    ctx.fillRect(0, 0, size, size);

    const rOuter = size * 0.494;
    const rInner = size * 0.405;
    const rMid = (rOuter + rInner) * 0.5;
    const bandHalf = (rOuter - rInner) * 0.5;

    // Deeply carved stone recessed channel for scrollwork
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
    ctx.arc(cx, cy, rInner, 0, Math.PI * 2, true);
    ctx.fillStyle = isHeight ? '#222222' : '#745e43';
    ctx.fill();

    // Raised stepped stone rails & fine beaded inner fillets
    const drawRing = (r: number, lw: number, color: string) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.lineWidth = lw;
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    drawRing(rOuter - 4, 8, isHeight ? '#e4e4e4' : '#e4d6c0');
    drawRing(rOuter - 12, 3.5, isHeight ? '#b2b2b2' : '#c8b599');
    drawRing(rInner + 4, 8, isHeight ? '#e4e4e4' : '#e4d6c0');
    drawRing(rInner + 12, 3.5, isHeight ? '#b2b2b2' : '#c8b599');

    // Continuous sinuous vine stem weaving between all 36 medallions
    ctx.beginPath();
    for (let s = 0; s <= 288; s++) {
      const a = (s / 288) * Math.PI * 2;
      const rWave = rMid + Math.sin(a * 36) * bandHalf * 0.56;
      const px = cx + Math.cos(a) * rWave;
      const py = cy + Math.sin(a) * rWave;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = isHeight ? '#bcbcbc' : '#cebca2';
    ctx.stroke();

    const count = 36;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const mx = cx + Math.cos(angle) * rMid;
      const my = cy + Math.sin(angle) * rMid;
      const mr = bandHalf * 0.72;

      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(angle + Math.PI / 2);

      // Carved stone dish cavity
      ctx.beginPath();
      ctx.arc(0, 0, mr * 0.88, 0, Math.PI * 2);
      ctx.fillStyle = isHeight ? '#1c1c1c' : '#655037';
      ctx.fill();

      // Double-beveled interlocking vine scroll border
      ctx.beginPath();
      ctx.arc(0, 0, mr * 0.88, 0, Math.PI * 2);
      ctx.lineWidth = 7;
      ctx.strokeStyle = isHeight ? '#c8c8c8' : '#d5c4aa';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, mr * 0.86, 0, Math.PI * 2);
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = isHeight ? '#f4f4f4' : '#eae0cc';
      ctx.stroke();

      // Finely carved foliate spandrel leaves filling every gap between medallions
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(sx * mr * 0.94, sy * mr * 0.66, mr * 0.25, mr * 0.14, sx * sy * 0.5, 0, Math.PI * 2);
          ctx.fillStyle = isHeight ? '#d2d2d2' : '#d9c9b0';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(sx * mr * 0.92, sy * mr * 0.66, mr * 0.08, 0, Math.PI * 2);
          ctx.fillStyle = isHeight ? '#f2f2f2' : '#ebe0cc';
          ctx.fill();
        }
      }

      const motif = i % 3;
      if (motif === 0) {
        // 12-petal sculpted temple lotus rosette with raised midribs
        for (let p = 0; p < 12; p++) {
          ctx.save();
          ctx.rotate((p / 12) * Math.PI * 2);
          ctx.beginPath();
          ctx.ellipse(mr * 0.43, 0, mr * 0.29, mr * 0.10, 0, 0, Math.PI * 2);
          ctx.fillStyle = isHeight ? '#dcdcdc' : '#dfd0b8';
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(mr * 0.2, 0);
          ctx.lineTo(mr * 0.62, 0);
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = isHeight ? '#ffffff' : '#efe6d5';
          ctx.stroke();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, mr * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = isHeight ? '#f8f8f8' : '#ede0ca';
        ctx.fill();
      } else if (motif === 1) {
        // Double-ridged Konark coiled vine-spiral (lata-patra) with tiny foliage buds
        ctx.beginPath();
        for (let t = 0; t <= 34; t++) {
          const u = t / 34;
          const a = u * Math.PI * 3.8;
          const rad = mr * 0.68 * (1 - u * 0.84);
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (t === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineWidth = 6.2;
        ctx.lineCap = 'round';
        ctx.strokeStyle = isHeight ? '#d4d4d4' : '#dac9af';
        ctx.stroke();
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = isHeight ? '#f6f6f6' : '#eee3cf';
        ctx.stroke();

        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * mr * 0.48, Math.sin(a) * mr * 0.48, mr * 0.11, 0, Math.PI * 2);
          ctx.fillStyle = isHeight ? '#e4e4e4' : '#e3d5be';
          ctx.fill();
        }
      } else {
        // Layered 8-petal carved lotus diamond & filigree crest
        for (let p = 0; p < 8; p++) {
          ctx.save();
          ctx.rotate((p / 8) * Math.PI * 2);
          ctx.beginPath();
          ctx.moveTo(mr * 0.14, -mr * 0.11);
          ctx.quadraticCurveTo(mr * 0.56, -mr * 0.22, mr * 0.69, 0);
          ctx.quadraticCurveTo(mr * 0.56, mr * 0.22, mr * 0.14, mr * 0.11);
          ctx.closePath();
          ctx.fillStyle = isHeight ? '#dfdfdf' : '#e0d1b9';
          ctx.fill();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, mr * 0.24, 0, Math.PI * 2);
        ctx.fillStyle = isHeight ? '#f6f6f6' : '#ece0cb';
        ctx.fill();
      }

      ctx.restore();
    }

    overlayStoneGrain(ctx, size, size, isHeight ? 77 : 78, isHeight ? 0.22 : 0.18, isHeight);
  };

  drawPass(ctxCol, false);
  drawPass(ctxHgt, true);

  const cNorm = heightCanvasToNormalCanvas(cHgt, 3.0);
  const cRgh = heightCanvasToRoughnessCanvas(cHgt);

  return {
    rimFaceColor: finalizeTexture(cCol, true, anisotropy, 1, 1),
    rimFaceNormal: finalizeTexture(cNorm, false, anisotropy, 1, 1),
    rimFaceRoughness: finalizeTexture(cRgh, false, anisotropy, 1, 1),
  };
}

/**
 * Detailed normal map for the outer cylindrical tread (side edge) of the stone wheel:
 * carved circumferential stepped grooves, beaded trim bands, and 72 lotus-petal scallops.
 */
function buildRimTreadNormal(anisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const [cHgt, ctx] = makeCanvas(w, h);
  ctx.fillStyle = '#767676';
  ctx.fillRect(0, 0, w, h);

  // Deeply cut twin stone channels flanking the central lotus band
  ctx.fillStyle = '#242424';
  ctx.fillRect(0, 32, w, 20);
  ctx.fillRect(0, h - 52, w, 20);

  // Raised chamfered outer edge rails
  ctx.fillStyle = '#e0e0e0';
  ctx.fillRect(0, 10, w, 18);
  ctx.fillRect(0, h - 28, w, 18);

  // Fine carved bead chains inside the channels
  for (let i = 0; i < 96; i++) {
    const x = ((i + 0.5) / 96) * w;
    ctx.fillStyle = '#dedede';
    ctx.beginPath();
    ctx.arc(x, 42, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, h - 42, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 72 carved alternating lotus-leaf scallops wrapping the central tread
  const petals = 72;
  const step = w / petals;
  for (let i = 0; i < petals; i++) {
    const x = (i + 0.5) * step;
    ctx.beginPath();
    ctx.ellipse(x, h / 2, step * 0.38, 52, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#d8d8d8';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, h / 2, step * 0.22, 34, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#484848';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, h / 2, step * 0.11, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f2f2f2';
    ctx.fill();
  }

  overlayStoneGrain(ctx, w, h, 314, 0.22, true);
  return finalizeTexture(heightCanvasToNormalCanvas(cHgt, 2.8), false, anisotropy, 1, 1);
}

/**
 * Ornate Konark vine-scroll, chevron-diamond, and beaded border relief for the 8 major spoke shafts.
 */
function buildSpokeCarvingTextures(anisotropy: number) {
  const w = 256;
  const h = 512;
  const [cCol, ctxCol] = makeCanvas(w, h);
  const [cHgt, ctxHgt] = makeCanvas(w, h);

  const draw = (ctx: CanvasRenderingContext2D, isHeight: boolean) => {
    ctx.fillStyle = isHeight ? '#787878' : '#c6b59b';
    ctx.fillRect(0, 0, w, h);

    // Carved sunken vine-scroll channels flanking the central spine
    ctx.fillStyle = isHeight ? '#2a2a2a' : '#856f53';
    ctx.fillRect(34, 0, 50, h);
    ctx.fillRect(w - 84, 0, 50, h);

    // Central raised stepped rib
    ctx.fillStyle = isHeight ? '#cccccc' : '#d9cab2';
    ctx.fillRect(w / 2 - 24, 0, 48, h);
    ctx.fillStyle = isHeight ? '#e4e4e4' : '#e4d6bf';
    ctx.fillRect(w / 2 - 14, 0, 28, h);

    // Repeating sculpted Konark diamonds, chevron notches & interlocking side scrolls
    for (let y = 14; y < h; y += 28) {
      // Central beveled lotus diamond
      ctx.fillStyle = isHeight ? '#f4f4f4' : '#ebe0cc';
      ctx.beginPath();
      ctx.moveTo(w / 2, y - 10);
      ctx.lineTo(w / 2 + 14, y);
      ctx.lineTo(w / 2, y + 10);
      ctx.lineTo(w / 2 - 14, y);
      ctx.closePath();
      ctx.fill();

      // Side channel carved foliate scrolls & tiny buds
      for (const sx of [59, w - 59]) {
        ctx.strokeStyle = isHeight ? '#dcdcdc' : '#dfd0b8';
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.arc(sx, y, 11.5, 0, Math.PI * 1.65);
        ctx.stroke();

        ctx.fillStyle = isHeight ? '#f0f0f0' : '#e8dac4';
        ctx.beginPath();
        ctx.arc(sx, y, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer border carved pearl beads
      for (const bx of [15, w - 15]) {
        ctx.fillStyle = isHeight ? '#ebebeb' : '#e6d8c2';
        ctx.beginPath();
        ctx.arc(bx, y, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    overlayStoneGrain(ctx, w, h, isHeight ? 501 : 502, 0.18, isHeight);
  };

  draw(ctxCol, false);
  draw(ctxHgt, true);

  return {
    spokeCarvingColor: finalizeTexture(cCol, true, anisotropy, 1, 2),
    spokeCarvingNormal: finalizeTexture(heightCanvasToNormalCanvas(cHgt, 2.9), false, anisotropy, 1, 2),
  };
}

/**
 * Double-tiered carved lotus hub collar & high-relief Surya axle rosette with Sobel normal maps.
 */
function buildHubAndAxleTextures(anisotropy: number) {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;

  const [cHubCol, ctxHubCol] = makeCanvas(size, size);
  const [cHubHgt, ctxHubHgt] = makeCanvas(size, size);
  const [cAxCol, ctxAxCol] = makeCanvas(size, size);
  const [cAxHgt, ctxAxHgt] = makeCanvas(size, size);

  const drawHub = (ctx: CanvasRenderingContext2D, isHeight: boolean) => {
    ctx.fillStyle = isHeight ? '#363636' : '#8a7456';
    ctx.fillRect(0, 0, size, size);

    // Outer 24 sculpted lotus petals with beveled midribs
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);

      ctx.beginPath();
      ctx.moveTo(size * 0.22, -16);
      ctx.quadraticCurveTo(size * 0.43, -21, size * 0.48, 0);
      ctx.quadraticCurveTo(size * 0.43, 21, size * 0.22, 16);
      ctx.closePath();
      ctx.fillStyle = isHeight ? '#d8d8d8' : '#ded0b9';
      ctx.fill();
      ctx.strokeStyle = isHeight ? '#242424' : '#6d583e';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(size * 0.25, 0);
      ctx.lineTo(size * 0.44, 0);
      ctx.strokeStyle = isHeight ? '#f8f8f8' : '#efe6d4';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Inner offset 24 carved lotus petal collar (authentic Konark padma double-lotus)
    for (let i = 0; i < 24; i++) {
      const a = ((i + 0.5) / 24) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(size * 0.16, -9);
      ctx.quadraticCurveTo(size * 0.28, -12, size * 0.32, 0);
      ctx.quadraticCurveTo(size * 0.28, 12, size * 0.16, 9);
      ctx.closePath();
      ctx.fillStyle = isHeight ? '#e8e8e8' : '#e6d8c1';
      ctx.fill();
      ctx.restore();
    }

    // Inner beaded collar ring
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.23, 0, Math.PI * 2);
    ctx.lineWidth = 10;
    ctx.strokeStyle = isHeight ? '#d0d0d0' : '#d5c5ac';
    ctx.stroke();

    overlayStoneGrain(ctx, size, size, isHeight ? 611 : 612, 0.18, isHeight);
  };

  const drawAxle = (ctx: CanvasRenderingContext2D, isHeight: boolean) => {
    ctx.fillStyle = isHeight ? '#2c2c2c' : '#7b664b';
    ctx.fillRect(0, 0, size, size);

    // Outer stepped carved border
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.455, 0, Math.PI * 2);
    ctx.lineWidth = 18;
    ctx.strokeStyle = isHeight ? '#e4e4e4' : '#e2d4bd';
    ctx.stroke();

    // 24 carved inner pearl studs
    for (let b = 0; b < 24; b++) {
      const a = (b / 24) * Math.PI * 2;
      ctx.fillStyle = isHeight ? '#f4f4f4' : '#eae0cc';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * size * 0.39, cy + Math.sin(a) * size * 0.39, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Double-layered 16-petal Surya rosette with central ribs
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(size * 0.08, -11);
      ctx.quadraticCurveTo(size * 0.27, -16, size * 0.35, 0);
      ctx.quadraticCurveTo(size * 0.27, 16, size * 0.08, 11);
      ctx.closePath();
      ctx.fillStyle = isHeight ? '#dfdfdf' : '#dfd0b8';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(size * 0.12, 0);
      ctx.lineTo(size * 0.32, 0);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = isHeight ? '#ffffff' : '#f2e9d8';
      ctx.stroke();
      ctx.restore();
    }

    // Central high-relief lotus seedpod medallion
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.15, 0, Math.PI * 2);
    ctx.fillStyle = isHeight ? '#f6f6f6' : '#ebe0cb';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.095, 0, Math.PI * 2);
    ctx.strokeStyle = isHeight ? '#444444' : '#735e43';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    overlayStoneGrain(ctx, size, size, isHeight ? 701 : 702, 0.2, isHeight);
  };

  drawHub(ctxHubCol, false);
  drawHub(ctxHubHgt, true);
  drawAxle(ctxAxCol, false);
  drawAxle(ctxAxHgt, true);

  return {
    hubColor: finalizeTexture(cHubCol, true, anisotropy),
    hubNormal: finalizeTexture(heightCanvasToNormalCanvas(cHubHgt, 3.0), false, anisotropy),
    axleRosetteColor: finalizeTexture(cAxCol, true, anisotropy),
    axleRosetteNormal: finalizeTexture(heightCanvasToNormalCanvas(cAxHgt, 3.1), false, anisotropy),
  };
}

/**
 * 8 richly sculpted monochrome khondalite bas-relief circular medallions for the 8 major spokes,
 * complete with temple torana arches, lotus thrones, and Sobel normal-mapped chiseled relief depth.
 */
function buildSpokeMedallionTextures(anisotropy: number) {
  const size = 256;
  const cx = size / 2;
  const cy = size / 2;
  const maps: Array<{ color: THREE.CanvasTexture; normal: THREE.CanvasTexture }> = [];

  for (let idx = 0; idx < 8; idx++) {
    const [cCol, ctxCol] = makeCanvas(size, size);
    const [cHgt, ctxHgt] = makeCanvas(size, size);

    const draw = (ctx: CanvasRenderingContext2D, isHeight: boolean) => {
      // Softly concave carved stone niche
      const bgGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.48);
      if (isHeight) {
        bgGrad.addColorStop(0, '#404040');
        bgGrad.addColorStop(0.75, '#262626');
        bgGrad.addColorStop(1, '#181818');
      } else {
        bgGrad.addColorStop(0, '#8d7657');
        bgGrad.addColorStop(0.75, '#705b40');
        bgGrad.addColorStop(1, '#54412b');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, size, size);

      const hi = isHeight ? '#f2f2f2' : '#e8dac4';
      const mid = isHeight ? '#c6c6c6' : '#d2c2a8';
      const sub = isHeight ? '#969696' : '#b4a083';

      // Beaded temple-niche framing border
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.43, 0, Math.PI * 2);
      ctx.lineWidth = 7.5;
      ctx.strokeStyle = mid;
      ctx.stroke();

      for (let b = 0; b < 24; b++) {
        const a = (b / 24) * Math.PI * 2;
        ctx.fillStyle = hi;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * size * 0.43, cy + Math.sin(a) * size * 0.43, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Carved radial temple-niche foliation behind central sculpture
      for (let p = 0; p < 14; p++) {
        const a = (p / 14) * Math.PI * 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(size * 0.305, 0, size * 0.085, size * 0.032, 0, 0, Math.PI * 2);
        ctx.fillStyle = sub;
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(cx, cy);

      // Sculpted lotus throne base at bottom of medallion
      ctx.fillStyle = mid;
      ctx.beginPath();
      ctx.ellipse(0, 56, 54, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let lp = -3; lp <= 3; lp++) {
        ctx.fillStyle = hi;
        ctx.beginPath();
        ctx.ellipse(lp * 14, 54, 7.5, 11.5, lp * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = hi;
      ctx.strokeStyle = hi;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (idx % 2 === 0) {
        // Architectural Surya-mandala / enthroned temple deity under sculpted torana arch
        ctx.lineWidth = 6.5;
        ctx.strokeStyle = mid;
        ctx.beginPath();
        ctx.arc(0, -10, 56, Math.PI * 1.04, Math.PI * 1.96);
        ctx.stroke();

        // Kirita-mukuta tiered temple crown
        ctx.fillStyle = hi;
        ctx.beginPath();
        ctx.moveTo(-15, -36);
        ctx.lineTo(0, -68);
        ctx.lineTo(15, -36);
        ctx.closePath();
        ctx.fill();

        // Head + jeweled collar + sculpted torso
        ctx.beginPath();
        ctx.arc(0, -28, 15.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, 2, 24, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = mid;
        ctx.beginPath();
        ctx.ellipse(0, 30, 35, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        // Twin lotus stalks held aloft
        ctx.strokeStyle = hi;
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.quadraticCurveTo(-48, -8, -43, -34);
        ctx.moveTo(22, 0);
        ctx.quadraticCurveTo(48, -8, 43, -34);
        ctx.stroke();

        for (const sx of [-43, 43]) {
          ctx.beginPath();
          ctx.arc(sx, -38, 11.5, 0, Math.PI * 2);
          ctx.fillStyle = hi;
          ctx.fill();
        }
      } else {
        // Sculpted celestial dancer / floral scroll & Konark royal chariot relief
        for (let k = 0; k < 8; k++) {
          ctx.save();
          ctx.rotate((k / 8) * Math.PI * 2);
          ctx.beginPath();
          ctx.moveTo(18, -8);
          ctx.quadraticCurveTo(43, -23, 56, -4);
          ctx.quadraticCurveTo(45, 15, 18, 8);
          ctx.closePath();
          ctx.fillStyle = k % 2 === 0 ? mid : sub;
          ctx.fill();
          ctx.restore();
        }

        ctx.fillStyle = hi;
        ctx.beginPath();
        ctx.arc(0, -34, 14.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, -2, 21, 26, 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 9.5;
        ctx.beginPath();
        ctx.moveTo(-16, -12);
        ctx.quadraticCurveTo(-43, -26, -35, -45);
        ctx.moveTo(16, -12);
        ctx.quadraticCurveTo(45, -4, 39, -28);
        ctx.moveTo(-10, 18);
        ctx.quadraticCurveTo(-30, 34, -18, 46);
        ctx.moveTo(10, 18);
        ctx.quadraticCurveTo(30, 32, 20, 46);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 14, 11.5, 0, Math.PI * 2);
        ctx.fillStyle = hi;
        ctx.fill();
      }

      ctx.restore();
      overlayStoneGrain(ctx, size, size, isHeight ? 900 + idx : 920 + idx, 0.22, isHeight);
    };

    draw(ctxCol, false);
    draw(ctxHgt, true);

    maps.push({
      color: finalizeTexture(cCol, true, anisotropy),
      normal: finalizeTexture(heightCanvasToNormalCanvas(cHgt, 3.2), false, anisotropy),
    });
  }

  return maps;
}

export function createKonarkTextureSet(anisotropy: number): KonarkTextureSet {
  const base = buildBaseStoneTextures(anisotropy);
  const rim = buildRimFaceTextures(anisotropy);
  const rimTreadNormal = buildRimTreadNormal(anisotropy);
  const spoke = buildSpokeCarvingTextures(anisotropy);
  const hubAxle = buildHubAndAxleTextures(anisotropy);
  const medallionMaps = buildSpokeMedallionTextures(anisotropy);

  const allTextures: THREE.Texture[] = [
    base.stoneColor,
    base.stoneNormal,
    base.stoneRoughness,
    rim.rimFaceColor,
    rim.rimFaceNormal,
    rim.rimFaceRoughness,
    rimTreadNormal,
    spoke.spokeCarvingColor,
    spoke.spokeCarvingNormal,
    hubAxle.hubColor,
    hubAxle.hubNormal,
    hubAxle.axleRosetteColor,
    hubAxle.axleRosetteNormal,
    ...medallionMaps.flatMap((m) => [m.color, m.normal]),
  ];

  return {
    ...base,
    ...rim,
    rimTreadNormal,
    ...spoke,
    ...hubAxle,
    medallionMaps,
    dispose: () => {
      for (const tex of allTextures) {
        tex.dispose();
      }
    },
  };
}
