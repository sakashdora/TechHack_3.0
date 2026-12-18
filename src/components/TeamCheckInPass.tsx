import { Download, ScanLine } from 'lucide-react';
import { useEffect, useState } from 'react';

export function TeamCheckInPass({ teamCode, leaderPhone }: { teamCode: string; leaderPhone: string }) {
  const [qrUrl, setQrUrl] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    setQrUrl('');
    setError('');
    void (async () => {
      try {
        const response = await fetch('/api/registrations/check-in-pass', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ teamCode, leaderPhone }),
          signal: controller.signal,
        });
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.error || 'The check-in QR is unavailable. Please try again.');
        }
        const png = await response.blob();
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(png);
        setQrUrl(objectUrl);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Unable to load the check-in QR.');
        }
      }
    })();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [teamCode, leaderPhone, attempt]);

  return (
    <section
      aria-labelledby="team-check-in"
      className="mt-6 grid grid-cols-1 items-center gap-5 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:p-6 print:bg-white"
    >
      <div>
        <div className="mb-3 inline-flex rounded-md border border-slate-200 bg-white p-2 text-slate-700 print:hidden">
          <ScanLine className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 id="team-check-in" className="text-lg font-bold text-slate-900">
          Team check-in pass
        </h3>
        <p className="mt-1 max-w-xs text-sm text-slate-600">
          Show this QR and each participant’s college photo ID at campus check-in.
        </p>
        {qrUrl && (
          <a
            href={qrUrl}
            download={`${teamCode}-check-in.png`}
            className="no-print mt-4 inline-flex min-h-10 items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Download QR
          </a>
        )}
        {error && (
          <div className="no-print mt-4 text-sm text-red-700">
            <p role="alert">{error}</p>
            <button
              type="button"
              onClick={() => setAttempt((current) => current + 1)}
              className="mt-2 font-semibold underline underline-offset-4"
            >
              Try again
            </button>
          </div>
        )}
      </div>
      {qrUrl ? (
        <img
          src={qrUrl}
          alt="Team check-in QR code"
          width="280"
          height="280"
          className="mx-auto h-auto w-full max-w-[260px] rounded-md border border-slate-200 bg-white p-2 [image-rendering:pixelated]"
        />
      ) : (
        !error && (
          <div
            className="flex aspect-square w-full max-w-[260px] items-center justify-center justify-self-center rounded-md border border-slate-200 bg-white text-sm text-slate-500"
            role="status"
          >
            Preparing QR…
          </div>
        )
      )}
    </section>
  );
}
