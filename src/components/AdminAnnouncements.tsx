import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AUDIENCES, MAX_ANNOUNCEMENT_MESSAGE, MAX_ANNOUNCEMENT_TITLE,
  type Announcement, type AnnouncementInput, type AudienceKey, type DeliveryRow,
} from '../lib/announcements';
import type { CampusEvent } from '../lib/defaultEvents';
import { AnnouncementList } from './Announcements';

export type AdminFetch = (url: string, init?: RequestInit) => Promise<Response>;

const EMPTY: AnnouncementInput = {
  title: '', message: '', audience: 'active', track: 'all', recipients: 'leaders', sendEmail: true, showOnSite: true,
};
const btn = 'min-h-10 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50';
const primary = 'min-h-10 rounded-md bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50';
const field = 'mt-1 min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';

interface Preview { subject: string; from: string; html: string; recipients: Array<{ email: string; teamCode: string }> }

export function AdminAnnouncements({ request, events, smtpConfigured, draft }: {
  request: AdminFetch;
  events: CampusEvent[];
  smtpConfigured: boolean;
  draft: Partial<AnnouncementInput> | null;
}) {
  const [form, setForm] = useState<AnnouncementInput>({ ...EMPTY, sendEmail: smtpConfigured, ...draft });
  const [preview, setPreview] = useState<Preview | null>(null);
  const [items, setItems] = useState<Announcement[] | null>(null);
  const [details, setDetails] = useState<{ id: string; rows: DeliveryRow[] } | null>(null);
  const [testEmail, setTestEmail] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const alive = useRef(true);
  const requestRef = useRef(request);
  requestRef.current = request;

  const call = useCallback(async (url: string, body?: unknown, method = body === undefined ? 'GET' : 'POST') => {
    const res = await requestRef.current(url, {
      method,
      ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
    return res.json();
  }, []);
  const fail = (error: unknown) =>
    alive.current && setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Something went wrong. Please try again.' });

  const load = useCallback(async () => {
    try {
      const json = await call('/api/admin/announcements');
      if (alive.current) setItems(json.announcements);
    } catch (error) {
      fail(error);
    }
  }, [call]);

  useEffect(() => {
    alive.current = true;
    void load();
    return () => { alive.current = false; };
  }, [load]);

  function change(patch: Partial<AnnouncementInput>) {
    setForm((current) => ({ ...current, ...patch }));
    setPreview(null);
  }

  async function act(name: string, job: () => Promise<void>) {
    if (busy) return;
    setBusy(name);
    setNotice(null);
    try {
      await job();
    } catch (error) {
      fail(error);
    } finally {
      if (alive.current) setBusy('');
    }
  }

  /** Sends in small batches so a slow mail server never times the request out. */
  async function deliver(start: Announcement, retryFailed: boolean) {
    let current = start;
    let retry = retryFailed;
    while (alive.current && (retry || current.counts.pending > 0)) {
      const before = current.counts.pending;
      current = (await call(`/api/admin/announcements/${start.id}/send`, { retryFailed: retry })).announcement;
      if (!alive.current) return;
      const latest = current;
      setItems((list) => (list ?? []).map((a) => (a.id === latest.id ? latest : a)));
      if (!retry && current.counts.pending >= before) break;
      retry = false;
    }
    if (!alive.current) return;
    const { sent, failed } = current.counts;
    setNotice({
      tone: failed ? 'error' : 'ok',
      text: `“${current.title}”: ${sent} email(s) accepted by the mail server${failed ? `, ${failed} failed. Open details for the reason, then retry.` : '.'}`,
    });
    if (details?.id === start.id) await showDetails(start.id);
  }

  async function showDetails(id: string) {
    const json = await call(`/api/admin/announcements/${id}/deliveries`);
    if (alive.current) setDetails({ id, rows: json.deliveries });
  }

  const publish = () =>
    act('publish', async () => {
      if (!preview) return;
      const where = [form.showOnSite && 'show it on the website', form.sendEmail && `email ${preview.recipients.length} address(es)`].filter(Boolean).join(' and ');
      if (!window.confirm(`Publish “${form.title.trim()}”? This will ${where}. Emails cannot be taken back.`)) return;
      const { announcement } = await call('/api/admin/announcements', form);
      setForm({ ...EMPTY, sendEmail: smtpConfigured });
      setPreview(null);
      await load();
      if (announcement.sendEmail) await deliver(announcement, false);
      else setNotice({ tone: 'ok', text: `“${announcement.title}” is now on the website.` });
    });

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <form
        className="min-w-0 rounded-lg border border-slate-200 bg-white p-5"
        onSubmit={(e) => {
          e.preventDefault();
          void act('preview', async () => setPreview(await call('/api/admin/announcements/preview', form)));
        }}
      >
        <h2 className="text-base font-bold text-slate-900">New announcement</h2>
        <fieldset disabled={Boolean(busy)} className="mt-3 grid min-w-0 gap-3 text-xs text-slate-700">
          <label>
            Title
            <input required maxLength={MAX_ANNOUNCEMENT_TITLE} value={form.title} onChange={(e) => change({ title: e.target.value })} className={field} />
          </label>
          <label>
            Message
            <textarea required rows={7} maxLength={MAX_ANNOUNCEMENT_MESSAGE} value={form.message} onChange={(e) => change({ message: e.target.value })} className={field} />
          </label>
          <label className="flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" checked={form.showOnSite} onChange={(e) => change({ showOnSite: e.target.checked })} />
            Show on the website (home page and Track status, visible to everyone)
          </label>
          <label className="flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" disabled={!smtpConfigured} checked={form.sendEmail} onChange={(e) => change({ sendEmail: e.target.checked })} />
            Email the teams
          </label>
          {!smtpConfigured && <p className="text-amber-800">Email is off because SMTP is not set up on the server.</p>}
          {form.sendEmail && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                Teams
                <select value={form.audience} onChange={(e) => change({ audience: e.target.value as AudienceKey })} className={field}>
                  {AUDIENCES.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
                </select>
              </label>
              <label>
                Track
                <select value={form.track} onChange={(e) => change({ track: e.target.value })} className={field}>
                  <option value="all">All tracks</option>
                  {events.map((e) => <option key={e.id} value={e.id}>{e.trackTitle}</option>)}
                </select>
              </label>
              <label className="sm:col-span-2">
                Send to
                <select value={form.recipients} onChange={(e) => change({ recipients: e.target.value === 'members' ? 'members' : 'leaders' })} className={field}>
                  <option value="leaders">Team leaders only</option>
                  <option value="members">Every team member</option>
                </select>
              </label>
            </div>
          )}
          <button type="submit" className={`${primary} w-fit`}>{busy === 'preview' ? 'Preparing…' : 'Preview before publishing'}</button>
        </fieldset>
        {notice && (
          <p role={notice.tone === 'error' ? 'alert' : 'status'} className={`mt-3 rounded-sm border px-3 py-2 text-xs ${notice.tone === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700'}`}>
            {notice.text}
          </p>
        )}
      </form>

      <section aria-label="Preview" className="min-w-0 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">What teams will see</h2>
        {!preview ? (
          <p className="mt-3 text-sm text-slate-600">Write the announcement and choose Preview. The email and website versions appear here before anything is sent.</p>
        ) : (
          <div className="mt-3 grid gap-4 text-xs text-slate-700">
            {form.showOnSite && (
              <div className="rounded-sm border border-slate-200 p-3">
                <p className="font-semibold text-slate-900">On the website</p>
                <AnnouncementList items={[{ id: 'preview', title: form.title, message: form.message.trim(), createdAt: new Date().toISOString() }]} />
              </div>
            )}
            {form.sendEmail && (
              <div>
                <p className="break-words"><strong>Subject:</strong> {preview.subject}</p>
                <p className="break-words"><strong>From:</strong> {preview.from || 'Not set'}</p>
                <details>
                  <summary className="cursor-pointer font-semibold">To: {preview.recipients.length} address(es)</summary>
                  <ul className="mt-1 max-h-40 overflow-y-auto">{preview.recipients.map((r) => <li key={r.email} className="break-all">{r.teamCode} · {r.email}</li>)}</ul>
                </details>
                <iframe title="Email preview" sandbox="allow-same-origin" srcDoc={preview.html} className="mt-2 h-[30rem] w-full rounded-sm border border-slate-200" />
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <label className="min-w-0 flex-1">
                    Send a test to
                    <input type="email" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="Your email address" className={field} />
                  </label>
                  <button
                    type="button" className={btn} disabled={Boolean(busy) || !testEmail}
                    onClick={() => void act('test', async () => {
                      await call('/api/admin/announcements/test', { ...form, email: testEmail });
                      setNotice({ tone: 'ok', text: `Test accepted by the mail server for ${testEmail}. Check that inbox and its spam folder.` });
                    })}
                  >
                    {busy === 'test' ? 'Sending…' : 'Send test'}
                  </button>
                </div>
              </div>
            )}
            <button
              type="button" className={`${primary} w-fit`}
              disabled={Boolean(busy) || (!form.sendEmail && !form.showOnSite) || (form.sendEmail && !preview.recipients.length)}
              onClick={() => void publish()}
            >
              {busy === 'publish' ? 'Publishing…' : form.sendEmail ? `Publish and email ${preview.recipients.length}` : 'Publish on website'}
            </button>
          </div>
        )}
      </section>

      <section className="min-w-0 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2">
        <h2 className="text-base font-bold text-slate-900">Published announcements</h2>
        {!items ? (
          <p className="mt-3 text-sm text-slate-600">Loading…</p>
        ) : !items.length ? (
          <p className="mt-3 text-sm text-slate-600">Nothing has been announced yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-200">
            {items.map((a) => {
              const { sent, failed, pending, sending } = a.counts;
              return (
                <li key={a.id} className="py-4 text-xs text-slate-700">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold break-words text-slate-900">{a.title}</h3>
                      <p className="mt-1 line-clamp-3 whitespace-pre-line break-words">{a.message}</p>
                      <p className="mt-1.5 text-slate-500">
                        {new Date(a.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST · {a.createdBy} ·{' '}
                        {a.showOnSite ? 'Shown on the website' : 'Not on the website'}
                      </p>
                      {a.sendEmail && (
                        <p className="mt-1 font-semibold text-slate-900 tabular-nums">
                          Emails: {sent} sent, {failed} failed, {pending + sending} waiting
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {a.sendEmail && pending > 0 && (
                        <button type="button" className={btn} disabled={Boolean(busy)} onClick={() => void act(a.id, () => deliver(a, false))}>Continue sending</button>
                      )}
                      {a.sendEmail && pending === 0 && failed + sending > 0 && (
                        <button type="button" className={btn} disabled={Boolean(busy)} onClick={() => void act(a.id, () => deliver(a, true))}>Retry failed</button>
                      )}
                      {a.sendEmail && (
                        <button type="button" className={btn} disabled={Boolean(busy)} onClick={() => (details?.id === a.id ? setDetails(null) : void act(a.id, () => showDetails(a.id)))}>
                          {details?.id === a.id ? 'Hide details' : 'Delivery details'}
                        </button>
                      )}
                      <button
                        type="button" className={btn} disabled={Boolean(busy)}
                        onClick={() => void act(a.id, async () => {
                          await call(`/api/admin/announcements/${a.id}`, { showOnSite: !a.showOnSite }, 'PATCH');
                          await load();
                        })}
                      >
                        {a.showOnSite ? 'Hide from website' : 'Show on website'}
                      </button>
                    </div>
                  </div>
                  {details?.id === a.id && (
                    <ul className="mt-3 max-h-72 overflow-y-auto rounded-sm bg-slate-50 p-3">
                      {details.rows.map((d) => (
                        <li key={d.email} className="py-1 break-all">
                          <strong className={d.status === 'sent' ? 'text-emerald-700' : d.status === 'failed' ? 'text-red-700' : 'text-amber-800'}>
                            {{ sent: 'Sent', failed: 'Failed', pending: 'Waiting', sending: 'Sending' }[d.status]}
                          </strong>{' '}
                          {d.teamCode} · {d.email}{d.error && ` · ${d.error}`}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
