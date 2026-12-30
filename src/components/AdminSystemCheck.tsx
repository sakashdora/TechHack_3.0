import { useCallback, useEffect, useRef, useState } from 'react';
import type { SystemCheck, SystemReport } from '../lib/announcements';
import type { CampusEvent } from '../lib/defaultEvents';
import type { StatementMode } from '../lib/statementRelease';
import type { AdminFetch } from './AdminAnnouncements';

/** Opens the same public addresses a visitor's browser uses, without the admin session. */
async function visitorChecks(report: SystemReport | null): Promise<SystemCheck[]> {
  const attempt = async (id: string, label: string, job: () => Promise<Pick<SystemCheck, 'status' | 'detail'>>): Promise<SystemCheck> => {
    try {
      return { id, label, ...(await job()) };
    } catch {
      return { id, label, status: 'fail', detail: 'Visitors cannot load this right now.' };
    }
  };
  const load = async (url: string) => {
    const res = await fetch(url, { cache: 'no-store', credentials: 'omit' });
    if (!res.ok) throw new Error(String(res.status));
    return res.json();
  };
  return Promise.all([
    attempt('visitor-tracks', 'Registration on the website', async () => {
      const { events } = (await load('/api/events')) as { events: CampusEvent[] };
      return {
        status: events.length ? 'ok' : 'fail',
        detail: events.map((e) => `${e.trackTitle}: ${!e.isOpen ? 'closed' : e.registrationFull ? 'full' : 'open'}`).join(' · ') || 'No tracks are shown.',
      };
    }),
    attempt('visitor-statements', 'Statement PDF', async () => {
      const res = await fetch('/docs/srusti-techhack-3-problem-statements.pdf', { redirect: 'manual', cache: 'no-store', credentials: 'omit' });
      const open = res.ok && (res.headers.get('content-type') || '').includes('pdf');
      void res.body?.cancel();
      if (report && open !== report.statementsReleased) return { status: 'fail', detail: `The PDF is ${open ? 'open' : 'closed'}, which does not match the setting.` };
      return { status: 'ok', detail: open ? 'Visitors can open the PDF.' : 'Closed to visitors.' };
    }),
    attempt('visitor-announcements', 'Announcements on the website', async () => {
      const { announcements } = await load('/api/announcements');
      return { status: 'ok', detail: announcements.length ? `${announcements.length} shown to visitors.` : 'None published, so the section is hidden.' };
    }),
  ]);
}

const TONE = { ok: ['Working', 'text-emerald-700'], warn: ['Needs attention', 'text-amber-800'], fail: ['Not working', 'text-red-700'] } as const;

