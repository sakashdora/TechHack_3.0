import QRCode from 'qrcode';

const scale = 10;

export async function renderBrandedQr(encoded: string, errorCorrectionLevel: 'H' | 'M'): Promise<Buffer> {
  return QRCode.toBuffer(encoded, {
    errorCorrectionLevel,
    margin: 4,
    scale,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
}
