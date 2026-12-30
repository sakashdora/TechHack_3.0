import { Printer, Search, Upload } from 'lucide-react';
import { useState } from 'react';
import { confirmedSeat } from '../lib/checkIn';
import { isStrict12DigitUtr } from '../lib/hackathonRules';
import { compressScreenshot } from '../lib/imageCompression';
import { cleanPhoneInput, cleanUtrInput, digitBorderClass, phoneStatus, utrStatus } from '../lib/numericInput';
import { clearDraft, clearPendingJoin, lastTeamCode, loadDraft } from '../lib/registrationDraft';
import type { StatusSummary } from '../lib/tracking';
import { Announcements } from './Announcements';
import { DigitHint } from './DigitHint';
import type { AppRoute } from './Navbar';
import { PageHero } from './PageHero';
import trackArt from '../assets/lingaraj.webp';
import '../styles/register.css';
import { TeamCheckInPass } from './TeamCheckInPass';
import { WhatsAppJoin } from './WhatsAppJoin';

interface TrackedData {
  registration: {
    id: string;
    teamCode: string;
    teamName: string;
    projectTitle?: string;
    collegeName: string;
    leaderPhone: string;
    leaderEmail: string;
    lunchCount: number;
    vegCount: number;
    nonVegCount: number;
    totalFee: number;
    status: string;
    slotNumber: string | null;
    groupName: string | null;
    rejectionReason: string | null;
    createdAt: string;
    details?: { whatsappJoinedAt?: string };
  };
  event: {
    title: string;
    trackTitle: string;
    venueLabel: string;
    eventDateLabel: string;
  };
  members: Array<{
    slotRole: string;
    fullName: string;
    memberRole: string;
    participantId: string;
    academicLevel: string;
    collegeOverride?: string;
    wantsLunch: boolean;
    dietType: string;
  }>;
  latestProof: {
    utrNumber: string;
    upiApp: string;
    paidAmount: number;
    reviewStatus: string;
    rejectionReason: string | null;
    createdAt: string;
  } | null;
}

interface TrackStatusViewProps {
  prefillCode?: string;
  onNavigate?: (next: AppRoute) => void;
}

