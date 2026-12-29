import { PROFILE_COLUMNS, type ParticipantProfile } from '../lib/participantProfile';
import { DETAIL_FIELDS, type RegistrationDetails } from '../lib/registrationDetails';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  LogOut,
  Copy,
  Mail,
  MessageCircle,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_VENUE, EVENT_BRAND } from '../lib/academy';
import { adminRequest } from '../lib/adminRequest';
import { readAdminLoginResponse } from '../lib/adminLogin';
import { filterAdminRegistrations } from '../lib/adminFilters';
import type { AnnouncementInput } from '../lib/announcements';
import { VOLUNTEER_ID_KEY, VOLUNTEER_TOKEN_KEY, type AttendanceMark } from '../lib/checkIn';
import { hasRegistrationCapacityLimit, registrationDeadlinePassed, registrationDeadlineTime, type CampusEvent } from '../lib/defaultEvents';
import { buildUpiIntentUri, calculateRegistrationFee, escapeCsvCell } from '../lib/hackathonRules';
import { compressScreenshot } from '../lib/imageCompression';
import { MemberProfile, WhatsAppBadge, whatsappReminderUrl } from './AdminTeamParts';
import { AdminAnnouncements } from './AdminAnnouncements';
import { AdminStatementControl, AdminSystemCheck } from './AdminSystemCheck';
import { CheckInDesk } from './CheckInDesk';
import type { AppRoute } from './Navbar';
import { PaymentQrPanel } from './PaymentQrPanel';
import { VolunteerAccounts } from './VolunteerAccounts';

const proofImageCache = new Map<string, string>();
const proofImageLoading = new Map<string, Promise<string>>();

function loadProofImage(url: string, token: string, signal?: AbortSignal): Promise<string> {
  const cached = proofImageCache.get(url);
  if (cached) return Promise.resolve(cached);
  let pending = proofImageLoading.get(url);
  if (!pending) {
    pending = fetch(url, { headers: url.startsWith('/api/') ? { Authorization: 'Bearer ' + token } : {} })
      .then((response) => {
        if (!response.ok) throw new Error('Proof unavailable');
        return response.blob();
      })
      .then((blob) => {
        const objectUrl = URL.createObjectURL(blob);
        if (proofImageCache.size > 40) {
          const oldest = proofImageCache.keys().next().value;
          if (oldest) {
            URL.revokeObjectURL(proofImageCache.get(oldest)!);
            proofImageCache.delete(oldest);
          }
        }
        proofImageCache.set(url, objectUrl);
        return objectUrl;
      })
      .finally(() => proofImageLoading.delete(url));
    proofImageLoading.set(url, pending);
  }
  if (!signal) return pending;
  return new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true });
    pending!.then(resolve, reject);
  });
}

function clearProofImageCache() {
  for (const objectUrl of proofImageCache.values()) URL.revokeObjectURL(objectUrl);
  proofImageCache.clear();
}

