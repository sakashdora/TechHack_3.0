import { CalendarDays, Check, CheckCheck, MapPin, RefreshCw, ScanLine, Search, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { adminRequest } from '../lib/adminRequest';
import type { AttendanceEntry, AttendanceMark, CheckInTeam } from '../lib/checkIn';
import { CheckInScanner, deskInput, deskPrimary, deskSecondary } from './CheckInScanner';

interface CheckInDeskProps {
  token: string;
  onSessionExpired: () => void;
  onAttendanceChange?: () => void;
}

const slotLabels: Record<string, string> = {
  LEAD: 'Team leader',
  M2: 'Member 2',
  M3: 'Member 3',
  M4: 'Member 4',
  M5: 'Member 5',
};

const timeFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

function formatCheckInTime(value: string) {
  return `${timeFormat.format(new Date(value))} IST`;
}

export function CheckInDesk({ token, onSessionExpired, onAttendanceChange }: CheckInDeskProps) {
  const [team, setTeam] = useState<CheckInTeam | null>(null);
  const [busy, setBusy] = useState('');
  const operation = useRef(false);
  const scannerRef = useRef<HTMLDivElement>(null);
  const rosterRef = useRef<HTMLElement>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [entries, setEntries] = useState<AttendanceEntry[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [attendanceLoading, setAttendanceLoading] = useState(true);
  const [attendanceError, setAttendanceError] = useState('');
  const [attendanceFilter, setAttendanceFilter] = useState('');
  const teamCode = team?.teamCode;

  useEffect(() => {
    if (!teamCode || !window.matchMedia('(max-width: 1023px)').matches) return;
    rosterRef.current?.scrollIntoView({ block: 'start' });
  }, [teamCode]);

  const loadAttendance = useCallback(
    async (signal: AbortSignal, quiet = false) => {
      if (!quiet) setAttendanceLoading(true);
      setAttendanceError('');
      try {
        const response = await adminRequest(`/api/check-in/attendance?page=${page}`, token, { signal }, onSessionExpired);
        const result: { entries: AttendanceEntry[]; hasMore: boolean } = await response.json();
        if (signal.aborted) return;
        setEntries(result.entries);
        setHasMore(result.hasMore);
      } catch (err) {
        if (!signal.aborted) setAttendanceError(err instanceof Error ? err.message : 'Unable to load attendance.');
      } finally {
        if (!signal.aborted && !quiet) setAttendanceLoading(false);
      }
    },
    [token, page, onSessionExpired]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAttendance(controller.signal, false);
    return () => controller.abort();
  }, [loadAttendance, revision]);

  useEffect(() => {
    let activeController: AbortController | null = null;
    const refreshLive = () => {
      if (document.visibilityState !== 'visible' || operation.current) return;
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;
      void loadAttendance(controller.signal, true);
      if (teamCode) {
        void adminRequest(
          '/api/check-in/lookup',
          token,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: teamCode }),
            signal: controller.signal,
          },
          onSessionExpired
        )
          .then((res) => res.json() as Promise<{ team: CheckInTeam }>)
          .then((result) => {
            if (!controller.signal.aborted) {
              setTeam((current) => (current?.teamCode === result.team.teamCode ? result.team : current));
            }
          })
          .catch(() => {});
      }
    };
    const timer = window.setInterval(refreshLive, 10_000);
    document.addEventListener('visibilitychange', refreshLive);
    return () => {
      activeController?.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshLive);
    };
  }, [loadAttendance, token, teamCode, onSessionExpired]);

  const lookup = useCallback(
    async (code: string) => {
      if (operation.current) return;
      operation.current = true;
      setBusy('lookup');
      setError('');
      setNotice('');
      setTeam(null);
      try {
        const response = await adminRequest(
          '/api/check-in/lookup',
          token,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code }),
          },
          onSessionExpired
        );
        const result: { team: CheckInTeam } = await response.json();
        setTeam(result.team);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to look up this pass.');
      } finally {
        operation.current = false;
        setBusy('');
      }
    },
    [token, onSessionExpired]
  );

  async function markPresent(member: CheckInTeam['members'][number]) {
    if (operation.current || !team) return;
    operation.current = true;
    setBusy(member.id);
    setError('');
    setNotice('');
    try {
      const response = await adminRequest(
        `/api/check-in/${encodeURIComponent(team.teamCode)}/present`,
        token,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ memberId: member.id }),
        },
        onSessionExpired
      );
      const { mark }: { mark: AttendanceMark } = await response.json();
      setTeam({
        ...team,
        members: team.members.map((m) => (m.id === member.id ? { ...m, attendance: mark } : m)),
      });
      setNotice(`${member.fullName} marked present.`);
      setPage(1);
      setRevision((current) => current + 1);
      onAttendanceChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save attendance.');
    } finally {
      operation.current = false;
      setBusy('');
    }
  }

  async function markAllPresent() {
    if (operation.current || !team) return;
    operation.current = true;
    setBusy('all');
    setError('');
    setNotice('');
    try {
      const response = await adminRequest(
        `/api/check-in/${encodeURIComponent(team.teamCode)}/present-all`,
        token,
        { method: 'POST', headers: { 'Content-Type': 'application/json' } },
        onSessionExpired
      );
      const { marks }: { marks: AttendanceMark[] } = await response.json();
      const byMember = new Map(marks.map((mark) => [mark.memberId, mark]));
      setTeam({
        ...team,
        members: team.members.map((m) => ({ ...m, attendance: byMember.get(m.id) ?? m.attendance })),
      });
      setNotice(`All ${team.members.length} members in ${team.teamName} are marked present.`);
      setPage(1);
      setRevision((current) => current + 1);
      onAttendanceChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save team attendance.');
    } finally {
      operation.current = false;
      setBusy('');
    }
  }

  const filteredEntries = useMemo(() => {
    const query = attendanceFilter.trim().toLowerCase();
    if (!query) return entries;
    return entries.filter(
      (entry) =>
        entry.fullName.toLowerCase().includes(query) ||
        entry.teamName.toLowerCase().includes(query) ||
        entry.teamCode.toLowerCase().includes(query) ||
        entry.checkedInBy.toLowerCase().includes(query)
    );
  }, [entries, attendanceFilter]);

  const presentCount = team ? team.members.filter((m) => m.attendance).length : 0;
  const remainingCount = team ? team.members.length - presentCount : 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(285px,360px)_minmax(0,1fr)]">
        <div ref={scannerRef} tabIndex={-1} className="min-w-0 scroll-mt-20">
          <CheckInScanner busy={Boolean(busy)} onRead={lookup} />
        </div>
        <section
          ref={rosterRef}
          aria-labelledby="team-title"
          className="min-w-0 scroll-mt-20 overflow-hidden rounded-xl border border-slate-200 bg-white"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-4 sm:p-5">
            <div className="min-w-0">
              {team && <p className="mb-1 font-mono text-sm font-semibold text-slate-700">{team.teamCode}</p>}
              <h2 id="team-title" className="break-words text-xl font-bold text-slate-950">
                {team?.teamName || 'Team roster'}
              </h2>
              {team && (
                <p className="mt-1 text-sm text-slate-600">
                  {team.eventTitle} · {team.seat}
                </p>
              )}
            </div>
            {team && (
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
                <p className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800">
                  {presentCount} / {team.members.length} present
                </p>
                {remainingCount > 0 && (
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    className={`${deskPrimary} flex-1 sm:flex-none`}
                    onClick={() => void markAllPresent()}
                  >
                    <CheckCheck className="h-4 w-4" aria-hidden="true" />{' '}
                    {busy === 'all' ? 'Saving…' : 'Mark all present'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  className={`${deskSecondary} flex-1 sm:flex-none`}
                  onClick={() => {
                    scannerRef.current?.scrollIntoView({ block: 'start' });
                    scannerRef.current?.focus({ preventScroll: true });
                  }}
                >
                  <ScanLine className="h-4 w-4" aria-hidden="true" /> Scan next team
                </button>
              </div>
            )}
          </div>
          {error && (
            <p role="alert" className="mx-4 mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800 sm:mx-5">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="mx-4 mt-4 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800 sm:mx-5">
              {notice}
            </p>
          )}
          {!team ? (
            <div className="flex min-h-48 flex-col items-center justify-center gap-3 p-6 text-center text-slate-600">
              <Users className="h-8 w-8 text-slate-400" aria-hidden="true" />
              <p className="text-sm" role={busy === 'lookup' ? 'status' : undefined}>
                {busy === 'lookup' ? 'Looking up the pass…' : 'Scan a team pass to view participants and mark attendance.'}
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 sm:px-5">
                <p className="flex items-start gap-2">
                  <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                  {team.eventDate}
                </p>
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                  {team.venue}
                </p>
              </div>
              <ul className="divide-y divide-slate-200">
                {team.members.map((member) => (
                  <li
                    key={member.id}
                    className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-700">
                        {slotLabels[member.slotRole] || member.slotRole}
                      </p>
                      <p className="text-base font-semibold text-slate-950">{member.fullName}</p>
                      <p className="text-sm text-slate-700">
                        {member.memberRole} · ID {member.participantId}
                      </p>
                      <p className="text-sm text-slate-600">
                        {member.college} · {member.academicLevel}
                        {member.wantsLunch
                          ? ` · ${member.dietType === 'VEG' ? 'Veg lunch' : 'Non-veg lunch'}`
                          : ' · No lunch'}
                      </p>
                    </div>
                    {member.attendance ? (
                      <div className="shrink-0 rounded-md bg-emerald-50 px-3 py-2 text-sm sm:bg-transparent sm:p-0 sm:text-right">
                        <p className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                          <Check className="h-4 w-4" aria-hidden="true" /> Present
                        </p>
                        <p className="text-xs text-slate-600">{formatCheckInTime(member.attendance.checkedInAt)}</p>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={`${deskPrimary} w-full shrink-0 sm:w-auto`}
                        disabled={Boolean(busy)}
                        onClick={() => void markPresent(member)}
                        aria-label={`Mark ${member.fullName} present`}
                      >
                        {busy === member.id ? 'Saving…' : 'Mark present'}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      <section aria-labelledby="attendance-title" className="min-w-0 rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 id="attendance-title" className="text-lg font-bold text-slate-950">
              Attendance
            </h2>
            <p className="text-xs text-slate-600">Updates automatically across volunteer and admin desks.</p>
          </div>
          <div className="flex flex-col gap-2 min-[420px]:flex-row sm:items-center">
            {entries.length > 0 && (
              <div className="relative min-w-0 sm:w-56">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Filter attendance"
                  placeholder="Filter name, team, volunteer"
                  value={attendanceFilter}
                  onChange={(event) => setAttendanceFilter(event.target.value)}
                  className={`${deskInput} pl-9`}
                />
              </div>
            )}
            <button
              type="button"
              className={`${deskSecondary} shrink-0`}
              disabled={attendanceLoading}
              onClick={() => setRevision((current) => current + 1)}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Refresh attendance
            </button>
          </div>
        </div>
        {attendanceError ? (
          <p role="alert" className="p-5 text-sm text-red-800">
            {attendanceError}
          </p>
        ) : attendanceLoading ? (
          <p role="status" className="p-5 text-sm text-slate-600">
            Loading attendance…
          </p>
        ) : filteredEntries.length ? (
          <>
            <ul className="divide-y divide-slate-200 sm:hidden">
              {filteredEntries.map((entry) => (
                <li key={entry.memberId} className="px-4 py-3 text-sm">
                  <p className="font-semibold break-words text-slate-900">{entry.fullName}</p>
                  <p className="break-words text-slate-700">
                    {entry.teamName} <span className="font-mono text-xs text-slate-500">· {entry.teamCode}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {formatCheckInTime(entry.checkedInAt)} · by <span className="font-mono break-all">{entry.checkedInBy}</span>
                  </p>
                </li>
              ))}
            </ul>
            <div role="region" aria-label="Attendance records" tabIndex={0} className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    {['Participant', 'Team', 'Checked in (IST)', 'Marked by'].map((label) => (
                      <th key={label} scope="col" className="px-4 py-2.5 font-semibold sm:px-5">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredEntries.map((entry) => (
                    <tr key={entry.memberId}>
                      <th scope="row" className="break-words px-4 py-2.5 font-semibold text-slate-900 sm:px-5">
                        {entry.fullName}
                      </th>
                      <td className="px-4 py-2.5 text-slate-700 sm:px-5">
                        {entry.teamName}
                        <span className="block font-mono text-xs text-slate-500">{entry.teamCode}</span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 sm:px-5">{formatCheckInTime(entry.checkedInAt)}</td>
                      <td className="break-all px-4 py-2.5 font-mono text-xs text-slate-700 sm:px-5">{entry.checkedInBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : entries.length ? (
          <p className="p-5 text-sm text-slate-600">No attendance entries on this page match “{attendanceFilter}”.</p>
        ) : (
          <p className="p-5 text-sm text-slate-600">No participants have checked in yet.</p>
        )}
        {(page > 1 || hasMore) && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600 sm:justify-end sm:px-5">
            <button
              type="button"
              className={deskSecondary}
              disabled={attendanceLoading || page <= 1}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </button>
            <span>Page {page}</span>
            <button
              type="button"
              className={deskSecondary}
              disabled={attendanceLoading || !hasMore}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
