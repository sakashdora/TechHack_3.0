import QRCode from 'qrcode';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';

const decodeQr = jsQR as unknown as typeof import('jsqr').default;
const scale = 10;
const margin = 4;
const options = { margin, scale, color: { dark: '#0f172a', light: '#ffffff' } };

function addCenterLogo(qr: PNG, logo: PNG, tileSize: number) {
  const tileStart = (qr.width - tileSize) / 2;
  const logoWidth = tileSize - 2 * scale;
  const logoHeight = Math.round(logo.height * logoWidth / logo.width);
  const logoTop = Math.floor((qr.height - logoHeight) / 2);
  const logoLeft = tileStart + scale;

  for (let y = tileStart; y < tileStart + tileSize; y++) {
    const start = (y * qr.width + tileStart) * 4;
    qr.data.fill(255, start, start + tileSize * 4);
  }

  for (let y = 0; y < logoHeight; y++) {
    for (let x = 0; x < logoWidth; x++) {
      const source = (Math.floor(y * logo.height / logoHeight) * logo.width + Math.floor(x * logo.width / logoWidth)) * 4;
      const target = ((logoTop + y) * qr.width + logoLeft + x) * 4;
      const alpha = logo.data[source + 3] / 255;
      for (let channel = 0; channel < 3; channel++) {
        qr.data[target + channel] = Math.round(logo.data[source + channel] * alpha + 255 * (1 - alpha));
      }
    }
  }
}

function readsAtEmailSize(qr: PNG, encoded: string): boolean {
  const size = 256;
  const pixels = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const source = (Math.floor((y + 0.5) * qr.height / size) * qr.width + Math.floor((x + 0.5) * qr.width / size)) * 4;
      pixels.set(qr.data.subarray(source, source + 4), (y * size + x) * 4);
    }
  }
  return decodeQr(pixels, size, size, { inversionAttempts: 'dontInvert' })?.data === encoded;
}

export async function renderBrandedQr(encoded: string, errorCorrectionLevel: 'H' | 'M', logo?: Buffer): Promise<Buffer> {
  if (logo) {
    const mark = PNG.sync.read(logo);
    let fallback: Buffer | undefined;
    // Try H first for maximum logo headroom; fall back to Q when fewer modules improve small-size legibility.
    for (const level of ['H', 'Q'] as const) {
      const original = await QRCode.toBuffer(encoded, { ...options, errorCorrectionLevel: level });
      if (level === 'H') fallback = original;
      for (const coverage of [0.17, 0.12]) {
        const qr = PNG.sync.read(original);
        const modules = qr.width / scale - 2 * margin;
        // An odd tile width keeps both edges aligned to the centered symbol's module grid.
        const tileModules = Math.max(5, Math.floor(modules * coverage) | 1);
        addCenterLogo(qr, mark, tileModules * scale);
        if (readsAtEmailSize(qr, encoded)) return PNG.sync.write(qr);
      }
    }
    if (errorCorrectionLevel === 'H' && fallback) return fallback;
  }
  return QRCode.toBuffer(encoded, { ...options, errorCorrectionLevel });
}