function ProtectedProofImage({ url, token, zoom }: { url: string; token: string; zoom: boolean }) {
  const [source, setSource] = useState(() => proofImageCache.get(url) || '');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    const cached = proofImageCache.get(url);
    if (cached) {
      setSource(cached);
      return;
    }
    setSource('');
    loadProofImage(url, token, controller.signal)
      .then((objectUrl) => {
        if (!controller.signal.aborted) setSource(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [url, token]);
  if (!source) {
    return failed ? (
      <p role="status" className="py-6 text-xs text-red-700">
        Unable to load the proof. Select the team again to retry.
      </p>
    ) : (
      <div role="status" aria-label="Loading payment proof" className="mx-auto h-40 w-full max-w-xs animate-pulse rounded bg-slate-200" />
    );
  }
  return (
    <img
      src={source}
      alt="Uploaded UPI Payment Proof"
      decoding="async"
      className={zoom ? 'mx-auto max-h-[600px] w-full rounded object-contain' : 'mx-auto max-h-60 rounded object-contain'}
    />
  );
}

interface AdminBundle {
  registration: {
    id: string;
    teamCode: string;
    eventId: string;
    teamName: string;
    projectTitle?: string;
    details?: RegistrationDetails;
    collegeName: string;
    leaderPhone: string;
    leaderEmail: string;
    memberCount: number;
    lunchCount: number;
    vegCount: number;
    nonVegCount: number;
    baseFee: number;
    lunchTotal: number;
    totalFee: number;
    status: string;
    slotNumber: string | null;
    groupName: string | null;
    rejectionReason: string | null;
    lastEmailStatus: string;
    lastEmailAt: string | null;
    createdAt: string;
  };
  event: CampusEvent;
  members: Array<{
    id: string;
    slotRole: string;
    fullName: string;
    memberRole: string;
    participantId: string;
    academicLevel: string;
    collegeOverride?: string;
    profile?: ParticipantProfile;
    wantsLunch: boolean;
    dietType: string;
    attendance?: AttendanceMark | null;
  }>;
  proofs: Array<{
    id: string;
    utrNumber: string;
    upiApp: string;
    paidAmount: number;
    reviewStatus: string;
    rejectionReason: string | null;
    createdAt: string;
  }>;
  latestProofUrl: string | null;
}

interface AdminDashboardViewProps {
  onEventsUpdated: () => void;
  onNavigate: (route: AppRoute) => void;
}

const STORAGE_TOKEN_KEY = 'samt_techhack_admin_token';
const STORAGE_EMAIL_KEY = 'samt_techhack_admin_email';

export function AdminDashboardView({ onEventsUpdated, onNavigate }: AdminDashboardViewProps) {
  const [token, setToken] = useState<string>(() => sessionStorage.getItem(STORAGE_TOKEN_KEY) || '');
  const [adminEmail, setAdminEmail] = useState<string>(() => sessionStorage.getItem(STORAGE_EMAIL_KEY) || '');
  const activeToken = useRef(token);
  const overviewSequence = useRef(0);
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [uploadingQrFor, setUploadingQrFor] = useState<string | null>(null);
  const [qrNotice, setQrNotice] = useState<Record<string, { tone: 'ok' | 'error'; text: string }>>({});
  const [brokenQrPreview, setBrokenQrPreview] = useState<Record<string, string>>({});
  const [qrPreviewFor, setQrPreviewFor] = useState<string | null>(null);
  const [smtpConfigured, setSmtpConfigured] = useState(true);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<'queue' | 'rosters' | 'events' | 'check-in' | 'volunteers' | 'announcements' | 'system'>('queue');
  const [announcementDraft, setAnnouncementDraft] = useState<Partial<AnnouncementInput> | null>(null);
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [bundles, setBundles] = useState<AdminBundle[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [savingRegistrationFor, setSavingRegistrationFor] = useState<string | null>(null);
  const capacityLimitedEvents = events.filter((event) => hasRegistrationCapacityLimit(event.slug));
  const showRegistrationControls = capacityLimitedEvents.length > 0 && (tab === 'queue' || tab === 'events');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [eventFilter, setEventFilter] = useState('all');
  const [lunchFilter, setLunchFilter] = useState('all');
  const [whatsappFilter, setWhatsappFilter] = useState('all');
  const [savingWhatsapp, setSavingWhatsapp] = useState(false);
  const [bulkApproving, setBulkApproving] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [exporting, setExporting] = useState(false);
  const filters = {
    search: searchQuery,
    event: eventFilter,
    status: statusFilter,
    lunch: lunchFilter,
    whatsapp: whatsappFilter,
    from: dateFrom,
    to: dateTo,
    sort: sortOrder,
  };

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [processingDecision, setProcessingDecision] = useState(false);
  const [decisionNote, setDecisionNote] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [lastApproval, setLastApproval] = useState<{
    id: string;
    text: string;
    nextTeamCode?: string;
    emailNote?: string;
  } | null>(null);
  const approvalNotice = useRef<HTMLParagraphElement>(null);
  const inspectorRef = useRef<HTMLDivElement>(null);
  const queueRef = useRef<HTMLDivElement>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [zoomImage, setZoomImage] = useState(false);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);

  const [newEvtTitle, setNewEvtTitle] = useState('');
  const [newEvtTrack, setNewEvtTrack] = useState('');
  const [newEvtSubtitle, setNewEvtSubtitle] = useState('');
  const [newEvtMaxTeams, setNewEvtMaxTeams] = useState(30);
  const [newEvtBaseFee, setNewEvtBaseFee] = useState(0);
  const [newEvtPrize, setNewEvtPrize] = useState(15000);
  const [newEvtVenue, setNewEvtVenue] = useState(DEFAULT_VENUE);
  const [newEvtDate, setNewEvtDate] = useState('Dates to be announced');

  async function fetchAdmin(url: string, init: RequestInit = {}) {
    const requestToken = activeToken.current;
    const response = await adminRequest(url, requestToken, init, () => {
      if (activeToken.current !== requestToken) return;
      handleLogout();
      setLoginError('Your admin session expired. Please sign in again.');
    });
    if (activeToken.current !== requestToken) throw new Error('Session changed. Please retry.');
    return response;
  }

  async function fetchOverview(requestToken = token) {
    if (!requestToken) return;
    const sequence = ++overviewSequence.current;
    setLoading(true);
    try {
      const res = await fetchAdmin('/api/admin/overview', {
        headers: { Authorization: `Bearer ${requestToken}` },
      });
      const json = await res.json();
      if (activeToken.current !== requestToken || sequence !== overviewSequence.current) return;
      setEvents(json.events || []);
      setBundles(json.bundles || []);
      const waiting = ((json.bundles || []) as AdminBundle[])
        .filter((b) => b.latestProofUrl && (b.registration.status === 'pending' || b.registration.status === 'waitlisted'))
        .slice(0, 8);
      void (async () => {
        for (let i = 0; i < waiting.length; i += 2) {
          await Promise.allSettled(waiting.slice(i, i + 2).map((b) => loadProofImage(b.latestProofUrl!, requestToken)));
        }
      })();
      setSmtpConfigured(Boolean(json.smtpConfigured));
    } catch (error) {
      if (activeToken.current === requestToken && sequence === overviewSequence.current) {
        const reason = error instanceof Error ? ` (${error.message})` : '';
        setActionMsg(`Failed to refresh dashboard data${reason}. Your previous data is still shown; try Refresh.`);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) void fetchOverview(token);
  }, [token]);

  useEffect(() => {
    if (!token || (tab !== 'queue' && tab !== 'rosters')) return;
    const refreshLiveOverview = () => {
      if (document.visibilityState !== 'visible' || processingDecision || deleting || bulkApproving || savingWhatsapp) return;
      void fetchOverview(token);
    };
    const timer = window.setInterval(refreshLiveOverview, 15000);
    document.addEventListener('visibilitychange', refreshLiveOverview);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshLiveOverview);
    };
  }, [token, tab, processingDecision, deleting, bulkApproving, savingWhatsapp]);

  useEffect(() => {
    if (!token || !showRegistrationControls || savingRegistrationFor) return;
    const controller = new AbortController();
    const refreshAvailability = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const response = await fetch('/api/events', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) return;
        const { events: updated } = (await response.json()) as { events: CampusEvent[] };
        if (controller.signal.aborted) return;
        const capacityStatuses = new Map(
          updated.filter((event) => hasRegistrationCapacityLimit(event.slug)).map((event) => [event.id, event])
        );
        setEvents((current) =>
          current.map((item) => {
            const event = capacityStatuses.get(item.id);
            return event
              ? { ...item, isOpen: registrationDeadlinePassed(item) ? item.isOpen : event.isOpen, registrationFull: event.registrationFull, maxTeams: event.maxTeams }
              : item;
          })
        );
      } catch {
        // Keep last known status.
      }
    };
    const timer = window.setInterval(() => void refreshAvailability(), 15000);
    document.addEventListener('visibilitychange', refreshAvailability);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshAvailability);
    };
  }, [token, showRegistrationControls, savingRegistrationFor]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPass }),
      });
      const json = await readAdminLoginResponse(res);
      if (json.role === 'volunteer') {
        sessionStorage.setItem(VOLUNTEER_TOKEN_KEY, json.token);
        sessionStorage.setItem(VOLUNTEER_ID_KEY, json.email);
        onNavigate({ page: 'volunteer' });
        return;
      }
      sessionStorage.removeItem(VOLUNTEER_TOKEN_KEY);
      sessionStorage.removeItem(VOLUNTEER_ID_KEY);
      sessionStorage.setItem(STORAGE_TOKEN_KEY, json.token);
      sessionStorage.setItem(STORAGE_EMAIL_KEY, json.email);
      activeToken.current = json.token;
      setLoginPass('');
      setLoginError('');
      setToken(json.token);
      setAdminEmail(json.email);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoggingIn(false);
    }
  }

  const handleLogout = useCallback(() => {
    clearProofImageCache();
    sessionStorage.removeItem(STORAGE_TOKEN_KEY);
    sessionStorage.removeItem(STORAGE_EMAIL_KEY);
    activeToken.current = '';
    overviewSequence.current += 1;
    setBundles([]);
    setEvents([]);
    setRejectReason('');
    setZoomImage(false);
    setActionMsg('');
    setLoginPass('');
    setLoginEmail('');
    setLastApproval(null);
    setDecisionNote(null);
    setToken('');
    setAdminEmail('');
    setSelectedId(null);
  }, []);

  const selectedBundle = useMemo(() => bundles.find((b) => b.registration.id === selectedId) || null, [bundles, selectedId]);

  const filteredBundles = useMemo(
    () => filterAdminRegistrations(bundles, filters),
    [bundles, searchQuery, statusFilter, eventFilter, lunchFilter, whatsappFilter, dateFrom, dateTo, sortOrder]
  );

  useEffect(() => {
    if (lastApproval) approvalNotice.current?.focus();
  }, [lastApproval]);

  function selectRegistration(id: string | null) {
    setSelectedId(id);
    setRejectReason('');
    setZoomImage(false);
    setDecisionNote(null);
  }

  function openRegistration(id: string) {
    selectRegistration(id);
    if (window.matchMedia('(max-width: 1023px)').matches) {
      requestAnimationFrame(() => inspectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }

  async function exportReport(format: 'xlsx' | 'pdf') {
    if (exporting) return;
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setActionMsg('Start date must be before end date.');
      return;
    }
    setExporting(true);
    try {
      const res = await fetchAdmin('/api/admin/export/' + format, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(filters),
      });
      const blob = await res.blob();
      if (!activeToken.current) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'techhack-registrations.' + format;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setActionMsg('Filtered ' + format.toUpperCase() + ' report downloaded.');
    } catch (error) {
      setActionMsg(error instanceof Error ? error.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  }

  const kpis = useMemo(() => {
    let pending = 0;
    let reupload = 0;
    let waitlisted = 0;
    let verified = 0;
    let verifiedRevenue = 0;
    let checkedInMembers = 0;
    let checkedInTeams = 0;
    let active = 0;
    let participants = 0;
    let whatsappMissing = 0;
    let verifiedVeg = 0;
    let verifiedNonVeg = 0;
    const seats = new Map<string, { active: number; verified: number }>();
    for (const { registration: r, members } of bundles) {
      if (r.status === 'rejected') continue;
      active += 1;
      participants += members.length;
      if (!r.details?.whatsappJoinedAt) whatsappMissing += 1;
      const seat = seats.get(r.eventId) || { active: 0, verified: 0 };
      seat.active += 1;
      if (r.status === 'pending') pending += 1;
      else if (r.status === 'reupload_required') reupload += 1;
      else if (r.status === 'waitlisted') waitlisted += 1;
      else if (r.status === 'verified') {
        verified += 1;
        seat.verified += 1;
        verifiedRevenue += r.totalFee;
        verifiedVeg += r.vegCount;
        verifiedNonVeg += r.nonVegCount;
        const present = members.filter((m) => Boolean(m.attendance)).length;
        checkedInMembers += present;
        if (present) checkedInTeams += 1;
      }
      seats.set(r.eventId, seat);
    }
    return {
      total: bundles.length, rejected: bundles.length - active, active, pending, reupload, waitlisted, verified, verifiedRevenue,
      checkedInMembers, checkedInTeams, participants, whatsappMissing, verifiedVeg, verifiedNonVeg, seats,
    };
  }, [bundles]);

  // Payment columns only matter when a track charges a fee or a team has already paid.
  const hasPaid = events.some((e) => e.baseFee > 0 || e.lunchFee > 0) || bundles.some((b) => b.registration.totalFee > 0);
  const bulkApprovable = bundles.filter(
    ({ registration: r }) => checkedIds.has(r.id) && r.status === 'pending' && r.totalFee <= 0
  );

  function clearFilters() {
    setSearchQuery('');
    setEventFilter('all');
    setStatusFilter('all');
    setLunchFilter('all');
    setWhatsappFilter('all');
    setDateFrom('');
    setDateTo('');
    setSortOrder('newest');
  }

  function showOnly(patch: { status?: string; whatsapp?: string }) {
    clearFilters();
    if (patch.status) setStatusFilter(patch.status);
    if (patch.whatsapp) setWhatsappFilter(patch.whatsapp);
    setTab('queue');
  }

  async function handleWhatsapp(joined: boolean) {
    if (!selectedBundle || savingWhatsapp) return;
    const { id, teamCode } = selectedBundle.registration;
    setSavingWhatsapp(true);
    setDecisionNote(null);
    overviewSequence.current += 1;
    try {
      const res = await fetchAdmin(`/api/admin/registrations/${id}/whatsapp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ joined }),
      });
      const { registration } = await res.json();
      overviewSequence.current += 1;
      setBundles((current) => current.map((item) => (item.registration.id === id ? { ...item, registration } : item)));
      setActionMsg(`${teamCode}: WhatsApp group marked as ${joined ? 'joined' : 'not joined'}.`);
    } catch (error) {
      setActionMsg(error instanceof Error ? error.message : 'WhatsApp status was not saved.');
    } finally {
      setSavingWhatsapp(false);
    }
  }

  async function approveSelected() {
    if (!bulkApprovable.length || bulkApproving) return;
    const missing = bulkApprovable.filter((b) => !b.registration.details?.whatsappJoinedAt).length;
    const confirmed = window.confirm(
      `Approve ${bulkApprovable.length} team(s)? Each team leader is emailed when SMTP is set up.` +
        (missing ? `\n\n${missing} of them have not confirmed the WhatsApp group. Their QR pass on the website stays locked until they do.` : '')
    );
    if (!confirmed) return;
    setBulkApproving(true);
    const failed: string[] = [];
    // One at a time so slots are assigned in order.
    for (const { registration } of [...bulkApprovable].reverse()) {
      try {
        await fetchAdmin(`/api/admin/registrations/${registration.id}/decision`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision: 'approve' }),
        });
      } catch (error) {
        if (!activeToken.current) break;
        failed.push(`${registration.teamCode} (${error instanceof Error ? error.message : 'failed'})`);
      }
    }
    setBulkApproving(false);
    if (!activeToken.current) return;
    setCheckedIds(new Set());
    setActionMsg(
      `Approved ${bulkApprovable.length - failed.length} of ${bulkApprovable.length} team(s).` +
        (failed.length ? ` Not approved: ${failed.join(', ')}` : '')
    );
    await fetchOverview();
    onEventsUpdated();
  }

  async function copyWhatsappNumbers() {
    const numbers = new Set(
      filteredBundles.flatMap((b) =>
        b.members.map((m) => m.profile?.whatsappPhone || (m.slotRole === 'LEAD' ? b.registration.leaderPhone : '')).filter(Boolean)
      )
    );
    try {
      await navigator.clipboard.writeText([...numbers].map((n) => `+91${n}`).join('\n'));
      setActionMsg(`Copied ${numbers.size} WhatsApp numbers from the teams shown.`);
    } catch {
      setActionMsg('The browser blocked copying. Use the Excel export instead.');
    }
  }

  async function handleDecision(decision: 'approve' | 'reject' | 'reupload_required') {
    if (!selectedBundle || processingDecision) return;
    if (decision !== 'approve' && !rejectReason.trim()) {
      setDecisionNote({ tone: 'error', text: 'Enter a reason before rejecting or asking for changes.' });
      return;
    }
    const target = selectedBundle;
    const targetId = target.registration.id;
    const reason = rejectReason;
    setProcessingDecision(true);
    setActionMsg('');
    setDecisionNote(null);
    setLastApproval(null);
    overviewSequence.current += 1;
    try {
      const res = await fetchAdmin(`/api/admin/registrations/${targetId}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, reason }),
      });
      const json = await res.json();
      overviewSequence.current += 1;
      setBundles((current) =>
        current.map((item) =>
          item.registration.id === json.registration.id
            ? { ...item, registration: json.registration, proofs: json.proofs }
            : item
        )
      );
      setRejectReason('');
      onEventsUpdated();
      if (decision === 'approve' && json.registration.status === 'verified') {
        const index = filteredBundles.findIndex((bundle) => bundle.registration.id === targetId);
        const inReviewOrder = [...filteredBundles.slice(index + 1), ...filteredBundles.slice(0, Math.max(0, index))];
        const next = inReviewOrder.find(
          ({ registration }) => registration.id !== targetId && registration.status === 'pending'
        );
        const { groupName, slotNumber } = json.registration;
        const seat = slotNumber ? ` · ${groupName ? groupName + ' · ' : ''}Slot ${slotNumber}` : '';
        setLastApproval({
          id: targetId,
          text: `${target.registration.teamCode} approved${seat}`,
          nextTeamCode: next?.registration.teamCode,
          emailNote: json.emailNote,
        });
        if (next) selectRegistration(next.registration.id);
      } else {
        const label =
          decision === 'reject' ? 'Rejected.' : decision === 'reupload_required' ? 'Re-upload requested.' : 'Decision saved.';
        setDecisionNote({ tone: 'ok', text: `${target.registration.teamCode}: ${label} ${json.emailNote || ''}` });
        setActionMsg(`${target.registration.teamCode} updated to ${String(json.registration.status).toUpperCase()}.`);
      }
    } catch (err) {
      setDecisionNote({ tone: 'error', text: err instanceof Error ? err.message : 'Action failed. Nothing was changed.' });
    } finally {
      setProcessingDecision(false);
    }
  }

  async function deleteRecords(ids: string[]) {
    if (ids.length === 0 || deleting) return;
    const label =
      ids.length === 1
        ? bundles.find((b) => b.registration.id === ids[0])?.registration.teamCode || 'this record'
        : `${ids.length} records`;
    const confirmed = window.confirm(
      `Permanently delete ${label}?\n\nThis removes the team, its roster, payment proof and history. It cannot be undone.`
    );
    if (!confirmed) return;
    setDeleting(true);
    setActionMsg('');
    try {
      const res = await fetchAdmin('/api/admin/registrations/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      const json = await res.json();
      const gone = new Set(ids);
      setBundles((current) => current.filter((b) => !gone.has(b.registration.id)));
      setCheckedIds(new Set());
      if (selectedId && gone.has(selectedId)) setSelectedId(null);
      setLastApproval((current) => (current && gone.has(current.id) ? null : current));
      setActionMsg(`Deleted ${json.deleted ?? ids.length} record(s).`);
      onEventsUpdated();
    } catch (error) {
      setActionMsg(error instanceof Error ? error.message : 'Delete failed. Please try again.');
    } finally {
      setDeleting(false);
    }
  }

  function toggleChecked(id: string) {
    setCheckedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleResendEmail(regId: string) {
    setActionMsg('');
    try {
      const res = await fetchAdmin(`/api/admin/registrations/${regId}/resend-email`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      setActionMsg(
        json.ok ? 'Confirmation email re-sent to Team Leader.' : `Email not sent: ${json.error || 'SMTP not configured.'}`
      );
      await fetchOverview();
    } catch (error) {
      setActionMsg(error instanceof Error ? `Email resend failed: ${error.message}` : 'Failed to trigger email resend.');
    }
  }

  function setQrNoticeFor(eventId: string, notice: { tone: 'ok' | 'error'; text: string } | null) {
    setQrNotice((prev) => {
      const next = { ...prev };
      if (notice) next[eventId] = notice;
      else delete next[eventId];
      return next;
    });
  }

  async function handleQrUpload(eventId: string, file: File | undefined) {
    if (!file || uploadingQrFor) return;
    setUploadingQrFor(eventId);
    setActionMsg('');
    setQrNoticeFor(eventId, null);
    try {
      const prepared = await compressScreenshot(file);
      const fd = new FormData();
      fd.append('qr', prepared);
      const res = await fetchAdmin(`/api/admin/events/${eventId}/qr`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const json = await res.json().catch(() => null);
      if (!json || typeof json.qrImageUrl !== 'string' || !json.qrImageUrl) {
        throw new Error('The server did not confirm the QR was saved. Please try again.');
      }
      const time = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      setQrNoticeFor(eventId, { tone: 'ok', text: `QR uploaded and saved at ${time}. Participant view is shown below.` });
      setActionMsg('Official UPI QR image updated.');
      setQrPreviewFor(eventId);
      await fetchOverview();
      onEventsUpdated();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'QR upload failed. Please try again.';
      setQrNoticeFor(eventId, { tone: 'error', text: `Upload failed: ${message}` });
      setActionMsg(message);
    } finally {
      setUploadingQrFor(null);
    }
  }

  async function handleQrRemove(eventId: string) {
    if (!window.confirm('Remove the uploaded QR image? Teams will see the UPI ID QR (if set) instead.')) return;
    await handleEventFieldUpdate(eventId, { qrImageUrl: '' });
    setQrNoticeFor(eventId, { tone: 'ok', text: 'QR image removed.' });
  }

  async function handleEventFieldUpdate(eventId: string, patch: Record<string, unknown>) {
    const current = events.find((evt) => evt.id === eventId) as unknown as Record<string, unknown> | undefined;
    if (current && Object.entries(patch).every(([key, value]) => current[key] === value)) return;
    try {
      const res = await fetchAdmin(`/api/admin/events/${eventId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        if (typeof patch.isOpen === 'boolean') {
          const { event } = (await res.json()) as { event: CampusEvent };
          setEvents((curr) => curr.map((item) => (item.id === eventId ? { ...item, isOpen: event.isOpen } : item)));
        }
        setActionMsg('Track configuration saved.');
        setQrNoticeFor(eventId, { tone: 'ok', text: 'Saved. Participants see the change immediately.' });
        await fetchOverview();
        onEventsUpdated();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Request failed. Please try again.';
      setActionMsg(message);
      setQrNoticeFor(eventId, { tone: 'error', text: `Not saved: ${message}` });
    }
  }

  async function changeRegistrationMode(event: CampusEvent) {
    if (savingRegistrationFor) return;
    setSavingRegistrationFor(event.id);
    try {
      const wantOpen = !event.isOpen;
      await handleEventFieldUpdate(event.id, { isOpen: wantOpen });
      // Read it back the way a visitor does, so the message reports what the website really shows.
      const live = await fetch('/api/events', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const shown = (live?.events as CampusEvent[] | undefined)?.find((e) => e.id === event.id);
      const blocked = wantOpen && shown && !shown.isOpen && registrationDeadlinePassed(shown);
      setActionMsg(
        !shown
          ? `${event.trackTitle}: the website could not be checked. Open System check.`
          : blocked
            ? `${event.trackTitle}: still closed because the deadline (${shown.registrationDeadline}) has passed. Change the date in Tracks & settings.`
            : shown.isOpen === wantOpen
              ? `${event.trackTitle}: checked on the website, registration is ${wantOpen ? 'open' : 'closed'}.`
              : `${event.trackTitle}: not changed. The website still shows registration as ${shown.isOpen ? 'open' : 'closed'}.`
      );
    } finally {
      setSavingRegistrationFor(null);
    }
  }

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (creatingEvent) return;
    setCreatingEvent(true);
    try {
      if (!newEvtTitle.trim() || !newEvtTrack.trim()) {
        setActionMsg('Enter a track title and problem statement label before publishing.');
        return;
      }
      const res = await fetchAdmin('/api/admin/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title: newEvtTitle,
          trackTitle: newEvtTrack,
          subtitle: newEvtSubtitle,
          maxTeams: newEvtMaxTeams,
          baseFee: newEvtBaseFee,
          lunchFee: 0,
          prizePoolTotal: newEvtPrize,
          venueLabel: newEvtVenue,
          eventDateLabel: newEvtDate,
        }),
      });
      if (res.ok) {
        setNewEvtTitle('');
        setNewEvtTrack('');
        setNewEvtSubtitle('');
        setActionMsg('New hackathon track created and published.');
        await fetchOverview();
        onEventsUpdated();
      }
    } catch (error) {
      setActionMsg(error instanceof Error ? error.message : 'Request failed. Please try again.');
    } finally {
      setCreatingEvent(false);
    }
  }

  function exportCsv() {
    const headers = [
      'Team ID',
      'Track',
      'Problem Statement',
      'Status',
      'Batch',
      'Slot',
      'Team Name',
      'Project Title',
      ...DETAIL_FIELDS.map(field => field.label),
      'Rules version', 'Rules acknowledged at', 'WhatsApp group confirmed at',
      'College',
      'Leader Phone',
      'Leader Email',
      'Total Fee (INR)',
      'Lunch Count',
      'Veg Meals',
      'Non-Veg Meals',
      'Latest UTR',
      'Roster (Slot: Name / Role / Student ID / College / Program)',
    ];
    const rows = filteredBundles.map((b) => [
      b.registration.teamCode,
      b.event.title,
      b.event.trackTitle,
      b.registration.status,
      b.registration.groupName || '',
      b.registration.slotNumber || '',
      b.registration.teamName,
      b.registration.projectTitle || '',
      ...DETAIL_FIELDS.map(field => b.registration.details?.[field.key] || ''),
      b.registration.details?.rulesVersion || '', b.registration.details?.acceptedAt || '', b.registration.details?.whatsappJoinedAt || '',
      b.registration.collegeName,
      b.registration.leaderPhone,
      b.registration.leaderEmail,
      b.registration.totalFee,
      b.registration.lunchCount,
      b.registration.vegCount,
      b.registration.nonVegCount,
      b.proofs[0]?.utrNumber || '',
      b.members
        .map(
          (m) =>
            `${m.slotRole}: ${m.fullName} (${[m.memberRole, m.participantId, m.collegeOverride, m.academicLevel].filter(Boolean).join(' / ')}) ${PROFILE_COLUMNS.map(([key,label]) => label + ': ' + (m.profile?.[key] || '')).join(' / ')}`
        )
        .join(' | '),
    ]);

    const csv = [headers, ...rows].map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `techhack-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (!token) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:py-16">
        <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="event-page-heading text-lg font-bold text-slate-900">{EVENT_BRAND} Staff Sign-In</h1>
              <p className="text-xs text-slate-500">Use your admin email/passcode or volunteer ID.</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-slate-700">
                Admin email or volunteer ID
              </label>
              <input
                id="admin-email"
                autoComplete="username"
                type="text"
                autoCapitalize="none"
                spellCheck={false}
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Email or volunteer ID"
                required
                className="mt-1 min-h-11 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <div>
              <label htmlFor="admin-pass" className="block text-xs font-medium text-slate-700">
                Password / Passcode
              </label>
              <div className="relative mt-1">
                <input
                  id="admin-pass"
                  autoComplete="current-password"
                  type={showLoginPass ? 'text' : 'password'}
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="min-h-11 w-full rounded-md border border-slate-300 px-3 py-2 pr-11 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPass((show) => !show)}
                  aria-label={showLoginPass ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-slate-800"
                >
                  {showLoginPass ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            {loginError && (
              <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{loginError}</div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="min-h-11 w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {loggingIn ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="break-all text-xs font-medium text-slate-500">
              {EVENT_BRAND} Administration · {adminEmail}
            </div>
            <h1 className="event-page-heading mt-1 text-2xl font-bold text-slate-900">Registration desk</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchOverview()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {showRegistrationControls && (
          <div className="no-print mt-4 grid gap-3 lg:grid-cols-2">
            {capacityLimitedEvents.map((event) => (
              <section
                key={event.id}
                aria-labelledby={`${event.slug}-registration-title`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4"
              >
                <div>
                  <h2 id={`${event.slug}-registration-title`} className="text-sm font-semibold text-slate-900">
                    {event.trackTitle} — {event.title}
                  </h2>
                  <p role="status" className="mt-1 text-xs font-medium text-slate-700">
                    {!event.isOpen
                      ? 'Closed manually'
                      : registrationDeadlinePassed(event)
                        ? `Closed · deadline was ${event.registrationDeadline}`
                        : event.registrationFull
                          ? 'Closed automatically · all slots full'
                          : `Open until ${event.registrationDeadline}`}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {kpis.seats.get(event.id)?.active ?? 0} of {event.maxTeams} team slots taken ·{' '}
                    {kpis.seats.get(event.id)?.verified ?? 0} approved
                  </p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(savingRegistrationFor)}
                  onClick={() => void changeRegistrationMode(event)}
                  className={`min-h-10 rounded-md px-3.5 text-xs font-semibold disabled:opacity-50 ${
                    event.isOpen ? 'border border-red-300 bg-white text-red-700 hover:bg-red-50' : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {savingRegistrationFor === event.id ? 'Saving…' : event.isOpen ? 'Close registration' : 'Open registration'}
                </button>
              </section>
            ))}
          </div>
        )}

        {!smtpConfigured && (
          <p role="status" className="no-print mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Confirmation emails are not being sent because SMTP settings are not configured. Teams can still check status
            and download passes from Track Status.
          </p>
        )}

        <div className="no-print mt-5 flex flex-wrap items-center gap-x-1 border-b border-slate-200">
          {([
            ['queue', kpis.pending > 0 ? `Review (${kpis.pending})` : 'Review'],
            ['rosters', 'Teams & participants'],
            ['check-in', kpis.checkedInMembers > 0 ? `Check-in (${kpis.checkedInMembers})` : 'Check-in'],
            ['volunteers', 'Volunteers'],
            ['announcements', 'Announcements'],
            ['events', 'Tracks & settings'],
            ['system', 'System check'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={tab === key}
              onClick={() => {
                setAnnouncementDraft(null);
                setActionMsg('');
                if (tab === 'check-in' && key !== 'check-in') void fetchOverview(token);
                setTab(key);
              }}
              className={`min-h-10 rounded-t-md border-b-2 px-3 py-2 text-xs font-semibold transition-colors sm:px-4 ${
                tab === key ? 'border-slate-900 bg-white text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {actionMsg && (
              <div role="status" aria-live="polite" className="no-print mt-4 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-800">
                {actionMsg}
              </div>
            )}

        {(tab === 'queue' || tab === 'rosters') && (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                {
                  label: 'All teams', value: kpis.total, tone: 'text-slate-900', apply: () => showOnly({}),
                  on: statusFilter === 'all' && whatsappFilter === 'all',
                  note: `${kpis.participants} active participants${kpis.rejected ? ` · ${kpis.rejected} rejected` : ''}`,
                },
                {
                  label: 'To review', value: kpis.pending, tone: 'text-amber-700', apply: () => showOnly({ status: 'pending' }),
                  on: statusFilter === 'pending',
                  note: [kpis.waitlisted && `${kpis.waitlisted} waitlisted`, kpis.reupload && `${kpis.reupload} re-upload`].filter(Boolean).join(' · ') || 'Waiting for a decision',
                },
                {
                  label: 'Approved', value: kpis.verified, tone: 'text-emerald-700', apply: () => showOnly({ status: 'verified' }),
                  on: statusFilter === 'verified',
                  note: `${kpis.checkedInMembers} members from ${kpis.checkedInTeams} teams checked in`,
                },
                {
                  label: 'WhatsApp not joined', value: kpis.whatsappMissing, tone: 'text-amber-700', apply: () => showOnly({ whatsapp: 'missing' }),
                  on: whatsappFilter === 'missing',
                  note: `${kpis.active - kpis.whatsappMissing} of ${kpis.active} active teams confirmed`,
                },
              ].map((card) => (
                <button
                  key={card.label}
                  type="button"
                  aria-pressed={card.on}
                  onClick={card.apply}
                  className={`rounded-lg border bg-white p-3.5 text-left hover:border-slate-500 ${card.on ? 'border-slate-900' : 'border-slate-200'}`}
                >
                  <span className="block text-xs font-medium text-slate-600">{card.label}</span>
                  <span className={`mt-1 block text-2xl font-bold tabular-nums ${card.tone}`}>{card.value}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">{card.note}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-600 tabular-nums">
              Approved meals: {kpis.verifiedVeg} veg, {kpis.verifiedNonVeg} non-veg
              {hasPaid && ` · Approved collections: ₹${kpis.verifiedRevenue.toLocaleString('en-IN')}`}
            </p>

            <fieldset aria-label="Registration filters" disabled={processingDecision} className="no-print mt-5 min-w-0 rounded-lg border border-slate-200 bg-white p-4">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div className="relative flex gap-2 sm:col-span-2">
                  <Search className="pointer-events-none absolute top-3 left-3 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Search registrations"
                    placeholder="Search team, project, college, email or phone"
                    className="min-h-10 w-full min-w-0 rounded border border-slate-300 py-2 pr-3 pl-8 text-xs focus:border-slate-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-expanded={showFilters}
                    aria-controls="admin-more-filters"
                    onClick={() => setShowFilters((open) => !open)}
                    className="min-h-10 shrink-0 rounded border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:hidden"
                  >
                    {showFilters ? 'Hide filters' : 'Filters'}
                  </button>
                </div>
                <div id="admin-more-filters" className={`${showFilters ? 'grid' : 'hidden'} gap-2 sm:contents`}>
                  <select aria-label="Filter by track" value={eventFilter} onChange={(e) => setEventFilter(e.target.value)} className="min-h-10 rounded border border-slate-300 p-2 text-xs">
                    <option value="all">All Tracks</option>
                    {events.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.trackTitle}: {e.title}
                      </option>
                    ))}
                  </select>
                  <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-10 rounded border border-slate-300 p-2 text-xs">
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="verified">Approved</option>
                    <option value="reupload_required">Re-upload Needed</option>
                    <option value="waitlisted">Waitlisted</option>
                    <option value="rejected">Rejected</option>
                  </select>
                  <select aria-label="Filter by lunch" value={lunchFilter} onChange={(e) => setLunchFilter(e.target.value)} className="min-h-10 rounded border border-slate-300 p-2 text-xs">
                    <option value="all">All lunch preferences</option>
                    <option value="yes">Lunch opted in</option>
                    <option value="no">No lunch</option>
                  </select>
                  <select aria-label="Filter by WhatsApp group" value={whatsappFilter} onChange={(e) => setWhatsappFilter(e.target.value)} className="min-h-10 rounded border border-slate-300 p-2 text-xs">
                    <option value="all">WhatsApp: all teams</option>
                    <option value="joined">WhatsApp: joined</option>
                    <option value="missing">WhatsApp: not joined</option>
                  </select>
                  <label className="flex items-center gap-2 text-xs text-slate-600">
                    From
                    <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="min-h-10 min-w-0 flex-1 rounded border border-slate-300 p-2" />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-600">
                    To
                    <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="min-h-10 min-w-0 flex-1 rounded border border-slate-300 p-2" />
                  </label>
                  <select aria-label="Sort registrations" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="min-h-10 rounded border border-slate-300 p-2 text-xs">
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="team">Team name A–Z</option>
                  </select>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span role="status">Showing {filteredBundles.length} of {bundles.length} teams · dates in IST · exports use these filters</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={clearFilters} className="min-h-9 px-2 font-medium text-slate-900 hover:underline">
                    Clear filters
                  </button>
                  {([
                    [exporting ? 'Preparing…' : 'Excel', Download, () => void exportReport('xlsx')],
                    ['PDF', Download, () => void exportReport('pdf')],
                    ['CSV', Download, exportCsv],
                    ['Print', Printer, () => window.print()],
                    ['Copy WhatsApp numbers', Copy, () => void copyWhatsappNumbers()],
                  ] as const).map(([label, Icon, run]) => (
                    <button
                      key={label}
                      type="button"
                      disabled={exporting || loading || !filteredBundles.length}
                      onClick={run}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
                    </button>
                  ))}
                </div>
              </div>
            </fieldset>
          </>
        )}

        {tab === 'check-in' && (
          <div className="mt-6">
            <CheckInDesk token={token} onSessionExpired={handleLogout} onAttendanceChange={() => void fetchOverview(token)} />
          </div>
        )}
        {tab === 'volunteers' && (
          <div className="mt-6">
            <VolunteerAccounts token={token} onSessionExpired={handleLogout} />
          </div>
        )}

        {tab === 'queue' && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div ref={queueRef} className="min-w-0 scroll-mt-20 rounded-lg border border-slate-200 bg-white lg:col-span-7">
              <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5">
                <h2 className="text-sm font-semibold text-slate-900">Teams to review</h2>
                <div role="group" aria-label="Quick review filters" className="flex gap-1.5">
                  {([['pending', 'Pending'], ['verified', 'Approved']] as const).map(([status, label]) => (
                    <button
                      key={status}
                      type="button"
                      disabled={processingDecision}
                      aria-pressed={statusFilter === status}
                      onClick={() => {
                        const nextStatus = statusFilter === status ? 'all' : status;
                        setStatusFilter(nextStatus);
                        if (nextStatus !== 'all' && selectedBundle?.registration.status !== nextStatus) {
                          const first = filterAdminRegistrations(bundles, { ...filters, status: nextStatus })[0];
                          selectRegistration(first?.registration.id ?? null);
                        }
                      }}
                      className={`rounded border px-3 py-1 text-xs font-semibold ${
                        statusFilter === status
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {checkedIds.size > 0 && (
                <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800">
                  <span>{checkedIds.size} selected</span>
                  <span className="flex gap-2">
                    <button type="button" onClick={() => setCheckedIds(new Set())} className="min-h-9 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium hover:bg-slate-100">
                      Clear selection
                    </button>
                    <button
                      type="button"
                      disabled={bulkApproving || deleting || !bulkApprovable.length}
                      title={bulkApprovable.length ? undefined : 'Select pending teams on a free track. Paid teams need an individual payment check.'}
                      onClick={() => void approveSelected()}
                      className="min-h-9 rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {bulkApproving ? 'Approving…' : `Approve pending (${bulkApprovable.length})`}
                    </button>
                    <button
                      type="button"
                      disabled={deleting || bulkApproving}
                      onClick={() => void deleteRecords([...checkedIds])}
                      className="min-h-9 rounded border border-red-300 bg-white px-2.5 py-1 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      {deleting ? 'Deleting…' : `Delete selected (${checkedIds.size})`}
                    </button>
                  </span>
                </div>
              )}

              {filteredBundles.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">{bundles.length ? 'No teams match these filters.' : 'No teams have registered yet.'}</div>
              ) : (
                <div role="region" aria-label="Registration queue" tabIndex={0} className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                        <th className="w-8 px-3 py-2.5">
                          <input
                            type="checkbox"
                            aria-label="Select all shown records"
                            checked={filteredBundles.length > 0 && filteredBundles.every((b) => checkedIds.has(b.registration.id))}
                            onChange={(e) =>
                              setCheckedIds(e.target.checked ? new Set(filteredBundles.map((b) => b.registration.id)) : new Set())
                            }
                          />
                        </th>
                        <th className="px-3 py-2.5 font-medium">Team ID</th>
                        <th className="px-3 py-2.5 font-medium">Team &amp; Track</th>
                        <th className="hidden px-3 py-2.5 font-medium sm:table-cell">WhatsApp</th>
                        {hasPaid && <th className="hidden px-3 py-2.5 font-medium sm:table-cell">Payment</th>}
                        <th className="px-3 py-2.5 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredBundles.map((b) => {
                        const isSel = b.registration.id === selectedId;
                        const utr = b.proofs[0]?.utrNumber || '—';
                        return (
                          <tr
                            key={b.registration.id}
                            onClick={() => {
                              if (!processingDecision) openRegistration(b.registration.id);
                            }}
                            className={`cursor-pointer transition-colors ${isSel ? 'bg-slate-100' : 'hover:bg-slate-50'}`}
                          >
                            <td className="w-8 px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                aria-label={`Select ${b.registration.teamCode}`}
                                checked={checkedIds.has(b.registration.id)}
                                onChange={() => toggleChecked(b.registration.id)}
                              />
                            </td>
                            <td className="px-3 py-2.5 font-mono font-semibold whitespace-nowrap text-slate-900">
                              <button
                                type="button"
                                disabled={processingDecision}
                                aria-current={isSel ? 'true' : undefined}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  openRegistration(b.registration.id);
                                }}
                                className="text-slate-900 underline-offset-2 hover:underline"
                              >
                                {b.registration.teamCode}
                              </button>
                            </td>
                            <td className="px-2 py-2.5 sm:px-3">
                              <div className="font-medium text-slate-900">{b.registration.teamName}</div>
                              <div className="text-xs text-slate-500">
                                {b.event.trackTitle} · {b.registration.collegeName}
                              </div>
                              <div className="mt-1 sm:hidden">
                                WhatsApp: <WhatsAppBadge joinedAt={b.registration.details?.whatsappJoinedAt} />
                                {b.registration.totalFee > 0 && <span className="ml-2">₹{b.registration.totalFee}</span>}
                              </div>
                            </td>
                            <td className="hidden px-3 py-2.5 sm:table-cell">
                              <WhatsAppBadge joinedAt={b.registration.details?.whatsappJoinedAt} />
                            </td>
                            {hasPaid && (
                              <td className="hidden px-3 py-2.5 whitespace-nowrap text-slate-700 tabular-nums sm:table-cell">
                                {b.registration.totalFee > 0 ? `₹${b.registration.totalFee} · ${utr}` : 'Free'}
                              </td>
                            )}
                            <td className="px-3 py-2.5 sm:whitespace-nowrap">
                              <span
                                className={`inline-block rounded px-2 py-0.5 text-xs font-semibold uppercase sm:whitespace-nowrap ${
                                  b.registration.status === 'verified'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : b.registration.status === 'pending'
                                      ? 'bg-amber-50 text-amber-700'
                                      : b.registration.status === 'reupload_required'
                                        ? 'bg-orange-50 text-orange-700'
                                        : b.registration.status === 'waitlisted'
                                          ? 'bg-sky-50 text-sky-700'
                                          : 'bg-red-50 text-red-700'
                                }`}
                              >
                                {b.registration.status === 'verified'
                                  ? `Approved${b.registration.slotNumber ? ` (${b.registration.slotNumber})` : ''}`
                                  : b.registration.status.replace(/_/g, ' ')}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div
              ref={inspectorRef}
              className={`min-w-0 scroll-mt-20 rounded-lg border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-5 ${
                !selectedBundle && !lastApproval ? 'hidden lg:block' : ''
              }`}
            >
              {lastApproval && (
                <div className="no-print mb-4 grid gap-2 rounded border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                  <p ref={approvalNotice} tabIndex={-1} role="status" className="font-semibold">
                    {lastApproval.text}
                  </p>
                  <p>
                    {lastApproval.nextTeamCode
                      ? `Next pending team opened · ${lastApproval.nextTeamCode}`
                      : 'No other pending teams match these filters.'}
                  </p>
                  {lastApproval.emailNote && <p>{lastApproval.emailNote}</p>}
                  <button
                    type="button"
                    disabled={processingDecision || !bundles.some(({ registration }) => registration.id === lastApproval.id)}
                    onClick={() => {
                      setStatusFilter('verified');
                      selectRegistration(lastApproval.id);
                    }}
                    className="w-fit rounded border border-emerald-300 bg-white px-2.5 py-1.5 font-semibold hover:bg-emerald-100 disabled:opacity-50"
                  >
                    View approved registration
                  </button>
                </div>
              )}
              {!selectedBundle ? (
                <div className="flex h-full min-h-[320px] flex-col items-center justify-center text-center text-xs text-slate-500">
                  Select a team row from the queue to check its details{hasPaid ? ', payment proof' : ''} and WhatsApp
                  status, then approve or reject it.
                </div>
              ) : (
                <div>
                  <button
                    type="button"
                    onClick={() => queueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="no-print mb-3 inline-flex min-h-9 items-center text-xs font-semibold text-slate-700 hover:underline lg:hidden"
                  >
                    ← Back to team list
                  </button>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-bold text-slate-700">{selectedBundle.registration.teamCode}</div>
                      <h2 className="text-base font-bold text-slate-900">{selectedBundle.registration.teamName}</h2>
                      {selectedBundle.registration.details && <details className="mt-3 text-xs"><summary className="cursor-pointer font-semibold">Project, leader profile &amp; rules acknowledgement</summary>
                        <dl className="reg-review">{DETAIL_FIELDS.map(field => <div key={field.key}><dt>{field.label}</dt><dd>{selectedBundle.registration.details?.[field.key] || 'Not provided'}</dd></div>)}
                          <div><dt>Rules version</dt><dd>{selectedBundle.registration.details.rulesVersion || 'Not recorded'}</dd></div>
                          <div><dt>Acknowledged at</dt><dd>{selectedBundle.registration.details.acceptedAt || 'Not recorded'}</dd></div>
                        </dl></details>}
                      {selectedBundle.registration.projectTitle && (
                        <div className="text-xs text-slate-700">Project: {selectedBundle.registration.projectTitle}</div>
                      )}
                      <div className="break-all text-xs text-slate-500">
                        Leader:{' '}
                        <a href={`tel:${selectedBundle.registration.leaderPhone}`} className="hover:underline">
                          {selectedBundle.registration.leaderPhone}
                        </a>{' '}
                        · {selectedBundle.registration.leaderEmail}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleResendEmail(selectedBundle.registration.id)}
                        className="inline-flex min-h-9 items-center gap-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Mail className="h-3 w-3" />
                        Resend Email
                      </button>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => void deleteRecords([selectedBundle.registration.id])}
                        className="inline-flex min-h-9 items-center gap-1 rounded border border-red-300 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 rounded border border-slate-200 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        WhatsApp group <WhatsAppBadge joinedAt={selectedBundle.registration.details?.whatsappJoinedAt} />
                      </span>
                      <span className="no-print flex flex-wrap gap-1.5">
                        {!selectedBundle.registration.details?.whatsappJoinedAt && (
                          <a
                            href={whatsappReminderUrl(selectedBundle.registration)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-9 items-center gap-1 rounded border border-slate-300 px-2.5 font-medium text-slate-800 hover:bg-slate-50"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> Send reminder
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={savingWhatsapp}
                          onClick={() => void handleWhatsapp(!selectedBundle.registration.details?.whatsappJoinedAt)}
                          className="min-h-9 rounded border border-slate-300 px-2.5 font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {savingWhatsapp ? 'Saving…' : selectedBundle.registration.details?.whatsappJoinedAt ? 'Mark not joined' : 'Mark joined'}
                        </button>
                      </span>
                    </div>
                    <p className="mt-1.5 text-slate-600">
                      {selectedBundle.registration.details?.whatsappJoinedAt
                        ? 'Confirmed by the leader or an organiser. If the number is not in the group, mark it as not joined.'
                        : 'The QR pass on the website stays locked until this is confirmed.'}
                    </p>
                  </div>

                  {selectedBundle.registration.totalFee > 0 && <div className="mt-3 grid grid-cols-3 gap-2 rounded bg-slate-50 p-3 text-xs">
                    <div>
                      <div className="text-xs text-slate-500">Expected Fee</div>
                      <div className="font-mono font-bold text-slate-900 tabular-nums">
                        ₹{selectedBundle.registration.totalFee}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">UTR Reference</div>
                      <div className="font-mono font-semibold break-all text-slate-900">
                        {selectedBundle.proofs[0]?.utrNumber || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Meals</div>
                      <div className="font-mono text-slate-800 tabular-nums">
                        {selectedBundle.registration.vegCount}V / {selectedBundle.registration.nonVegCount}NV
                      </div>
                    </div>
                  </div>}

                  <div className="mt-3 rounded border border-slate-200 p-3 text-xs">
                    <div className="flex flex-wrap justify-between gap-1 text-slate-500">
                      <span>
                        {selectedBundle.event.title} · {selectedBundle.registration.collegeName}
                      </span>
                      <span>
                        Email:{' '}
                        {selectedBundle.registration.lastEmailStatus === 'sent'
                          ? 'Sent'
                          : selectedBundle.registration.lastEmailStatus === 'pending_send'
                            ? 'Pending'
                            : 'Not delivered'}
                      </span>
                      <span>
                        Status:{' '}
                        <strong className="text-slate-800">
                          {selectedBundle.registration.status === 'verified'
                            ? 'Approved'
                            : selectedBundle.registration.status.replace(/_/g, ' ')}
                        </strong>
                        {selectedBundle.registration.slotNumber
                          ? ` · ${selectedBundle.registration.groupName} ${selectedBundle.registration.slotNumber}`
                          : ''}
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1">
                      {selectedBundle.members.map((m) => (
                        <li key={m.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="w-10 font-mono font-semibold text-slate-500">{m.slotRole}</span>
                          <span className="text-slate-900">{m.fullName}</span>
                          <span className="text-slate-500">
                            {m.memberRole} · {m.participantId}
                          </span>
                          {m.attendance && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-emerald-800">
                              Checked in ({m.attendance.checkedInBy})
                            </span>
                          )}
                          <div className="basis-full text-slate-500">
                            {[m.collegeOverride, m.academicLevel].filter(Boolean).join(' · ')}
                            {m.wantsLunch && ` · ${m.dietType === 'NON_VEG' ? 'Non-veg' : 'Veg'} meal`}
                            <MemberProfile profile={m.profile} />
                          </div>
                        </li>
                      ))}
                    </ul>
                    {selectedBundle.registration.rejectionReason && (
                      <p className="mt-2 text-orange-700">Last note: {selectedBundle.registration.rejectionReason}</p>
                    )}
                  </div>

                  {selectedBundle.registration.totalFee <= 0 && selectedBundle.proofs.length === 0 ? (
                    <div className="mt-4 rounded border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800">
                      <strong>Free registration</strong> · no payment to check.
                    </div>
                  ) : (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                      <span>Payment Screenshot ({selectedBundle.proofs[0]?.upiApp || 'UPI'})</span>
                      {selectedBundle.latestProofUrl && (
                        <button type="button" onClick={() => setZoomImage((z) => !z)} className="text-slate-900 underline">
                          {zoomImage ? 'Fit Preview' : 'Zoom Screenshot'}
                        </button>
                      )}
                    </div>

                    {selectedBundle.latestProofUrl ? (
                      <div className="mt-1.5 overflow-auto rounded border border-slate-200 bg-slate-100 p-2 text-center">
                        <ProtectedProofImage
                          key={selectedBundle.latestProofUrl}
                          url={selectedBundle.latestProofUrl}
                          token={token}
                          zoom={zoomImage}
                        />
                      </div>
                    ) : (
                      <div className="mt-1.5 rounded border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-400">
                        No screenshot attached.
                      </div>
                    )}
                  </div>
                  )}

                  <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      aria-label="Reason or note for the team"
                      placeholder="Reason for the team (required to reject)"
                      className="min-h-10 w-full rounded border border-slate-300 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                    />
                    <div role="group" aria-label="Common reasons" className="flex flex-wrap gap-1.5">
                      {[
                        'College ID or student details could not be verified.',
                        'Duplicate registration for this team.',
                        'Team details are incomplete. Please register again.',
                      ].map((reason) => (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => setRejectReason(reason)}
                          className="min-h-8 rounded border border-slate-300 px-2 text-left text-xs text-slate-700 hover:bg-slate-50"
                        >
                          {reason.split('.')[0]}
                        </button>
                      ))}
                    </div>
                    {decisionNote && (
                      <p
                        role={decisionNote.tone === 'error' ? 'alert' : 'status'}
                        className={`rounded border px-3 py-2 text-xs ${
                          decisionNote.tone === 'ok'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-red-200 bg-red-50 text-red-700'
                        }`}
                      >
                        {decisionNote.text}
                      </p>
                    )}
                    <div className={`admin-review-actions grid gap-2 ${selectedBundle.registration.totalFee <= 0 && selectedBundle.proofs.length === 0 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
                      <button
                        type="button"
                        disabled={processingDecision || bulkApproving || selectedBundle.registration.status === 'verified'}
                        onClick={() => void handleDecision('approve')}
                        className="inline-flex min-h-10 items-center justify-center gap-1 rounded bg-emerald-700 px-2 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {processingDecision ? 'Saving…' : selectedBundle.registration.status === 'verified' ? 'Approved' : 'Approve'}
                      </button>
                      {!(selectedBundle.registration.totalFee <= 0 && selectedBundle.proofs.length === 0) && (
                      <button
                        type="button"
                        disabled={processingDecision}
                        onClick={() => void handleDecision('reupload_required')}
                        className="min-h-10 rounded border border-amber-400 bg-amber-50 px-2 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                      >
                        Re-upload
                      </button>
                      )}
                      <button
                        type="button"
                        disabled={processingDecision || bulkApproving || selectedBundle.registration.status === 'rejected'}
                        onClick={() => void handleDecision('reject')}
                        className="inline-flex min-h-10 items-center justify-center gap-1 rounded bg-red-600 px-2 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'rosters' && (
          <div className="mt-6 rounded-lg border border-slate-200 bg-white">
            {filteredBundles.length === 0 && (
              <p className="p-10 text-center text-xs text-slate-500">No registrations match the current filters.</p>
            )}
            <ul className="divide-y divide-slate-100 md:hidden">
              {filteredBundles.map((b) => (
                <li key={b.registration.id} className="p-4 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-mono font-bold text-slate-900">{b.registration.teamCode}</div>
                      <div className="text-xs text-slate-500">
                        {b.registration.slotNumber
                          ? `${b.registration.groupName} · ${b.registration.slotNumber}`
                          : b.registration.status.replace(/_/g, ' ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void deleteRecords([b.registration.id])}
                      className="inline-flex min-h-8 items-center gap-1 rounded border border-red-200 px-2.5 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                  <div className="mt-2 font-semibold text-slate-900">{b.registration.teamName}</div>
                  {b.registration.projectTitle && <div className="text-slate-700">{b.registration.projectTitle}</div>}
                  <div className="text-xs text-slate-500">
                    {b.event.trackTitle} · {b.registration.collegeName}
                  </div>
                  <ul className="mt-2 space-y-1 rounded bg-slate-50 p-2 text-xs">
                    {b.members.map((m) => (
                      <li key={m.id}>
                        <span className="font-mono font-semibold text-slate-700">[{m.slotRole}]</span> {m.fullName} ·{' '}
                        <strong>{m.memberRole}</strong> · <span className="font-mono">{m.participantId}</span>
                        <div className="text-slate-500">{[m.collegeOverride, m.academicLevel].filter(Boolean).join(' · ')}
                            <MemberProfile profile={m.profile} /></div>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 text-xs">
                    WhatsApp: <WhatsAppBadge joinedAt={b.registration.details?.whatsappJoinedAt} />
                  </div>
                  <div className="mt-2 font-mono text-xs text-slate-700">
                    Meals: {b.registration.vegCount} Veg / {b.registration.nonVegCount} NV
                  </div>
                </li>
              ))}
            </ul>
            <div role="region" aria-label="Team rosters" tabIndex={0} className={`hidden overflow-x-auto ${filteredBundles.length ? 'md:block' : ''}`}>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-4 py-3 font-medium">Team ID &amp; Slot</th>
                    <th className="px-4 py-3 font-medium">Team / Project / College</th>
                    <th className="px-4 py-3 font-medium">Leader Contact</th>
                    <th className="px-4 py-3 font-medium">Members (Name · Role · ID)</th>
                    <th className="px-4 py-3 font-medium">Meals</th>
                    <th className="px-4 py-3 font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBundles.map((b) => (
                    <tr key={b.registration.id} className="align-top">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-slate-900">{b.registration.teamCode}</div>
                        <div className="text-xs text-slate-500">
                          {b.registration.slotNumber ? `${b.registration.groupName} · ${b.registration.slotNumber}` : b.registration.status}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{b.registration.teamName}</div>
                        {b.registration.projectTitle && <div className="text-xs text-slate-700">{b.registration.projectTitle}</div>}
                        <div className="text-xs text-slate-500">
                          {b.event.trackTitle} · {b.registration.collegeName}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        <div>{b.registration.leaderPhone}</div>
                        <div className="font-sans text-slate-500">{b.registration.leaderEmail}</div>
                        <div className="mt-1.5 font-sans">
                          WhatsApp: <WhatsAppBadge joinedAt={b.registration.details?.whatsappJoinedAt} />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <ul className="space-y-0.5 text-xs">
                          {b.members.map((m) => (
                            <li key={m.id}>
                              <span className="font-mono font-semibold text-slate-700">[{m.slotRole}]</span> {m.fullName} ·{' '}
                              <strong>{m.memberRole}</strong> · <span className="font-mono">{m.participantId}</span>
                              {m.attendance && (
                                <span className="ml-1.5 inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-semibold text-emerald-800">
                                  Checked in ({m.attendance.checkedInBy})
                                </span>
                              )}
                              <div className="text-slate-500">
                                {[m.collegeOverride, m.academicLevel].filter(Boolean).join(' · ')}
                            <MemberProfile profile={m.profile} />
                              </div>
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">
                        {b.registration.vegCount} Veg / {b.registration.nonVegCount} NV
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => void deleteRecords([b.registration.id])}
                          className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'announcements' && (
          <AdminAnnouncements request={fetchAdmin} events={events} smtpConfigured={smtpConfigured} draft={announcementDraft} />
        )}
        {tab === 'system' && <AdminSystemCheck request={fetchAdmin} />}

        {tab === 'events' && (
          <div className="mt-6 space-y-6">
            <AdminStatementControl
              request={fetchAdmin}
              onChanged={onEventsUpdated}
              onAnnounce={() => {
                setAnnouncementDraft({
                  title: 'Problem statements are now open',
                  message: 'Both problem statements are now available on the website. Open the Problem statements section, read your chosen challenge in full and start planning with your team.',
                });
                setTab('announcements');
              }}
            />
            <div className="grid gap-6 md:grid-cols-2">
              {events.map((evt) => (
                <div key={evt.id} className="rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <div className="text-xs font-semibold text-slate-500">{evt.trackTitle}</div>
                      <h3 className="text-base font-bold text-slate-900">{evt.title}</h3>
                    </div>
                    {hasRegistrationCapacityLimit(evt.slug) ? (
                      <span className="rounded bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {!evt.isOpen || evt.registrationFull || registrationDeadlinePassed(evt) ? 'Closed' : 'Open'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleEventFieldUpdate(evt.id, { isOpen: !evt.isOpen })}
                        className={`rounded px-2.5 py-1 text-xs font-semibold ${
                          evt.isOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {evt.isOpen ? 'Open' : 'Closed'}
                      </button>
                    )}
                  </div>

                  <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
                    <label className="text-xs text-slate-600 sm:col-span-2">
                      Registration closes
                      <input
                        type="text"
                        defaultValue={evt.registrationDeadline}
                        onBlur={(e) => {
                          const value = e.target.value.trim();
                          if (value) void handleEventFieldUpdate(evt.id, { registrationDeadline: value });
                        }}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <span className="mt-1 block text-slate-500">
                        {registrationDeadlineTime(evt.registrationDeadline) === null
                          ? 'No full date found, so registration will not close by date. Use a date such as 15 January 2027.'
                          : registrationDeadlinePassed(evt)
                            ? 'This date has passed, so registration is closed. Change the date to reopen it.'
                            : 'Registration closes by itself at the end of this day (IST).'}
                      </span>
                    </label>
                    <div>
                      <label className="block text-xs text-slate-500">Official UPI ID (VPA)</label>
                      <input
                        type="text"
                        defaultValue={evt.upiVpa}
                        onBlur={(e) => void handleEventFieldUpdate(evt.id, { upiVpa: e.target.value.trim() })}
                        placeholder="collegename@sbi"
                        autoComplete="off"
                        spellCheck={false}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500">UPI Payee Name</label>
                      <input
                        type="text"
                        defaultValue={evt.upiPayeeName}
                        onBlur={(e) => void handleEventFieldUpdate(evt.id, { upiPayeeName: e.target.value.trim() })}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500">Entry Fee per Team (₹)</label>
                      <input
                        type="number"
                        min={0}
                        defaultValue={evt.baseFee}
                        onBlur={(e) => {
                          const value = Number(e.target.value);
                          if (e.target.value !== '' && Number.isFinite(value) && value >= 0) {
                            void handleEventFieldUpdate(evt.id, { baseFee: value });
                          }
                        }}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500">Lunch Add-on per Team (₹)</label>
                      <input
                        type="number"
                        min={0}
                        defaultValue={evt.lunchFee}
                        onBlur={(e) => {
                          const value = Number(e.target.value);
                          if (e.target.value !== '' && Number.isFinite(value) && value >= 0) {
                            void handleEventFieldUpdate(evt.id, { lunchFee: value });
                          }
                        }}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500">Venue Label</label>
                      <input
                        type="text"
                        defaultValue={evt.venueLabel}
                        onBlur={(e) => void handleEventFieldUpdate(evt.id, { venueLabel: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500">Event Date Label</label>
                      <input
                        type="text"
                        defaultValue={evt.eventDateLabel}
                        onBlur={(e) => void handleEventFieldUpdate(evt.id, { eventDateLabel: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500">Max Teams</label>
                      <input
                        type="number"
                        defaultValue={evt.maxTeams}
                        onBlur={(e) =>
                          void handleEventFieldUpdate(evt.id, { maxTeams: Number(e.target.value) || 30 })
                        }
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
                    <div className="flex min-w-0 items-center gap-3 text-xs text-slate-600">
                      {evt.qrImageUrl && (
                        <a
                          href={evt.qrImageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 rounded border border-slate-200 bg-white p-1"
                        >
                          <img
                            src={evt.qrImageUrl}
                            alt={`Uploaded UPI QR for ${evt.title}`}
                            referrerPolicy="no-referrer"
                            onLoad={() => setBrokenQrPreview((prev) => ({ ...prev, [evt.id]: '' }))}
                            onError={() => setBrokenQrPreview((prev) => ({ ...prev, [evt.id]: evt.qrImageUrl }))}
                            className="h-20 w-20 object-contain"
                          />
                        </a>
                      )}
                      <div>
                        <div>{evt.qrImageUrl ? 'Static UPI QR Uploaded' : 'No Static QR Image Uploaded'}</div>
                        {evt.qrImageUrl ? (
                          <div className="mt-1 flex gap-3 text-xs font-medium">
                            <a href={evt.qrImageUrl} target="_blank" rel="noreferrer" className="text-slate-900 underline">
                              View full size
                            </a>
                            <button type="button" onClick={() => void handleQrRemove(evt.id)} className="text-red-700 hover:underline">
                              Remove
                            </button>
                          </div>
                        ) : (
                          <div className="mt-1 text-xs text-slate-500">
                            {evt.upiVpa ? 'Teams see a QR generated from the UPI VPA.' : 'Not needed while the entry fee is ₹0. For a paid track, upload a QR or set a UPI ID.'}
                          </div>
                        )}
                      </div>
                    </div>
                    <label
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 ${
                        uploadingQrFor ? 'pointer-events-none opacity-50' : ''
                      }`}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingQrFor === evt.id ? 'Uploading…' : evt.qrImageUrl ? 'Replace QR' : 'Upload Official QR'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={Boolean(uploadingQrFor)}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          void handleQrUpload(evt.id, file);
                        }}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {evt.qrImageUrl && brokenQrPreview[evt.id] === evt.qrImageUrl && (
                    <p role="alert" className="mt-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      The QR image URL failed to load. Check storage bucket visibility and upload again.
                    </p>
                  )}
                  {qrNotice[evt.id] && (
                    <p
                      role="status"
                      className={`mt-3 rounded border px-3 py-2 text-xs ${
                        qrNotice[evt.id].tone === 'ok'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-red-200 bg-red-50 text-red-700'
                      }`}
                    >
                      {qrNotice[evt.id].text}
                    </p>
                  )}

                  <div className="mt-3">
                    <button
                      type="button"
                      aria-expanded={qrPreviewFor === evt.id}
                      onClick={() => setQrPreviewFor((prev) => (prev === evt.id ? null : evt.id))}
                      className="text-xs font-semibold text-slate-900 underline"
                    >
                      {qrPreviewFor === evt.id ? 'Hide participant view' : 'Preview participant view'}
                    </button>
                    {qrPreviewFor === evt.id && (
                      <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs text-slate-600">
                          As shown on the registration payment step (base fee, no lunch).
                        </p>
                        <PaymentQrPanel
                          event={evt}
                          feeSummary={calculateRegistrationFee([], evt.baseFee, evt.lunchFee)}
                          upiIntentUri={
                            evt.upiVpa
                              ? buildUpiIntentUri({
                                  vpa: evt.upiVpa,
                                  payeeName: evt.upiPayeeName || 'Srusti Academy of Management and Technology',
                                  amount: evt.baseFee,
                                  teamCode: evt.rulesJson?.codePrefix || 'TH26',
                                  eventTitle: evt.title,
                                })
                              : ''
                          }
                          className="mt-2"
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleCreateEvent} className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Plus className="h-4 w-4 text-slate-700" />
                Add New Hackathon Track / Campus Event
              </h3>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-xs text-slate-600">
                  Track Title (e.g. Open Innovation)
                  <input
                  type="text"
                  value={newEvtTitle}
                  onChange={(e) => setNewEvtTitle(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-xs"
                />
                </label>
                <label className="text-xs text-slate-600">
                  Label (e.g. Problem Statement 3)
                  <input
                  type="text"
                  value={newEvtTrack}
                  onChange={(e) => setNewEvtTrack(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-xs"
                />
                </label>
                <label className="text-xs text-slate-600">
                  Short Subtitle
                  <input
                  type="text"
                  value={newEvtSubtitle}
                  onChange={(e) => setNewEvtSubtitle(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-xs"
                />
                </label>
                <label className="text-xs text-slate-600">
                  Base Fee (₹)
                  <input
                  type="number"
                  value={newEvtBaseFee}
                  onChange={(e) => setNewEvtBaseFee(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono text-xs"
                />
                </label>
                <label className="text-xs text-slate-600">
                  Max Teams
                  <input
                  type="number"
                  value={newEvtMaxTeams}
                  onChange={(e) => setNewEvtMaxTeams(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono text-xs"
                />
                </label>
                <label className="text-xs text-slate-600">
                  Prize Pool (₹)
                  <input
                  type="number"
                  value={newEvtPrize}
                  onChange={(e) => setNewEvtPrize(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono text-xs"
                />
                </label>
                <label className="text-xs text-slate-600">
                  Event Dates
                  <input
                  type="text"
                  value={newEvtDate}
                  onChange={(e) => setNewEvtDate(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-xs"
                />
                </label>
                <label className="text-xs text-slate-600">
                  Campus Venue
                  <input
                  type="text"
                  value={newEvtVenue}
                  onChange={(e) => setNewEvtVenue(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-xs"
                />
                </label>
              </div>
              <button
                type="submit"
                disabled={creatingEvent}
                className="mt-4 rounded bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {creatingEvent ? 'Publishing…' : 'Publish New Track'}
              </button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
