import { CheckCircle2 } from 'lucide-react';
import type { DigitStatus } from '../lib/numericInput';

const TONE_CLASS = {
  idle: 'text-slate-500',
  progress: 'text-amber-700',
  error: 'text-red-600',
  ok: 'text-emerald-700',
} as const;

export function DigitHint({ id, status }: { id: string; status: DigitStatus }) {
  return (
    <p
      id={id}
      role="status"
      aria-live="polite"
      className={`mt-1 flex items-center gap-1.5 text-[11px] leading-snug ${TONE_CLASS[status.tone]}`}
    >
      {status.tone === 'ok' && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{status.message}</span>
    </p>
  );
}
