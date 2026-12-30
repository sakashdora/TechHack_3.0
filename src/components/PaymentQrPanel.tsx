import { QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import type { CampusEvent } from '../lib/defaultEvents';
import type { FeeBreakdown } from '../lib/hackathonRules';

interface PaymentQrPanelProps {
  event: CampusEvent;
  feeSummary: FeeBreakdown;
  upiIntentUri: string;
  className?: string;
}

export function PaymentQrPanel({ event, feeSummary, upiIntentUri, className = '' }: PaymentQrPanelProps) {
  const [failedQrUrl, setFailedQrUrl] = useState('');
  const qrLoadFailed = Boolean(event.qrImageUrl) && failedQrUrl === event.qrImageUrl;
  const showStaticQr = Boolean(event.qrImageUrl) && !qrLoadFailed;
  const [copied, setCopied] = useState(false);

  async function saveQrImage() {
    try {
      const response = await fetch(event.qrImageUrl);
      if (!response.ok) throw new Error('QR unavailable');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const ext = blob.type.includes('png') ? 'png' : blob.type.includes('webp') ? 'webp' : 'jpg';
      link.href = url;
      link.download = `${event.slug}-upi-qr.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      window.open(event.qrImageUrl, '_blank', 'noopener');
    }
  }

  async function copyVpa() {
    try {
      await navigator.clipboard.writeText(event.upiVpa);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const vpaLine = event.upiVpa ? (
    <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
      <span className="font-mono text-xs break-all text-slate-600">UPI ID: {event.upiVpa}</span>
      <button
        type="button"
        onClick={copyVpa}
        className="rounded-sm border border-slate-300 px-2 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  ) : null;

  return (
    <div className={`min-w-0 rounded-xl border border-slate-200 bg-white p-5 ${className}`}>
      <h2 className="text-lg font-bold text-slate-900">Scan Official College QR</h2>
      <p className="mt-1 text-xs text-slate-600">
        Pay exact amount{' '}
        <strong className="font-mono text-slate-900 tabular-nums">₹{feeSummary.totalFee}</strong> using any UPI app
        (GPay, PhonePe, Paytm, BHIM).
      </p>

      {upiIntentUri && (
        <a
          href={upiIntentUri}
          className="mt-4 inline-flex w-full items-center justify-center rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 sm:hidden"
        >
          Pay ₹{feeSummary.totalFee} in UPI App
        </a>
      )}

      <div className="mt-4 flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-4 text-slate-900">
        {showStaticQr ? (
          <>
            <a href={event.qrImageUrl} target="_blank" rel="noreferrer" title="Open QR at full size" className="block w-full">
              <img
                src={event.qrImageUrl}
                alt={`Official UPI QR for ${event.title}`}
                referrerPolicy="no-referrer"
                onError={() => setFailedQrUrl(event.qrImageUrl)}
                className="mx-auto h-auto max-h-[24rem] w-full max-w-[16rem] rounded-sm object-contain"
              />
            </a>
            {vpaLine}
            <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-700">
              <a href={event.qrImageUrl} target="_blank" rel="noreferrer" className="underline hover:text-slate-900">
                View full size
              </a>
              <button type="button" onClick={saveQrImage} className="font-semibold underline hover:text-slate-900">
                Save QR image
              </button>
            </div>
            <p className="mt-2 max-w-xs text-center text-xs text-slate-500">
              Paying from this phone? Save the QR, then choose “Scan from gallery” in your UPI app.
            </p>
          </>
        ) : upiIntentUri ? (
          <>
            <div className="rounded-lg bg-white p-3">
              <QRCodeSVG value={upiIntentUri} size={192} className="h-auto max-w-full" />
            </div>
            {vpaLine}
          </>
        ) : (
          <div className="flex flex-col items-center py-8 text-center">
            <QrCode className="h-14 w-14 text-slate-400" aria-hidden="true" />
            <p className="mt-3 text-xs font-semibold text-slate-800">
              {qrLoadFailed ? 'Official QR Could Not Be Loaded' : 'Payment Details Coming Soon'}
            </p>
            <p className="mt-1 max-w-xs text-xs text-slate-500">
              {qrLoadFailed
                ? 'Refresh the page to try again, or contact the organizing desk.'
                : 'The official payment QR has not been published yet. Please check back shortly.'}
            </p>
          </div>
        )}
      </div>

      {upiIntentUri && (
        <>
          <a
            href={upiIntentUri}
            className="mt-4 hidden w-full items-center justify-center rounded-md border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 sm:inline-flex"
          >
            Open in UPI App (₹{feeSummary.totalFee})
          </a>
          <p className="mt-1.5 text-center text-xs text-slate-500">
            Opens your UPI app with the amount filled in. If it declines, save the QR and scan from gallery.
          </p>
        </>
      )}

      <p className="mt-3 text-xs leading-relaxed text-slate-500">
        After paying, note the 12-digit UTR / UPI Reference from your receipt and take a screenshot showing both the
        amount and UTR.
      </p>

      <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <div className="flex justify-between">
          <span>Base Team Fee</span>
          <span className="font-mono tabular-nums">₹{feeSummary.baseFee}</span>
        </div>
        {feeSummary.lunchCount > 0 && <div className="flex justify-between">
          <span>Team lunch · {feeSummary.lunchCount} meals</span>
          <span className="font-mono tabular-nums">₹{feeSummary.lunchTotal}</span>
        </div>}
        <div className="flex justify-between border-t border-slate-100 pt-2 font-semibold text-slate-900">
          <span>Total Exact Payment</span>
          <span className="font-mono tabular-nums">₹{feeSummary.totalFee}</span>
        </div>
      </div>
    </div>
  );
}
