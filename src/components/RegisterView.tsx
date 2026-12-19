import { ArrowLeft, ArrowRight, Check, CheckCircle2, Plus, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { hasRegistrationCapacityLimit, type CampusEvent } from '../lib/defaultEvents';
import { compressScreenshot } from '../lib/imageCompression';
import { cleanPhoneInput, cleanUtrInput, digitBorderClass, phoneStatus, utrStatus } from '../lib/numericInput';
import { clearDraft, loadDraft, rememberTeamCode, saveDraft } from '../lib/registrationDraft';
import {
  buildUpiIntentUri,
  calculateRegistrationFee,
  isFreeRegistration,
  isStrict12DigitUtr,
  MAX_COLLEGE_NAME_LENGTH,
  MAX_PROJECT_TITLE_LENGTH,
  TEAM_ROLES,
  validateTeamSubmission,
  type MemberInput,
  type TeamRole,
} from '../lib/hackathonRules';
import { CollegePicker } from './CollegePicker';
import { DigitHint } from './DigitHint';
import type { AppRoute } from './Navbar';
import { PageHero } from './PageHero';
import registerTeamArt from '../assets/team.webp';
import registerSiteArt from '../assets/konark.webp';
import '../styles/register.css';
import { PaymentQrPanel } from './PaymentQrPanel';
import { RegistrationMemberCard } from './RegistrationMemberCard';

interface RegisterViewProps {
  events: CampusEvent[];
  event: CampusEvent;
  onNavigate: (next: AppRoute) => void;
  onRefreshEvents: () => Promise<CampusEvent[] | null>;
}

function emptyMember(slotRole: TeamRole): MemberInput {
  return {
    slotRole,
    fullName: '',
    memberRole: '',
    participantId: '',
    academicLevel: '',
    otherAcademicLevel: '',
    collegeOverride: '',
    wantsLunch: false,
    dietType: 'NONE',
  };
}

const DEFAULT_ROSTER: MemberInput[] = [emptyMember('LEAD'), emptyMember('M2')];

const ROLE_LABELS: Record<TeamRole, string> = {
  LEAD: 'Member 1 · Team Leader',
  M2: 'Member 2',
  M3: 'Member 3',
  M4: 'Member 4',
  M5: 'Member 5',
};

const REGISTRATION_STEPS = ['Team details', 'Team roster', 'Payment', 'Receipt'] as const;
const FREE_REGISTRATION_STEPS = ['Team details', 'Team roster', 'Review & submit', 'Receipt'] as const;

const inputClass =
  'mt-1.5 min-h-10 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900';

export function RegisterView({ events, event, onNavigate, onRefreshEvents }: RegisterViewProps) {
  const [savedDraft] = useState(() => loadDraft());
  const sameTrackDraft = savedDraft?.eventSlug === event.slug ? savedDraft : null;
  const [draftRestored, setDraftRestored] = useState(Boolean(savedDraft));
  const [teamName, setTeamName] = useState(savedDraft?.teamName ?? '');
  const [projectTitle, setProjectTitle] = useState(savedDraft?.projectTitle ?? '');
  const [leaderPhone, setLeaderPhone] = useState(savedDraft?.leaderPhone ?? '');
  const [leaderEmail, setLeaderEmail] = useState(savedDraft?.leaderEmail ?? '');
  const [members, setMembers] = useState<MemberInput[]>(() => {
    if (!savedDraft?.members?.length) return DEFAULT_ROSTER;
    return savedDraft.members.map((m) => ({
      ...emptyMember(m.slotRole),
      ...m,
      collegeOverride: m.collegeOverride || (m.slotRole === 'LEAD' ? savedDraft.collegeName : ''),
    }));
  });

  const leader = members.find((m) => m.slotRole === 'LEAD');
  const leaderName = leader?.fullName ?? '';
  const collegeName = leader?.collegeOverride ?? '';

  const [step, setStep] = useState<1 | 2 | 3 | 4>(() => {
    if (sameTrackDraft?.step !== 3) return sameTrackDraft?.step ?? 1;
    const check = validateTeamSubmission({
      eventSlug: event.slug,
      teamName: sameTrackDraft.teamName,
      projectTitle: sameTrackDraft.projectTitle,
      collegeName,
      leaderPhone: sameTrackDraft.leaderPhone,
      leaderEmail: sameTrackDraft.leaderEmail,
      members,
      eligibilityConfirmed: sameTrackDraft.eligibilityConfirmed,
      rulesConfirmed: sameTrackDraft.rulesConfirmed,
      consentConfirmed: sameTrackDraft.consentConfirmed,
    });
    return check.valid ? 3 : 2;
  });

  const stepHeading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  const [eligibilityConfirmed, setEligibilityConfirmed] = useState(savedDraft?.eligibilityConfirmed ?? false);
  const [rulesConfirmed, setRulesConfirmed] = useState(savedDraft?.rulesConfirmed ?? false);
  const [consentConfirmed, setConsentConfirmed] = useState(savedDraft?.consentConfirmed ?? false);

  const [utrNumber, setUtrNumber] = useState(sameTrackDraft?.utrNumber ?? '');
  const [upiApp, setUpiApp] = useState(sameTrackDraft?.upiApp ?? 'Google Pay');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [availability, setAvailability] = useState<'checking' | 'ready' | 'unavailable'>('checking');
  const [receipt, setReceipt] = useState<{
    teamCode: string;
    totalFee: number;
    status: string;
    emailNote: string;
  } | null>(null);

  const [formEventSlug, setFormEventSlug] = useState(event.slug);
  if (formEventSlug !== event.slug) {
    setFormEventSlug(event.slug);
    setStep(1);
    setUtrNumber('');
    setUpiApp('Google Pay');
    setScreenshotFile(null);
    setScreenshotPreview(null);
    setDraftRestored(false);
    setReceipt(null);
    setFieldErrors({});
    setSubmitError('');
    setAvailability('checking');
  }

  const rosterErrors =
    step === 2
      ? validateTeamSubmission({
          eventSlug: event.slug,
          teamName,
          projectTitle,
          collegeName,
          leaderPhone,
          leaderEmail,
          members,
          eligibilityConfirmed: true,
          rulesConfirmed: true,
          consentConfirmed: true,
        }).errors
      : {};
  const rosterErrorKeys = Object.keys(rosterErrors);
  const readyRoles = new Set(
    members
      .filter(
        ({ slotRole }) =>
          !rosterErrors.members &&
          !rosterErrorKeys.some((key) => key === `member_${slotRole}` || key.startsWith(`member_${slotRole}_`))
      )
      .map(({ slotRole }) => slotRole)
  );

  const nextAvailableRole = TEAM_ROLES.find((role) => !members.some((m) => m.slotRole === role));

  const feeSummary = useMemo(
    () => calculateRegistrationFee(members, event?.baseFee ?? 299, event?.lunchFee ?? 100),
    [members, event]
  );

  const upiIntentUri = useMemo(() => {
    if (!event?.upiVpa) return '';
    return buildUpiIntentUri({
      vpa: event.upiVpa,
      payeeName: event.upiPayeeName || 'Srusti Academy of Management and Technology',
      amount: feeSummary.totalFee,
      teamCode: teamName.trim().slice(0, 14) || event.rulesJson.codePrefix || 'TH26',
      eventTitle: event.title,
    });
  }, [event, feeSummary.totalFee, teamName]);

  // Free tracks (₹0 team fee and ₹0 lunch) skip the UPI payment entirely.
  const isFree = isFreeRegistration(event);
  const stepLabels = isFree ? FREE_REGISTRATION_STEPS : REGISTRATION_STEPS;
  const paymentReady = isFree || Boolean(event?.qrImageUrl || event?.upiVpa);
  const hasHardCapacity = hasRegistrationCapacityLimit(event.slug);
  const registrationFull = Boolean(event.registrationFull);
  const phoneState = phoneStatus(leaderPhone);
  const utrState = utrStatus(utrNumber);

  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    const heading = stepHeading.current;
    heading?.focus({ preventScroll: true });
    if (heading && window.matchMedia('(max-width: 767px)').matches) {
      heading.scrollIntoView({ block: 'start', behavior: 'instant' });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [step]);

  useEffect(() => {
    if (step === 4) return;
    const hasContent =
      [teamName, projectTitle, collegeName, leaderPhone, leaderEmail, utrNumber].some((v) => v.trim()) ||
      members.some(
        (m) =>
          m.fullName.trim() ||
          m.memberRole.trim() ||
          m.participantId.trim() ||
          m.collegeOverride?.trim() ||
          m.otherAcademicLevel?.trim()
      );
    if (!hasContent) return;
    saveDraft({
      eventSlug: event.slug,
      step,
      teamName,
      projectTitle,
      collegeName,
      leaderPhone,
      leaderEmail,
      members,
      eligibilityConfirmed,
      rulesConfirmed,
      consentConfirmed,
      utrNumber,
      upiApp,
    });
  }, [
    event.slug,
    step,
    teamName,
    projectTitle,
    collegeName,
    leaderPhone,
    leaderEmail,
    members,
    eligibilityConfirmed,
    rulesConfirmed,
    consentConfirmed,
    utrNumber,
    upiApp,
  ]);

  useEffect(() => {
    if (screenshotPreview) return () => URL.revokeObjectURL(screenshotPreview);
  }, [screenshotPreview]);

  function startOver() {
    clearDraft();
    setDraftRestored(false);
    setStep(1);
    setTeamName('');
    setProjectTitle('');
    setLeaderPhone('');
    setLeaderEmail('');
    setMembers(DEFAULT_ROSTER);
    setEligibilityConfirmed(false);
    setRulesConfirmed(false);
    setConsentConfirmed(false);
    setUtrNumber('');
    setUpiApp('Google Pay');
    setScreenshotFile(null);
    setScreenshotPreview(null);
    setFieldErrors({});
    setSubmitError('');
  }

  useEffect(() => {
    if (step !== 3 || (!hasHardCapacity && paymentReady)) return;
    let active = true;
    const refresh = async () => {
      const updated = await onRefreshEvents();
      if (active && hasHardCapacity) {
        setAvailability(updated?.some((item) => item.slug === event.slug) ? 'ready' : 'unavailable');
      }
    };
    if (hasHardCapacity) void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 20000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [step, event.slug, hasHardCapacity, paymentReady, onRefreshEvents]);

  function updateMember(role: TeamRole, patch: Partial<MemberInput>) {
    setMembers((prev) =>
      prev.map((m) => {
        if (m.slotRole !== role) return m;
        const next = { ...m, ...patch };
        if (patch.wantsLunch === false) next.dietType = 'NONE';
        if (patch.wantsLunch === true && next.dietType === 'NONE') next.dietType = 'VEG';
        return next;
      })
    );
    setFieldErrors((errors) => {
      const updatedFields = Object.keys(patch).map((field) => `member_${role}_${field}`);
      if ('wantsLunch' in patch) updatedFields.push(`member_${role}_dietType`);
      if (role === 'LEAD' && 'collegeOverride' in patch) updatedFields.push('collegeName');
      if (!updatedFields.some((field) => field in errors)) return errors;
      return Object.fromEntries(Object.entries(errors).filter(([field]) => !updatedFields.includes(field)));
    });
  }

  function addMember() {
    if (!nextAvailableRole) return;
    setMembers((prev) => [...prev, emptyMember(nextAvailableRole)]);
  }

  function removeMember(role: TeamRole) {
    if (role === 'LEAD' || role === 'M2') return;
    setMembers((prev) => prev.filter((m) => m.slotRole !== role));
    setFieldErrors((errors) =>
      Object.fromEntries(Object.entries(errors).filter(([key]) => !key.startsWith(`member_${role}`)))
    );
  }

  function goToStep2() {
    const check = validateTeamSubmission({
      eventSlug: event.slug,
      teamName,
      projectTitle,
      collegeName,
      leaderPhone,
      leaderEmail,
      members: [
        { ...emptyMember('LEAD'), fullName: leaderName, memberRole: 'Leader', participantId: 'L1', academicLevel: 'MCA', collegeOverride: collegeName },
        { ...emptyMember('M2'), fullName: 'Placeholder', memberRole: 'Dev', participantId: 'M2', academicLevel: 'MCA', collegeOverride: collegeName || 'Placeholder' },
      ],
      eligibilityConfirmed: true,
      rulesConfirmed: true,
      consentConfirmed: true,
    });

    const step1Errors: Record<string, string> = {};
    for (const key of ['teamName', 'projectTitle', 'collegeName', 'member_LEAD_fullName', 'leaderPhone', 'leaderEmail']) {
      if (check.errors[key]) step1Errors[key] = check.errors[key];
    }
    setFieldErrors(step1Errors);
    if (Object.keys(step1Errors).length === 0) {
      setStep(2);
    }
  }

  function goToStep3() {
    const check = validateTeamSubmission({
      eventSlug: event.slug,
      teamName,
      projectTitle,
      collegeName,
      leaderPhone,
      leaderEmail,
      members,
      eligibilityConfirmed,
      rulesConfirmed,
      consentConfirmed,
    });
    setFieldErrors(check.errors);
    if (check.valid) {
      setAvailability('checking');
      setStep(3);
    }
  }

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    setSubmitError('');
    try {
      const compressed = await compressScreenshot(file);
      setScreenshotFile(compressed);
      const url = URL.createObjectURL(compressed);
      setScreenshotPreview(url);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Invalid image file.');
    }
  }

  async function handleSubmitRegistration(e: React.FormEvent) {
    e.preventDefault();
    if (!event.isOpen || registrationFull || (hasHardCapacity && availability !== 'ready')) return;
    setSubmitError('');

    if (!isFree) {
      if (!isStrict12DigitUtr(utrNumber)) {
        setSubmitError('Enter the 12-digit UPI UTR / Reference number from your payment receipt (digits only).');
        return;
      }
      if (!screenshotFile) {
        setSubmitError('Please upload your UPI payment screenshot before submitting.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      if (!isFree && screenshotFile) formData.append('screenshot', screenshotFile);
      formData.append(
        'payload',
        JSON.stringify({
          eventSlug: event.slug,
          teamName,
          projectTitle,
          collegeName,
          leaderPhone,
          leaderEmail,
          members,
          eligibilityConfirmed,
          rulesConfirmed,
          consentConfirmed,
          utrNumber: isFree ? '' : utrNumber,
          upiApp: isFree ? '' : upiApp,
        })
      );

      const res = await fetch('/api/registrations', { method: 'POST', body: formData });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) {
        if (res.status === 409) void onRefreshEvents();
        throw new Error(json?.error || 'Registration service is unavailable right now. Please try again shortly.');
      }

      setReceipt({
        teamCode: json.registration.teamCode,
        totalFee: json.registration.totalFee,
        status: json.registration.status,
        emailNote: json.emailNote || '',
      });
      clearDraft();
      rememberTeamCode(json.registration.teamCode);
      setDraftRestored(false);
      setStep(4);
      void onRefreshEvents();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit registration.');
    } finally {
      setSubmitting(false);
    }
  }

  if (step !== 4 && (!event.isOpen || registrationFull)) {
    return (
      <>
      <PageHero
        kicker={event.trackTitle}
        title={registrationFull ? 'All slots are full' : 'Registration closed'}
        subtitle={event.title}
        image={event.slug === 'genbridge' ? registerTeamArt : registerSiteArt}
        word="VIRASAT"
        back={{ label: 'Back to tracks', onClick: () => onNavigate({ page: 'home', hash: 'tracks' }) }}
      />
      <main className="reg mx-auto max-w-3xl px-4 pb-12 sm:px-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="event-page-heading text-xl font-bold text-slate-900">{event.title}</h2>
          <p className="mt-2 text-sm text-slate-600">
            {registrationFull
              ? `All ${event.trackTitle} team slots are full. Registration is closed.`
              : 'Registrations for this track are currently closed.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              onClick={() => onNavigate({ page: 'home' })}
            >
              View tracks
            </button>
            <button
              type="button"
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => onNavigate({ page: 'track' })}
            >
              Track registration
            </button>
          </div>
        </section>
      </main>
      </>
    );
  }

  const heroArt = event.slug === 'genbridge' ? registerTeamArt : registerSiteArt;

  return (
    <>
    <PageHero
      kicker={event.trackTitle}
      title={step === 4 ? 'You are registered.' : 'Register your team.'}
      subtitle={event.title}
      image={heroArt}
      word="REGISTER"
      back={{ label: 'Back to tracks', onClick: () => onNavigate({ page: 'home', hash: 'tracks' }) }}
      chips={[
        isFree ? 'Free registration' : `₹${event.baseFee} per team`,
        'Teams of 2–5',
        `₹${event.prizePoolTotal.toLocaleString('en-IN')} in prizes`,
        '5–7 min live demo',
      ]}
    >
      <ol aria-label="Registration steps" className="reg-steps" style={{ ['--progress' as string]: (Math.min(step, 4) - 1) / 3 }}>
        {stepLabels.map((label, index) => {
          const number = index + 1;
          const active = step === number;
          const done = step > number;
          return (
            <li
              key={label}
              aria-current={active ? 'step' : undefined}
              className={active ? 'is-active' : done ? 'is-done' : ''}
            >
              <span className="reg-step-dot">
                {done ? <Check className="h-3.5 w-3.5" aria-label="Complete" /> : number}
              </span>
              <span className="reg-step-label">{label}</span>
            </li>
          );
        })}
      </ol>
    </PageHero>
    <main className="reg mx-auto max-w-5xl px-4 pb-12 sm:px-6">

      {draftRestored && step < 4 && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <span>
            Your registration draft was restored.
            {step === 3 && !isFree ? ' Please attach your payment screenshot again.' : ''}
          </span>
          <span className="flex gap-3">
            <button type="button" onClick={() => setDraftRestored(false)} className="font-semibold underline">
              Continue
            </button>
            <button type="button" onClick={startOver} className="font-semibold underline">
              Start over
            </button>
          </span>
        </div>
      )}

      <div className={step < 4 ? 'mt-6 grid items-start gap-6 lg:grid-cols-12' : 'mt-6'}>
        {step < 4 && (
          <aside
            className="reg-aside rounded-xl border border-slate-200 bg-white p-5 lg:order-2 lg:col-span-4"
            aria-label="Registration fee summary"
          >
            <figure className="reg-art" aria-hidden="true">
              <img src={heroArt} alt="" />
              <figcaption>{event.trackTitle}</figcaption>
            </figure>
            {isFree ? (
              <>
                <h2 className="text-base font-bold text-slate-900">Registration</h2>
                <p className="reg-free-badge" aria-live="polite">Free</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  No fee and no payment needed. Lunch is optional and also free — just tell us who needs a meal.
                </p>
                <dl className="mt-3 space-y-2 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <dt>Team members</dt>
                    <dd className="font-medium text-slate-900">{members.length}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Meals requested</dt>
                    <dd className="font-medium text-slate-900">
                      {feeSummary.lunchCount > 0
                        ? `${feeSummary.lunchCount} (${feeSummary.vegCount} veg · ${feeSummary.nonVegCount} non-veg)`
                        : 'None'}
                    </dd>
                  </div>
                </dl>
              </>
            ) : (
              <>
              <h2 className="text-base font-bold text-slate-900">Fee Summary</h2>
              <dl className="mt-3 space-y-2 text-xs text-slate-600">
                <div className="flex justify-between">
                  <dt>Team registration ({members.length} members)</dt>
                  <dd className="font-mono font-medium text-slate-900">₹{feeSummary.baseFee}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Optional team lunch</dt>
                  <dd className="font-mono font-medium text-slate-900">₹{feeSummary.lunchTotal}</dd>
                </div>
                {feeSummary.lunchCount > 0 && (
                  <div className="flex justify-between text-slate-500">
                    <dt>Meals selected</dt>
                    <dd>
                      {feeSummary.vegCount} veg · {feeSummary.nonVegCount} non-veg
                    </dd>
                  </div>
                )}
                <div
                  className="flex justify-between border-t border-slate-100 pt-2 text-sm font-bold text-slate-900"
                  aria-live="polite"
                >
                  <dt>Total payable</dt>
                  <dd className="font-mono tabular-nums">₹{feeSummary.totalFee}</dd>
                </div>
              </dl>
              </>
            )}
          </aside>
        )}

        <div className={step < 4 ? 'min-w-0 lg:order-1 lg:col-span-8' : ''}>
          {step === 1 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 ref={stepHeading} tabIndex={-1} className="text-lg font-bold text-slate-900">
                1. Team Details
              </h2>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="reg-event" className="block text-xs font-medium text-slate-700">
                    Problem Statement Track
                  </label>
                  <select
                    id="reg-event"
                    value={event.slug}
                    onChange={(e) => onNavigate({ page: 'register', slug: e.target.value })}
                    className={inputClass}
                  >
                    {events.map((item) => (
                      <option key={item.id} value={item.slug} disabled={!item.isOpen || item.registrationFull}>
                        {item.trackTitle}: {item.title}
                        {item.registrationFull ? ' · Slots full' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-team-name" className="block text-xs font-medium text-slate-700">
                    Team Name *
                  </label>
                  <input
                    id="reg-team-name"
                    type="text"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="e.g. Virasat Builders"
                    className={inputClass}
                  />
                  {fieldErrors.teamName && <p className="mt-1 text-xs text-red-600">{fieldErrors.teamName}</p>}
                </div>

                <div>
                  <label htmlFor="reg-project-title" className="block text-xs font-medium text-slate-700">
                    Proposed Solution / Idea Title (optional)
                  </label>
                  <input
                    id="reg-project-title"
                    type="text"
                    maxLength={MAX_PROJECT_TITLE_LENGTH}
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    placeholder="e.g. Odia Craft Voice Archive"
                    className={inputClass}
                  />
                  {fieldErrors.projectTitle && <p className="mt-1 text-xs text-red-600">{fieldErrors.projectTitle}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="reg-college" className="block text-xs font-medium text-slate-700">
                    Team leader’s college / institution *
                  </label>
                  <CollegePicker
                    id="reg-college"
                    value={collegeName}
                    onChange={(value) => updateMember('LEAD', { collegeOverride: value })}
                    maxLength={MAX_COLLEGE_NAME_LENGTH}
                    invalid={Boolean(fieldErrors.collegeName)}
                    errorId="reg-college-error"
                    inputClassName={inputClass}
                  />
                  {fieldErrors.collegeName && (
                    <p id="reg-college-error" className="mt-1 text-xs text-red-600">
                      {fieldErrors.collegeName}
                    </p>
                  )}
                </div>
              </div>

              <fieldset className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <legend className="px-1 text-xs font-bold text-slate-900">Team Leader Contact</legend>
                <p className="text-xs text-slate-600">
                  Confirmation emails and check-in pass links will be sent to the team leader.
                </p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="reg-leader-name" className="block text-xs font-medium text-slate-700">
                      Team leader’s full name *
                    </label>
                    <input
                      id="reg-leader-name"
                      type="text"
                      autoComplete="name"
                      value={leaderName}
                      onChange={(e) => updateMember('LEAD', { fullName: e.target.value })}
                      className={inputClass}
                    />
                    {fieldErrors.member_LEAD_fullName && (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.member_LEAD_fullName}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700">
                      Mobile / WhatsApp Number (10 digits) *
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      value={leaderPhone}
                      onChange={(e) => setLeaderPhone(cleanPhoneInput(e.target.value))}
                      aria-describedby="reg-phone-hint"
                      aria-invalid={phoneState.tone === 'error'}
                      placeholder="9876543210"
                      className={`mt-1.5 min-h-10 w-full rounded-md border bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:outline-none ${digitBorderClass(phoneState.tone)}`}
                    />
                    <DigitHint id="reg-phone-hint" status={phoneState} />
                    {fieldErrors.leaderPhone && phoneState.tone === 'idle' && (
                      <p className="mt-1 text-xs text-red-600">{fieldErrors.leaderPhone}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700">
                      Email Address *
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      value={leaderEmail}
                      onChange={(e) => setLeaderEmail(e.target.value)}
                      placeholder="leader@college.edu.in"
                      className={inputClass}
                    />
                    {fieldErrors.leaderEmail && <p className="mt-1 text-xs text-red-600">{fieldErrors.leaderEmail}</p>}
                  </div>
                </div>
              </fieldset>

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={goToStep2}
                  className="inline-flex min-h-10 items-center gap-2 rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Continue to roster <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-5">
                <div>
                  <h2 ref={stepHeading} tabIndex={-1} className="text-lg font-bold text-slate-900">
                    2. Team Roster
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    {isFree
                      ? 'Enter 2 to 5 members. Lunch is optional and free.'
                      : `Enter 2 to 5 members. Any meals selected add ₹${event.lunchFee} once per team.`}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700" role="status">
                  {readyRoles.size} of {members.length} ready
                </span>
              </div>

              {members.map((member) => (
                <RegistrationMemberCard
                  key={member.slotRole}
                  member={member}
                  label={ROLE_LABELS[member.slotRole]}
                  complete={readyRoles.has(member.slotRole)}
                  removable={member.slotRole !== 'LEAD' && member.slotRole !== 'M2'}
                  errors={fieldErrors}
                  leaderCollege={collegeName}
                  onChange={(patch) => updateMember(member.slotRole, patch)}
                  onRemove={() => removeMember(member.slotRole)}
                />
              ))}

              {nextAvailableRole && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-white p-4">
                  <div className="text-xs text-slate-600">
                    Want to add another teammate? Teams can have up to 5 members.
                  </div>
                  <button
                    type="button"
                    onClick={addMember}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add {ROLE_LABELS[nextAvailableRole]}
                  </button>
                </div>
              )}

              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-700">
                <h3 className="text-sm font-bold text-slate-900">Declarations</h3>
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={eligibilityConfirmed}
                    onChange={(e) => setEligibilityConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-slate-900"
                  />
                  <span>
                    I confirm every team member is an eligible student and will carry a valid College/Institution photo ID
                    card to campus check-in.
                  </span>
                </label>
                {fieldErrors.eligibilityConfirmed && <p className="text-red-600">{fieldErrors.eligibilityConfirmed}</p>}

                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={rulesConfirmed}
                    onChange={(e) => setRulesConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-slate-900"
                  />
                  <span>
                    Our team agrees to build original work and submit all expected deliverables (working prototype, source
                    code with README, 1–2 page design note, and 5–7 minute live demo).
                  </span>
                </label>
                {fieldErrors.rulesConfirmed && <p className="text-red-600">{fieldErrors.rulesConfirmed}</p>}

                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={consentConfirmed}
                    onChange={(e) => setConsentConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-slate-900"
                  />
                  <span>
                    We acknowledge the data-consent guideline: we will use sample data for our repository and use real
                    community recordings or site data only with the consent of the people and authorities concerned.
                  </span>
                </label>
                {fieldErrors.consentConfirmed && <p className="text-red-600">{fieldErrors.consentConfirmed}</p>}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="min-h-10 rounded-md border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={goToStep3}
                  className="inline-flex min-h-10 items-center gap-2 rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  {isFree ? 'Review & submit' : 'Continue to payment'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </section>
          )}

          {step === 3 && hasHardCapacity && availability !== 'ready' && (
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 ref={stepHeading} tabIndex={-1} className="text-lg font-bold text-slate-900">
                3. Payment
              </h2>
              <p role="status" className="mt-2 text-sm text-slate-600">
                {availability === 'checking'
                  ? 'Checking track availability…'
                  : 'Unable to verify availability right now. Retrying shortly.'}
              </p>
            </section>
          )}

          {step === 3 && isFree && (!hasHardCapacity || availability === 'ready') && (
            <form onSubmit={handleSubmitRegistration} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 ref={stepHeading} tabIndex={-1} className="text-lg font-bold text-slate-900">
                3. Review &amp; Submit
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Registration is <strong>free</strong> — there is nothing to pay. Submitting saves your team as{' '}
                <strong>Pending Verification</strong>; your slot is confirmed once the organisers review your team.
              </p>

              <dl className="reg-review mt-5">
                <div><dt>Track</dt><dd>{event.trackTitle} · {event.title}</dd></div>
                <div><dt>Team name</dt><dd>{teamName || '—'}</dd></div>
                {projectTitle && <div><dt>Idea / solution</dt><dd>{projectTitle}</dd></div>}
                <div><dt>Leader college</dt><dd>{collegeName || '—'}</dd></div>
                <div><dt>Leader contact</dt><dd>{leaderPhone} · {leaderEmail}</dd></div>
                <div>
                  <dt>Members</dt>
                  <dd>
                    <ul>
                      {members.map((m) => (
                        <li key={m.slotRole}>
                          {m.fullName || '—'} <span>· {m.memberRole || m.slotRole}{m.wantsLunch ? ` · lunch (${m.dietType === 'NON_VEG' ? 'non-veg' : 'veg'})` : ''}</span>
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              </dl>

              {submitError && (
                <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                  {submitError}
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-10 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-10 rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? 'Submitting…' : 'Submit Registration'}
                </button>
              </div>
            </form>
          )}

          {step === 3 && !isFree && (!hasHardCapacity || availability === 'ready') && (
            <form onSubmit={handleSubmitRegistration} className="grid gap-5 md:grid-cols-2">
              <PaymentQrPanel event={event} feeSummary={feeSummary} upiIntentUri={upiIntentUri} />

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 ref={stepHeading} tabIndex={-1} className="text-lg font-bold text-slate-900">
                  Upload Payment Proof
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Submitting saves your team as <strong>Pending Verification</strong>. Your slot is confirmed once an
                  administrator verifies your 12-digit UTR.
                </p>

                <div className="mt-4 space-y-4">
                  <div>
                    <label htmlFor="utr-input" className="block text-xs font-medium text-slate-700">
                      12-Digit UPI UTR / Ref Number *
                    </label>
                    <input
                      id="utr-input"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(cleanUtrInput(e.target.value))}
                      aria-describedby="utr-hint"
                      aria-invalid={utrState.tone === 'error'}
                      placeholder="e.g. 432198765432"
                      className={`mt-1.5 min-h-10 w-full rounded-md border bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:outline-none ${digitBorderClass(utrState.tone)}`}
                    />
                    <DigitHint id="utr-hint" status={utrState} />
                  </div>

                  <div>
                    <label htmlFor="upi-app" className="block text-xs font-medium text-slate-700">
                      UPI Application Used
                    </label>
                    <select id="upi-app" value={upiApp} onChange={(e) => setUpiApp(e.target.value)} className={inputClass}>
                      <option value="Google Pay">Google Pay</option>
                      <option value="PhonePe">PhonePe</option>
                      <option value="Paytm">Paytm</option>
                      <option value="BHIM UPI">BHIM UPI</option>
                      <option value="Bank App / Other">Bank App / Other</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="screenshot-upload" className="block text-xs font-medium text-slate-700">
                      Payment Screenshot (JPEG, PNG, WebP · Auto-compressed) *
                    </label>
                    <label
                      htmlFor="screenshot-upload"
                      className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-center hover:border-slate-500"
                    >
                      {screenshotPreview && screenshotFile ? (
                        <div className="flex flex-col items-center gap-2">
                          <img
                            src={screenshotPreview}
                            alt="Uploaded payment proof preview"
                            className="max-h-40 rounded border border-slate-200 bg-white object-contain p-1"
                          />
                          <span className="font-mono text-[11px] break-all text-emerald-700">
                            {screenshotFile.name} ({Math.round(screenshotFile.size / 1024)} KB) — Click to replace
                          </span>
                        </div>
                      ) : (
                        <>
                          <Upload className="h-6 w-6 text-slate-400" aria-hidden="true" />
                          <span className="mt-2 text-xs font-medium text-slate-700">Click to select screenshot</span>
                          <span className="mt-1 text-[11px] text-slate-500">
                            Ensure ₹{feeSummary.totalFee} and 12-digit UTR are clearly visible
                          </span>
                        </>
                      )}
                      <input
                        id="screenshot-upload"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handleFileSelect(e.target.files?.[0])}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {!paymentReady && (
                    <div role="status" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                      Payment QR/UPI is not published yet, so submission is disabled. Your draft stays saved here.
                    </div>
                  )}

                  {submitError && (
                    <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                      {submitError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="min-h-10 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || !paymentReady}
                      className="min-h-10 rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {submitting ? 'Submitting…' : 'Submit Registration'}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {step === 4 && receipt && (
            <section className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-6 text-center sm:p-8">
              <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600" aria-hidden="true" />
              <h2 ref={stepHeading} tabIndex={-1} className="mt-3 text-2xl font-bold text-slate-900">
                Registration Submitted
              </h2>
              <p className="mt-2 text-xs text-slate-600">{receipt.emailNote}</p>

              <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-left text-xs">
                <div className="flex justify-between border-b border-slate-200 pb-2.5">
                  <span className="text-slate-500">Team Registration ID</span>
                  <span className="font-mono text-base font-bold text-slate-900">{receipt.teamCode}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 py-2.5">
                  <span className="text-slate-500">Status</span>
                  <span className="font-semibold text-amber-700 uppercase">{receipt.status}</span>
                </div>
                <div className="flex justify-between pt-2.5">
                  <span className="text-slate-500">{receipt.totalFee > 0 ? 'Submitted Fee' : 'Registration Fee'}</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {receipt.totalFee > 0 ? `₹${receipt.totalFee}` : 'Free'}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'track', prefillCode: receipt.teamCode })}
                  className="min-h-10 rounded-md bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Track Verification Status
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'home' })}
                  className="min-h-10 rounded-md border border-slate-300 bg-white px-5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Return to Tracks
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
    </>
  );
}
