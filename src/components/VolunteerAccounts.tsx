import { Check, Copy, Eye, EyeOff, Pencil, Trash2, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { adminRequest } from '../lib/adminRequest';
import type { VolunteerAccount } from '../lib/checkIn';
import { deskButton, deskInput, deskPrimary, deskSecondary } from './CheckInScanner';

export function VolunteerAccounts({ token, onSessionExpired }: { token: string; onSessionExpired: () => void }) {
  const [volunteers, setVolunteers] = useState<VolunteerAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [editing, setEditing] = useState('');
  const [newLoginId, setNewLoginId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    void (async () => {
      try {
        const response = await adminRequest('/api/admin/volunteers', token, { signal: controller.signal }, onSessionExpired);
        const result: { volunteers: VolunteerAccount[] } = await response.json();
        if (!controller.signal.aborted) setVolunteers(result.volunteers);
      } catch (err) {
        if (!controller.signal.aborted) setLoadError(err instanceof Error ? err.message : 'Unable to load volunteer accounts.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [token, onSessionExpired, loadAttempt]);

  async function save(event: React.FormEvent, updating: boolean) {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const url = updating ? `/api/admin/volunteers/${encodeURIComponent(editing)}` : '/api/admin/volunteers';
      const credentials = updating
        ? { loginId: newLoginId, password: newPassword || undefined }
        : { loginId, password };
      const response = await adminRequest(
        url,
        token,
        {
          method: updating ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(credentials),
        },
        onSessionExpired
      );
      const account: VolunteerAccount = await response.json();
      if (updating) {
        setVolunteers((current) =>
          current
            .map((item) => (item.loginId === editing ? account : item))
            .sort((a, b) => a.loginId.localeCompare(b.loginId))
        );
        setEditing('');
        setNewLoginId('');
        setNewPassword('');
        setNotice(`Volunteer account ${account.loginId} updated. They’ll need to sign in again.`);
      } else {
        setVolunteers((current) => [...current, account].sort((a, b) => a.loginId.localeCompare(b.loginId)));
        setLoginId('');
        setPassword('');
        setNotice(`Volunteer account ${account.loginId} created.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save this volunteer account.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm(`Remove volunteer ${id}? They will be signed out and can no longer open check-in.`)) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await adminRequest(`/api/admin/volunteers/${encodeURIComponent(id)}`, token, { method: 'DELETE' }, onSessionExpired);
      setVolunteers((current) => current.filter((volunteer) => volunteer.loginId !== id));
      if (editing === id) setEditing('');
      setNotice(`Volunteer ${id} removed.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove this volunteer.');
    } finally {
      setBusy(false);
    }
  }

  function edit(next: string) {
    setEditing(next);
    setNewLoginId(next);
    setNewPassword('');
    setShowNewPassword(false);
    setNotice('');
    setError('');
  }

  const volunteerPortalUrl = typeof window !== 'undefined' ? `${window.location.origin}/volunteer` : '/volunteer';
  const normalizedNewId = loginId.trim().toLowerCase();

  async function copyVolunteerLink() {
    try {
      await navigator.clipboard.writeText(volunteerPortalUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setNotice(`Share this sign-in link with volunteers: ${volunteerPortalUrl}`);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white" aria-labelledby="volunteer-accounts-title">
      <div className="border-b border-slate-200 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="volunteer-accounts-title" className="text-xl font-bold text-slate-950">
              Volunteer accounts
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Volunteers sign in at <span className="font-mono font-semibold text-slate-900">/volunteer</span> (or the Admin sign-in page) to open Check-in.
            </p>
          </div>
          <button type="button" className={deskSecondary} onClick={() => void copyVolunteerLink()}>
            {copiedLink ? <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            {copiedLink ? 'Link copied' : 'Copy volunteer link'}
          </button>
        </div>
        {notice && <p role="status" className="mt-3 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      </div>
      <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-[minmax(260px,350px)_1fr]">
        <form className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4" onSubmit={(event) => void save(event, false)}>
          <h3 className="font-semibold text-slate-950">Create volunteer</h3>
          <div>
            <label htmlFor="new-volunteer-id" className="block text-sm font-medium text-slate-800">
              Volunteer ID
            </label>
            <input
              id="new-volunteer-id"
              className={`${deskInput} mt-1`}
              value={loginId}
              minLength={3}
              maxLength={32}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="desk-01"
              onChange={(event) => setLoginId(event.target.value)}
              required
            />
            <p className="mt-1 text-xs text-slate-600">
              3–32 lowercase letters, numbers, periods, underscores or hyphens.
              {loginId && normalizedNewId !== loginId && (
                <>
                  {' '}
                  Saved as <span className="font-mono font-semibold">{normalizedNewId}</span>.
                </>
              )}
            </p>
          </div>
          <div>
            <label htmlFor="new-volunteer-password" className="block text-sm font-medium text-slate-800">
              Password
            </label>
            <div className="relative mt-1">
              <input
                id="new-volunteer-password"
                className={`${deskInput} pr-11`}
                type={showPassword ? 'text' : 'password'}
                value={password}
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((show) => !show)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-slate-800"
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>
          <button className={deskPrimary} type="submit" disabled={busy || loading || Boolean(loadError)}>
            <UserPlus className="h-4 w-4" aria-hidden="true" /> Create account
          </button>
        </form>
        <div className="min-w-0">
          <h3 className="font-semibold text-slate-950">Existing volunteers</h3>
          {loadError ? (
            <div className="mt-2 space-y-2">
              <p role="alert" className="text-sm text-red-800">{loadError}</p>
              <button type="button" className={deskSecondary} onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
                Retry loading accounts
              </button>
            </div>
          ) : loading ? (
            <p role="status" className="mt-2 text-sm text-slate-600">Loading accounts…</p>
          ) : volunteers.length ? (
            <ul className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200">
              {volunteers.map(({ loginId: id }) => (
                <li key={id} className="px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="break-all font-mono text-sm font-semibold text-slate-900">{id}</span>
                    {editing !== id && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={deskSecondary}
                          disabled={busy}
                          onClick={() => edit(id)}
                          aria-label={`Edit volunteer ${id}`}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" /> Edit ID or password
                        </button>
                        <button
                          type="button"
                          className={`${deskButton} border border-red-200 bg-white text-red-700 hover:bg-red-50`}
                          disabled={busy}
                          onClick={() => void remove(id)}
                          aria-label={`Remove volunteer ${id}`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove
                        </button>
                      </div>
                    )}
                  </div>
                  {editing === id && (
                    <form className="mt-2 space-y-2" onSubmit={(event) => void save(event, true)}>
                      <label htmlFor="edit-volunteer-id" className="block text-sm font-medium text-slate-800">
                        Volunteer ID
                      </label>
                      <input
                        id="edit-volunteer-id"
                        className={deskInput}
                        value={newLoginId}
                        minLength={3}
                        maxLength={32}
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        onChange={(event) => setNewLoginId(event.target.value)}
                        required
                        autoFocus
                      />
                      <label htmlFor="reset-volunteer-password" className="block text-sm font-medium text-slate-800">
                        New password (optional)
                      </label>
                      <div className="relative">
                        <input
                          id="reset-volunteer-password"
                          type={showNewPassword ? 'text' : 'password'}
                          className={`${deskInput} pr-11`}
                          value={newPassword}
                          minLength={8}
                          maxLength={128}
                          autoComplete="new-password"
                          onChange={(event) => setNewPassword(event.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((show) => !show)}
                          aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-slate-800"
                        >
                          {showNewPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          className={deskPrimary}
                          disabled={busy || (newLoginId.trim().toLowerCase() === id && !newPassword)}
                        >
                          Save changes
                        </button>
                        <button type="button" className={deskSecondary} disabled={busy} onClick={() => edit('')}>
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-slate-600">No volunteer accounts yet.</p>
          )}
        </div>
      </div>
    </section>
  );
}