export function TrackStatusView({ prefillCode, onNavigate }: TrackStatusViewProps) {
  const [teamCode, setTeamCode] = useState(prefillCode || lastTeamCode());
  const [unfinished, setUnfinished] = useState(() => loadDraft());
  const [leaderPhone, setLeaderPhone] = useState('');
  const phoneState = phoneStatus(leaderPhone, '10-digit mobile number used at registration (or use your Team ID).');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<TrackedData | null>(null);
  const [matches, setMatches] = useState<StatusSummary[]>([]);

  const [newUtr, setNewUtr] = useState('');
  const newUtrState = utrStatus(newUtr);
  const [newUpiApp, setNewUpiApp] = useState('Google Pay');
  const [newFile, setNewFile] = useState<File | null>(null);
  const [reuploading, setReuploading] = useState(false);
  const [reuploadMsg, setReuploadMsg] = useState('');

  async function handleLookup(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError('');
    setReuploadMsg('');
    setData(null);
    setMatches([]);
    if (!teamCode.trim() && !leaderPhone.trim()) {
      setError('Enter your team leader mobile number OR Team Registration ID.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/registrations/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamCode, leaderPhone }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) throw new Error(json?.error || 'Status lookup is unavailable right now.');
      if (json.matches) setMatches(json.matches);
      else setData(json);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : 'Unable to fetch registration.');
    } finally {
      setLoading(false);
    }
  }

  async function handleReupload(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!isStrict12DigitUtr(newUtr)) {
      setError('Enter the 12-digit UTR number (digits only).');
      return;
    }
    if (!newFile) {
      setError('Select a new payment screenshot.');
      return;
    }
    setReuploading(true);
    try {
      const compressed = await compressScreenshot(newFile);
      const fd = new FormData();
      fd.append('screenshot', compressed);
      fd.append('teamCode', teamCode);
      fd.append('leaderPhone', leaderPhone);
      fd.append('utrNumber', newUtr);
      fd.append('upiApp', newUpiApp);

      const res = await fetch('/api/registrations/reupload', { method: 'POST', body: fd });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) throw new Error(json?.error || 'Re-upload failed.');
      setNewUtr('');
      setNewFile(null);
      await handleLookup();
      setReuploadMsg('New payment proof uploaded. Status reset to Pending Verification.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Re-upload failed.');
    } finally {
      setReuploading(false);
    }
  }

  return (
    <>
    <PageHero
      kicker="Team desk"
      title="Track your team."
      subtitle="Check where your hackathon registration stands. Enter your Team Registration ID or the leader’s mobile number, or both for full details and your check-in QR pass."
      chips={['Verification status', 'Slot & batch', 'Check-in QR pass']}
      image={trackArt}
      word="STATUS"
    />
    <main className="reg mx-auto max-w-4xl px-4 pb-10 sm:px-6">
      <div className="no-print">

        <form
          onSubmit={handleLookup}
          className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-12 sm:p-5"
        >
          <div className="sm:col-span-5">
            <label htmlFor="track-code" className="block text-xs font-medium text-slate-700">
              Team Registration ID
            </label>
            <input
              id="track-code"
              disabled={loading || reuploading}
              type="text"
              value={teamCode}
              onChange={(e) => {
                setTeamCode(e.target.value);
                setData(null);
                setMatches([]);
              }}
              placeholder="e.g. THGB-001"
              className="mt-1 min-h-12 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 uppercase focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="track-phone" className="block text-xs font-medium text-slate-700">
              OR Leader Mobile Number
            </label>
            <input
              id="track-phone"
              disabled={loading || reuploading}
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={leaderPhone}
              onChange={(e) => {
                setLeaderPhone(cleanPhoneInput(e.target.value));
                setData(null);
                setMatches([]);
              }}
              aria-describedby="track-phone-hint"
              aria-invalid={phoneState.tone === 'error'}
              placeholder="9876543210"
              className={`mt-1 min-h-12 w-full rounded-md border bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:outline-none ${digitBorderClass(phoneState.tone)}`}
            />
            <DigitHint id="track-phone-hint" status={phoneState} />
          </div>

          <div className="flex items-start sm:col-span-3 sm:pt-5">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              {loading ? 'Checking…' : 'Check Status'}
            </button>
          </div>
        </form>

        {unfinished && onNavigate && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <span>
              You have an unfinished draft{unfinished.teamName ? ` for “${unfinished.teamName}”` : ''}.
            </span>
            <span className="flex gap-3">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'register', slug: unfinished.eventSlug })}
                className="rounded-sm bg-slate-900 px-3 py-1 font-semibold text-white hover:bg-slate-800"
              >
                Continue registration
              </button>
              <button
                type="button"
                onClick={() => {
                  clearDraft();
                  setUnfinished(null);
                }}
                className="font-semibold underline"
              >
                Discard
              </button>
            </span>
          </div>
        )}

        {error && (
          <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        {reuploadMsg && (
          <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
            {reuploadMsg}
          </div>
        )}
      </div>

      {matches.length > 0 && (
        <section aria-live="polite" className="mt-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Registration Status</h2>
          {matches.map((match, index) => (
            <article key={index} className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">{match.eventTitle}</p>
              <h3 className="mt-1 text-lg font-bold text-slate-900">{match.teamName}</h3>
              <p className="mt-2 text-sm font-semibold text-slate-900">
                {({
                  pending: 'Pending verification',
                  verified: 'Verified',
                  rejected: 'Rejected',
                  reupload_required: 'Action required: re-upload payment proof',
                  waitlisted: 'Waitlisted',
                } as Record<string, string>)[match.status] || 'Awaiting update'}
              </p>
              {match.status === 'reupload_required' && (
                <p className="mt-1 text-xs text-amber-800">
                  Enter both your Team ID and mobile number above to submit a new proof.
                </p>
              )}
              {match.slotNumber && (
                <p className="mt-1 text-xs text-slate-600">
                  {match.groupName} · Slot {match.slotNumber}
                </p>
              )}
              <p className="mt-1 text-xs text-slate-500">
                {match.venueLabel} · {match.eventDateLabel}
              </p>
            </article>
          ))}
        </section>
      )}

      {data && (
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="min-w-0 wrap-anywhere">
              <div className="text-xs font-medium text-slate-500">
                {data.event.title} · {data.event.trackTitle}
              </div>
              <h2 className="mt-1 text-2xl font-bold text-slate-900">{data.registration.teamName}</h2>
              {data.registration.projectTitle && (
                <div className="mt-0.5 text-sm text-slate-700">Project: {data.registration.projectTitle}</div>
              )}
              <div className="mt-0.5 text-xs text-slate-500">{data.registration.collegeName}</div>
            </div>

            <div className="text-left sm:text-right">
              <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">{data.registration.teamCode}</div>
              <div className="mt-1 text-xs font-semibold uppercase">
                {data.registration.status === 'verified' && (
                  <span className="text-emerald-700">
                    VERIFIED · {data.registration.groupName} ({data.registration.slotNumber})
                  </span>
                )}
                {data.registration.status === 'pending' && (
                  <span className="text-amber-700">{data.registration.totalFee > 0 ? 'PENDING PAYMENT VERIFICATION' : 'PENDING ORGANISER REVIEW'}</span>
                )}
                {data.registration.status === 'reupload_required' && (
                  <span className="text-red-700">ACTION REQUIRED: RE-UPLOAD PROOF</span>
                )}
                {data.registration.status === 'rejected' && <span className="text-red-700">REJECTED</span>}
                {data.registration.status === 'waitlisted' && (
                  <span className="text-amber-700">WAITLISTED (CAPACITY FULL)</span>
                )}
              </div>
            </div>
          </div>

          {data.registration.rejectionReason && (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-4 text-xs text-red-800">
              <strong>Admin Note:</strong> {data.registration.rejectionReason}
            </div>
          )}

          {data.registration.status !== 'rejected' &&
            (data.registration.details?.whatsappJoinedAt ? (
              <p role="status" className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                WhatsApp group confirmed. Watch the group for official updates.
              </p>
            ) : (
              <WhatsAppJoin
                teamCode={data.registration.teamCode}
                leaderPhone={data.registration.leaderPhone}
                onJoined={(whatsappJoinedAt) => {
                  clearPendingJoin(data.registration.teamCode);
                  setData({
                    ...data,
                    registration: {
                      ...data.registration,
                      details: { ...data.registration.details, whatsappJoinedAt },
                    },
                  });
                }}
              />
            ))}

          <div className="mt-5 grid gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="text-slate-500">{data.registration.totalFee > 0 ? 'Fee & UTR' : 'Registration fee'}</div>
              <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                {data.registration.totalFee > 0
                  ? `₹${data.registration.totalFee} · ${data.latestProof?.utrNumber || 'N/A'}`
                  : 'Free'}
              </div>
            </div>
            {data.registration.lunchCount > 0 && <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="text-slate-500">Lunch Summary</div>
              <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                {data.registration.lunchCount} Meals ({data.registration.vegCount} Veg /{' '}
                {data.registration.nonVegCount} Non-Veg)
              </div>
            </div>}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="text-slate-500">Venue &amp; Schedule</div>
              <div className="mt-1 font-medium text-slate-900">
                {data.event.venueLabel} · {data.event.eventDateLabel}
              </div>
            </div>
          </div>

          {confirmedSeat(data.registration) && data.registration.details?.whatsappJoinedAt && (
            <TeamCheckInPass teamCode={data.registration.teamCode} leaderPhone={data.registration.leaderPhone} />
          )}

          <section aria-label="Registered team members" className="mt-6 sm:hidden print:hidden">
            <h3 className="text-sm font-bold text-slate-900">Registered team members</h3>
            <ul className="mt-3 grid gap-2">
              {data.members.map((member) => (
                <li key={`${member.slotRole}-${member.participantId}`} className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3 wrap-anywhere">
                  <p className="text-xs font-semibold text-slate-600">{member.slotRole}</p>
                  <p className="mt-0.5 font-semibold text-slate-900">{member.fullName}</p>
                  <p className="text-xs text-slate-600">{[member.collegeOverride, member.academicLevel].filter(Boolean).join(' · ')}</p>
                  <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs text-slate-700">
                    <dt>Role / Skill</dt><dd>{member.memberRole}</dd>
                    <dt>Student ID</dt><dd className="font-mono">{member.participantId}</dd>
                    {data.registration.lunchCount > 0 && <><dt>Meal</dt><dd>{member.wantsLunch ? `Yes (${member.dietType})` : 'No'}</dd></>}
                  </dl>
                </li>
              ))}
            </ul>
          </section>

          <div role="region" aria-label="Registered team members" tabIndex={0} className="mt-6 hidden overflow-x-auto rounded-lg border border-slate-200 sm:block print:block">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-2.5 font-medium">Slot</th>
                  <th className="px-4 py-2.5 font-medium">Member Name</th>
                  <th className="px-4 py-2.5 font-medium">Role / Skill</th>
                  <th className="px-4 py-2.5 font-medium">Student ID</th>
                  {data.registration.lunchCount > 0 && <th className="px-4 py-2.5 font-medium">Meal</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.members.map((m) => (
                  <tr key={`${m.slotRole}-${m.participantId}`}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-700">{m.slotRole}</td>
                    <td className="px-4 py-2.5 text-slate-900">
                      {m.fullName}
                      <span className="mt-0.5 block text-slate-500">
                        {[m.collegeOverride, m.academicLevel].filter(Boolean).join(' · ')}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{m.memberRole}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700">{m.participantId}</td>
                    {data.registration.lunchCount > 0 && <td className="px-4 py-2.5 text-slate-700">{m.wantsLunch ? `Yes (${m.dietType})` : 'No'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.registration.status === 'verified' && data.registration.details?.whatsappJoinedAt && (
            <div className="no-print mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-10 items-center gap-2 rounded-md bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print / Save Team Pass
              </button>
            </div>
          )}

          {data.registration.totalFee > 0 && (data.registration.status === 'reupload_required' || data.registration.status === 'rejected') && (
            <form onSubmit={handleReupload} className="no-print mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-sm font-bold text-slate-900">Submit Updated Payment Proof</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label="New 12-digit UTR"
                    aria-describedby="new-utr-hint"
                    value={newUtr}
                    onChange={(e) => setNewUtr(cleanUtrInput(e.target.value))}
                    placeholder="New 12-digit UTR"
                    className={`min-h-10 w-full rounded-md border bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none ${digitBorderClass(newUtrState.tone)}`}
                  />
                  <DigitHint id="new-utr-hint" status={newUtrState} />
                </div>
                <select
                  value={newUpiApp}
                  onChange={(e) => setNewUpiApp(e.target.value)}
                  className="min-h-10 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="Google Pay">Google Pay</option>
                  <option value="PhonePe">PhonePe</option>
                  <option value="Paytm">Paytm</option>
                  <option value="BHIM UPI">BHIM UPI</option>
                </select>
                <label className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 hover:border-slate-500">
                  <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 wrap-anywhere">{newFile ? newFile.name : 'Choose Screenshot'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setNewFile(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={reuploading}
                className="mt-3 min-h-10 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {reuploading ? 'Uploading…' : 'Re-submit Payment Proof'}
              </button>
            </form>
          )}
        </section>
      )}
    </main>
    <Announcements />
    </>
  );
}
