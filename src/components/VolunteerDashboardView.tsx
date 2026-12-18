import { Eye, EyeOff, LogOut, ScanLine } from 'lucide-react';
import { useCallback, useState } from 'react';
import { EVENT_BRAND } from '../lib/academy';
import { readAdminLoginResponse } from '../lib/adminLogin';
import { VOLUNTEER_ID_KEY, VOLUNTEER_TOKEN_KEY } from '../lib/checkIn';
import { CheckInDesk } from './CheckInDesk';
import { deskInput, deskPrimary, deskSecondary } from './CheckInScanner';
import type { AppRoute } from './Navbar';

const STORAGE_TOKEN_KEY = 'samt_techhack_admin_token';
const STORAGE_EMAIL_KEY = 'samt_techhack_admin_email';

export default function VolunteerDashboardView({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(VOLUNTEER_TOKEN_KEY) || '');
  const [loginId, setLoginId] = useState(() => sessionStorage.getItem(VOLUNTEER_ID_KEY) || '');
  const [inputId, setInputId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const signOut = useCallback((expired = false) => {
    sessionStorage.removeItem(VOLUNTEER_TOKEN_KEY);
    sessionStorage.removeItem(VOLUNTEER_ID_KEY);
    setToken('');
    setLoginId('');
    setPassword('');
    if (expired) setError('Your volunteer session expired. Please sign in again.');
  }, []);

  async function handleSignIn(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setSigningIn(true);
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inputId, password }),
      });
      const session = await readAdminLoginResponse(response);
      if (session.role === 'volunteer') {
        sessionStorage.setItem(VOLUNTEER_TOKEN_KEY, session.token);
        sessionStorage.setItem(VOLUNTEER_ID_KEY, session.email);
        setPassword('');
        setToken(session.token);
        setLoginId(session.email);
        return;
      }
      sessionStorage.removeItem(VOLUNTEER_TOKEN_KEY);
      sessionStorage.removeItem(VOLUNTEER_ID_KEY);
      sessionStorage.setItem(STORAGE_TOKEN_KEY, session.token);
      sessionStorage.setItem(STORAGE_EMAIL_KEY, session.email);
      onNavigate({ page: 'admin' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSigningIn(false);
    }
  }

  if (!token) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900">
        <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white">
              <ScanLine className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="event-page-heading text-lg font-bold text-slate-950">Volunteer check-in sign-in</h1>
              <p className="text-xs text-slate-600">{EVENT_BRAND} · Use credentials from the Admin desk.</p>
            </div>
          </div>

          <form onSubmit={(event) => void handleSignIn(event)} className="mt-6 space-y-4">
            <div>
              <label htmlFor="volunteer-login-id" className="block text-xs font-medium text-slate-700">
                Volunteer ID
              </label>
              <input
                id="volunteer-login-id"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={inputId}
                onChange={(event) => setInputId(event.target.value)}
                placeholder="desk-01"
                required
                className={`${deskInput} mt-1`}
              />
            </div>

            <div>
              <label htmlFor="volunteer-login-password" className="block text-xs font-medium text-slate-700">
                Password
              </label>
              <div className="relative mt-1">
                <input
                  id="volunteer-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  required
                  className={`${deskInput} pr-11`}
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

            {error && (
              <div role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <button type="submit" disabled={signingIn} className={`${deskPrimary} w-full`}>
              {signingIn ? 'Signing in…' : 'Open check-in desk'}
            </button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
            <button type="button" onClick={() => onNavigate({ page: 'home' })} className="min-h-9 font-medium hover:text-slate-900 hover:underline">
              ← Back to Tracks
            </button>
            <button type="button" onClick={() => onNavigate({ page: 'admin' })} className="min-h-9 font-medium text-slate-900 hover:underline">
              Admin sign-in
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white">
              <ScanLine className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="event-page-heading text-xl font-bold text-slate-950 sm:text-2xl">{EVENT_BRAND} Check-in</h1>
              <p className="mt-0.5 text-sm text-slate-600">
                Signed in as <span className="font-mono font-semibold text-slate-800">{loginId}</span>
              </p>
            </div>
          </div>
          <button type="button" onClick={() => signOut(false)} className={`${deskSecondary} w-full min-[420px]:w-auto`}>
            <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
          </button>
        </header>
        <CheckInDesk token={token} onSessionExpired={() => signOut(true)} />
      </div>
    </main>
  );
}