export function AdminSystemCheck({ request }: { request: AdminFetch }) {
  const [report, setReport] = useState<SystemReport | null>(null);
  const [visitor, setVisitor] = useState<SystemCheck[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const requestRef = useRef(request);
  requestRef.current = request;
  const running = useRef(false);

  const check = useCallback(async (fresh: boolean) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    let next: SystemReport | null = null;
    try {
      next = (await (await requestRef.current(`/api/admin/system-check${fresh ? '?fresh=1' : ''}`)).json()) as SystemReport;
      setReport(next);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The server did not answer.');
    }
    setVisitor(await visitorChecks(next));
    running.current = false;
    setBusy(false);
  }, []);

  useEffect(() => {
    void check(false);
    const timer = window.setInterval(() => document.visibilityState === 'visible' && void check(false), 30_000);
    return () => window.clearInterval(timer);
  }, [check]);

  const all = [...(report?.checks ?? []), ...visitor];
  const failing = all.filter((c) => c.status === 'fail').length + (error ? 1 : 0);
  const warning = all.filter((c) => c.status === 'warn').length;

  return (
    <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 role="status" className={`text-lg font-bold ${failing ? 'text-red-700' : 'text-slate-900'}`}>
            {!all.length && !error ? 'Checking…' : failing ? `${failing} not working` : warning ? `Working, ${warning} to look at` : 'Everything checked is working'}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {report ? `Last checked ${new Date(report.checkedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST. ` : ''}
            Repeats every 30 seconds while this tab is open. No email is sent.
          </p>
        </div>
        <button type="button" disabled={busy} onClick={() => void check(true)} className="min-h-10 rounded-md bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50">
          {busy ? 'Checking…' : 'Check now'}
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">Server check failed: {error}</p>}
      {([['Server', report?.checks ?? []], ['Website as visitors see it', visitor]] as const).map(([title, checks]) => checks.length > 0 && (
        <div key={title} className="mt-5">
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          <ul className="mt-1 divide-y divide-slate-200">
            {checks.map((c) => (
              <li key={c.id} className="grid gap-x-4 gap-y-0.5 py-2.5 text-sm sm:grid-cols-[13rem_9rem_minmax(0,1fr)]">
                <span className="font-semibold text-slate-900">{c.label}</span>
                <span className={`font-semibold ${TONE[c.status][1]}`}>{TONE[c.status][0]}</span>
                <span className="min-w-0 break-words text-slate-600">{c.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

const MODES: Array<{ key: StatementMode; label: string; hint: string }> = [
  { key: 'auto', label: 'Open by date', hint: 'Opens by itself at the pre-event workshop on 29 January 2027.' },
  { key: 'released', label: 'Unlock now', hint: 'Everyone can read the full statements and open the PDF.' },
  { key: 'locked', label: 'Keep locked', hint: 'Stays hidden even after the release date.' },
];

export function AdminStatementControl({ request, onChanged, onAnnounce }: {
  request: AdminFetch; onChanged: () => void; onAnnounce: () => void;
}) {
  const [state, setState] = useState<{ mode: StatementMode; released: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const requestRef = useRef(request);
  requestRef.current = request;

  useEffect(() => {
    let active = true;
    requestRef.current('/api/admin/statements')
      .then((res) => res.json())
      .then((json) => active && setState(json))
      .catch((err) => active && setNotice(err instanceof Error ? err.message : 'The setting could not be read.'));
    return () => { active = false; };
  }, []);

  async function choose(mode: StatementMode) {
    if (saving || !state || state.mode === mode) return;
    if (mode === 'released' && !state.released && !window.confirm('Unlock both problem statements for everyone now? You can lock them again, but anyone who has already read or downloaded them keeps them.')) return;
    setSaving(true);
    setNotice('');
    try {
      const res = await requestRef.current('/api/admin/statements', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode }),
      });
      const next = (await res.json()) as { mode: StatementMode; released: boolean };
      setState(next);
      const live = await fetch('/api/events', { cache: 'no-store', credentials: 'omit' }).then((r) => r.json()).catch(() => null) as { events?: CampusEvent[] } | null;
      const builtIn = live?.events?.filter((e) => e.slug === 'genbridge' || e.slug === 'heritagepulse') ?? [];
      const matches = builtIn.length > 0 && builtIn.every((e) => Boolean(e.statementLocked) !== next.released);
      setNotice(matches ? `Saved. Checked on the website: statements are ${next.released ? 'unlocked' : 'locked'}.` : 'Saved, but the website check did not match. Open System check.');
      onChanged();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'The setting was not saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5" aria-labelledby="statement-control">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="statement-control" className="text-base font-bold text-slate-900">
          Problem statements {state && <span className={state.released ? 'text-emerald-700' : 'text-amber-800'}>· {state.released ? 'Unlocked' : 'Locked'}</span>}
        </h2>
        {state?.released && <button type="button" onClick={onAnnounce} className="min-h-10 rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50">Announce to teams</button>}
      </div>
      <fieldset disabled={saving || !state} className="mt-3 grid gap-2 md:grid-cols-3">
        <legend className="sr-only">When problem statements open</legend>
        {MODES.map((m) => (
          <label key={m.key} className={`flex cursor-pointer items-start gap-2.5 rounded-sm border p-3 ${state?.mode === m.key ? 'border-slate-900' : 'border-slate-200'}`}>
            <input type="radio" name="statement-mode" checked={state?.mode === m.key} onChange={() => void choose(m.key)} className="mt-1" />
            <span className="text-sm font-semibold text-slate-900">{m.label}<span className="mt-0.5 block text-xs font-normal text-slate-600">{m.hint}</span></span>
          </label>
        ))}
      </fieldset>
      {notice && <p role="status" className="mt-3 text-xs font-medium text-slate-800">{notice}</p>}
    </section>
  );
}
