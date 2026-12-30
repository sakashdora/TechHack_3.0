import { DETAIL_FIELDS, RULES_VERSION, emptyRegistrationDetails, validateRegistrationDetails } from '../lib/registrationDetails';
import { emptyParticipantProfile, validateParticipantProfiles } from '../lib/participantProfile';
import { RegistrationDetailsFields } from './RegistrationDetailsFields';
import { RegistrationRules, RegistrationRulesDialog } from './RegistrationRules';
import registerHero from '../assets/register-hero.webp';
import templeGold from '../assets/temple-gold.webp';
import templeSketch from '../assets/temple-sketch.webp';
import wheelSketch from '../assets/wheel-sketch.webp';
import {
  Activity, ArrowLeft, ArrowRight, ArrowUpRight, Award, CalendarDays, Check, CircleUserRound, Copy, FileText, Headphones, Landmark, Layers3, MapPin,
  Medal, MonitorPlay, Plus, ShieldCheck, Target, Trophy, Upload, Users, type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { hasRegistrationCapacityLimit, type CampusEvent } from '../lib/defaultEvents';
import { compressScreenshot } from '../lib/imageCompression';
import { cleanPhoneInput, cleanUtrInput, digitBorderClass, phoneStatus, utrStatus } from '../lib/numericInput';
import {
  clearDraft,
  clearPendingJoin,
  loadDraft,
  loadPendingJoin,
  rememberTeamCode,
  saveDraft,
  savePendingJoin,
  type PendingJoin,
} from '../lib/registrationDraft';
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
import { PanelWave } from './home/PanelWave';
import type { AppRoute } from './Navbar';
import { PageHero } from './PageHero';
import registerTeamArt from '../assets/team.webp';
import registerSiteArt from '../assets/hero-lingaraj-real.jpg';
import '../styles/register.css';
import { PaymentQrPanel } from './PaymentQrPanel';
import { RegistrationMemberCard } from './RegistrationMemberCard';
import { WhatsAppJoin } from './WhatsAppJoin';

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
    profile: emptyParticipantProfile(),
  };
}

const DEFAULT_ROSTER: MemberInput[] = [emptyMember('LEAD'), emptyMember('M2'), emptyMember('M3')];

const ROLE_LABELS: Record<TeamRole, string> = {
  LEAD: 'Member 1 · Team Leader',
  M2: 'Member 2',
  M3: 'Member 3',
  M4: 'Member 4',
  M5: 'Member 5',
};

const SHORT_LABELS: Record<TeamRole, string> = { ...ROLE_LABELS, LEAD: 'Member 1' };

/** Steps 2 to 6. Step 1 was folded into the team step; the numbers stay so drafts saved on a device still open in the right place. */
const REGISTRATION_STEPS = ['Challenge and team', 'Participants', 'Project idea', 'Review', 'Confirmation'] as const;
type Step = 2 | 3 | 4 | 5 | 6;
const PROJECT_FIELDS = ['category', 'description', 'techStack'] as const;


function StageHead({ icon: Icon, number, title, children }: { icon: LucideIcon; number: number; title: string; children: string }) {
  return (
    <div className="reg-stage-head">
      <Icon size={34} strokeWidth={1.75} aria-hidden="true" />
      <h3><b>{String(number).padStart(2, '0')}.</b> {title}</h3>
      <p>{children}</p>
    </div>
  );
}

const inputClass =
  'mt-1.5 min-h-10 w-full rounded-md border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900';

export function RegisterView({ events, event, onNavigate, onRefreshEvents }: RegisterViewProps) {
  const [savedDraft] = useState(() => loadDraft());
  const sameTrackDraft = savedDraft?.eventSlug === event.slug ? savedDraft : null;
  const [draftRestored, setDraftRestored] = useState(Boolean(savedDraft));
  const [teamName, setTeamName] = useState(savedDraft?.teamName ?? '');
  const [details, setDetails] = useState(() => ({ ...emptyRegistrationDetails(), ...savedDraft?.details }));
  const [projectTitle, setProjectTitle] = useState(savedDraft?.projectTitle ?? '');
  const [leaderPhone, setLeaderPhone] = useState(savedDraft?.leaderPhone ?? '');
  const [leaderEmail, setLeaderEmail] = useState(savedDraft?.leaderEmail ?? '');
  const [members, setMembers] = useState<MemberInput[]>(() => {
    if (!savedDraft?.members?.length) return DEFAULT_ROSTER;
    const restored: MemberInput[] = savedDraft.members.map((m) => ({
      ...emptyMember(m.slotRole),
      ...m,
      profile: {
        ...emptyParticipantProfile(),
        ...m.profile,
        tshirtSize: '',
        ...(m.slotRole === 'LEAD'
          ? {
              contactPhone: m.profile?.contactPhone || savedDraft.leaderPhone || '',
              whatsappPhone:
                m.profile?.whatsappSame === false
                  ? m.profile?.whatsappPhone || ''
                  : m.profile?.contactPhone || savedDraft.leaderPhone || '',
              email: m.profile?.email || savedDraft.leaderEmail || '',
            }
          : {}),
      },
      collegeOverride:
        m.slotRole === 'LEAD'
          ? m.collegeOverride || savedDraft.collegeName
          : m.collegeOverride?.trim() === savedDraft.collegeName.trim() ? '' : m.collegeOverride,
      wantsLunch: false,
      dietType: 'NONE',
    }));
    for (const requiredRole of ['LEAD', 'M2', 'M3'] as const) {
      if (!restored.some((m) => m.slotRole === requiredRole)) restored.push(emptyMember(requiredRole));
    }
    return restored;
  });

  const leader = members.find((m) => m.slotRole === 'LEAD');
  const leaderName = leader?.fullName ?? '';
  const collegeName = leader?.collegeOverride ?? '';

  const [receipt, setReceipt] = useState<PendingJoin | null>(() => loadPendingJoin(event.slug));
  const [whatsappJoined, setWhatsappJoined] = useState(false);
  const [step, setStep] = useState<Step>(() => {
    if (receipt) return 6;
    if (!sameTrackDraft || sameTrackDraft.step === 1) return 2;
    if (sameTrackDraft.step >= 5 && (!projectTitle.trim() || Object.keys(validateRegistrationDetails(details)).length)) return 4;
    return sameTrackDraft.step;
  });

  const stepHeading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  const [eligibilityConfirmed, setEligibilityConfirmed] = useState(savedDraft?.eligibilityConfirmed ?? false);
  const [rulesConfirmed, setRulesConfirmed] = useState(Boolean(savedDraft?.rulesConfirmed && savedDraft?.details?.rulesVersion === RULES_VERSION));
  const [consentConfirmed, setConsentConfirmed] = useState(savedDraft?.consentConfirmed ?? false);

  const [utrNumber, setUtrNumber] = useState(sameTrackDraft?.utrNumber ?? '');
  const [upiApp, setUpiApp] = useState(sameTrackDraft?.upiApp ?? 'Google Pay');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [availability, setAvailability] = useState<'checking' | 'ready' | 'unavailable'>('checking');
  const [copiedCode, setCopiedCode] = useState(false);
  /** The member being filled in. Undefined: pick the first unfinished one. Null: all are closed. */
  const [openRole, setOpenRole] = useState<TeamRole | null | undefined>(undefined);

  const [formEventSlug, setFormEventSlug] = useState(event.slug);
  if (formEventSlug !== event.slug) {
    setFormEventSlug(event.slug);
    setRulesConfirmed(false);
    setDetails(prev => ({ ...prev, rulesVersion: '' }));
    const pending = loadPendingJoin(event.slug);
    setStep(pending ? 6 : 2);
    setUtrNumber('');
    setUpiApp('Google Pay');
    setScreenshotFile(null);
    setScreenshotPreview(null);
    setDraftRestored(false);
    setReceipt(pending);
    setWhatsappJoined(false);
    setFieldErrors({});
    setSubmitError('');
    setAvailability('checking');
    setOpenRole(undefined);
  }

  const rosterErrors =
    step === 3
      ? {
          ...validateTeamSubmission({
            eventSlug: event.slug,
            teamName,
            projectTitle,
            details,
            collegeName,
            leaderPhone,
            leaderEmail,
            members,
            eligibilityConfirmed: true,
            rulesConfirmed: true,
            consentConfirmed: true,
          }).errors,
          ...validateParticipantProfiles(members),
        }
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

  const allReady = readyRoles.size === members.length;
  const firstPending = members.find((m) => !readyRoles.has(m.slotRole))?.slotRole ?? null;
  if (step === 3 && openRole === undefined) setOpenRole(firstPending);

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
  const stepLabels = REGISTRATION_STEPS;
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
    if (step === 6) return;
    const hasContent =
      [teamName, projectTitle, collegeName, leaderPhone, leaderEmail, utrNumber].some((v) => v.trim()) ||
      DETAIL_FIELDS.some(field => details[field.key].trim()) ||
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
      details,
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
    details,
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

  function copyTeamCode(code: string) {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(code).then(() => {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    });
  }

  function startOver() {
    clearDraft();
    setDraftRestored(false);
    setStep(2);
    setTeamName('');
    setProjectTitle('');
    setDetails(emptyRegistrationDetails());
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

  function registerAnotherTeam() {
    clearPendingJoin();
    setReceipt(null);
    startOver();
  }

  useEffect(() => {
    if (step !== 5 || (!hasHardCapacity && paymentReady)) return;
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

  function updateLeaderPhone(raw: string) {
    const cleaned = cleanPhoneInput(raw);
    setLeaderPhone(cleaned);
    setMembers((prev) =>
      prev.map((m) => {
        if (m.slotRole !== 'LEAD') return m;
        const p = { ...emptyParticipantProfile(), ...m.profile, contactPhone: cleaned };
        if (p.whatsappSame) p.whatsappPhone = cleaned;
        return { ...m, profile: p };
      })
    );
  }

  function updateLeaderEmail(raw: string) {
    setLeaderEmail(raw);
    setMembers((prev) =>
      prev.map((m) =>
        m.slotRole === 'LEAD'
          ? { ...m, profile: { ...emptyParticipantProfile(), ...m.profile, email: raw } }
          : m
      )
    );
  }

  function updateMember(role: TeamRole, patch: Partial<MemberInput>) {
    if (role === 'LEAD' && patch.profile) { setLeaderPhone(patch.profile.contactPhone); setLeaderEmail(patch.profile.email); }

    setMembers((prev) =>
      prev.map((m) => {
        if (m.slotRole !== role) return m;
        return { ...m, ...patch };
      })
    );
    setFieldErrors((errors) => {
      const updatedFields = Object.keys(patch).map((field) => `member_${role}_${field}`);
      if (patch.profile) updatedFields.push(...Object.keys(patch.profile).map(field => `member_${role}_${field}`));
      if (role === 'LEAD' && 'collegeOverride' in patch) updatedFields.push('collegeName');
      if (!updatedFields.some((field) => field in errors)) return errors;
      return Object.fromEntries(Object.entries(errors).filter(([field]) => !updatedFields.includes(field)));
    });
  }

  function changeTeamSize(count: number) {
    if (count < members.length && !window.confirm('Reducing the team size removes the last members and their entered details. Continue?')) return;
    setMembers(prev => TEAM_ROLES.slice(0, count).map(role => prev.find(member => member.slotRole === role) ?? emptyMember(role)));
    setRulesConfirmed(false);
    setDetails(prev => ({ ...prev, rulesVersion: '' }));
  }

  function addMember() {
    if (!nextAvailableRole) return;
    setMembers((prev) => [...prev, emptyMember(nextAvailableRole)]);
    openMember(nextAvailableRole);
  }

  function removeMember(role: TeamRole) {
    if (role === 'LEAD' || role === 'M2' || role === 'M3') return;
    const member = members.find(m => m.slotRole === role);
    if (member && (member.fullName || member.participantId || member.memberRole) && !window.confirm('Remove this member and their entered details?')) return;
    setMembers((prev) => prev.filter((m) => m.slotRole !== role));
    if (openRole === role) setOpenRole(undefined);
    setFieldErrors((errors) =>
      Object.fromEntries(Object.entries(errors).filter(([key]) => !key.startsWith(`member_${role}`)))
    );
  }

  function focusFirstError() {
    requestAnimationFrame(() => {
      const target =
        document.querySelector<HTMLElement>('[aria-invalid="true"]') ??
        document.querySelector<HTMLElement>('.reg-validation-summary');
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target?.focus({ preventScroll: true });
    });
  }

  function openMember(role: TeamRole | null) {
    setOpenRole(role);
    setFieldErrors({});
    requestAnimationFrame(() => {
      const target = document.getElementById(role ? `member_${role}-title` : 'reg-participants-done');
      target?.scrollIntoView({ behavior: 'smooth', block: role ? 'start' : 'center' });
      target?.focus({ preventScroll: true });
    });
  }

  /** Checks one member only, then opens the next unfinished one. */
  function saveMember(role: TeamRole) {
    const errors = Object.fromEntries(Object.entries(rosterErrors).filter(([key]) => key.startsWith(`member_${role}_`)));
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      focusFirstError();
      return;
    }
    openMember(firstPending);
  }

  function goToParticipants() {
    const check = validateTeamSubmission({
      eventSlug: event.slug,
      teamName,
      projectTitle,
      details,
      collegeName,
      leaderPhone,
      leaderEmail,
      members: [
        { ...emptyMember('LEAD'), fullName: leaderName, memberRole: 'Leader', participantId: 'L1', academicLevel: 'MCA', collegeOverride: collegeName },
        { ...emptyMember('M2'), fullName: 'Placeholder', memberRole: 'Dev', participantId: 'M2', academicLevel: 'MCA', collegeOverride: collegeName || 'Placeholder' },
        { ...emptyMember('M3'), fullName: 'Placeholder 3', memberRole: 'Dev', participantId: 'M3', academicLevel: 'MCA', collegeOverride: collegeName || 'Placeholder' },
      ],
      eligibilityConfirmed: true,
      rulesConfirmed: true,
      consentConfirmed: true,
    });

    const allErrors = validateRegistrationDetails(details);
    const step1Errors: Record<string, string> = allErrors.experience ? { experience: allErrors.experience } : {};
    for (const key of ['teamName', 'collegeName', 'member_LEAD_fullName', 'leaderPhone', 'leaderEmail']) {
      if (check.errors[key]) step1Errors[key] = check.errors[key];
    }
    setFieldErrors(step1Errors);
    if (Object.keys(step1Errors).length === 0) {
      setOpenRole(undefined);
      setStep(3);
    }
  }

  function goToProject() {
    const check = validateTeamSubmission({
      eventSlug: event.slug,
      teamName,
      collegeName,
      leaderPhone,
      leaderEmail,
      members,
      eligibilityConfirmed: true,
      rulesConfirmed: true,
      consentConfirmed: true,
    });
    const errors = { ...check.errors, ...validateParticipantProfiles(members) };
    setFieldErrors(errors);
    if (!Object.keys(errors).length) {
      setStep(4);
      return;
    }
    if (firstPending) setOpenRole(firstPending);
    focusFirstError();
  }

  function goToReview() {
    const errors = validateRegistrationDetails(details);
    if (!projectTitle.trim()) errors.projectTitle = 'Enter your project title.';
    if (projectTitle.trim().length > MAX_PROJECT_TITLE_LENGTH) errors.projectTitle = 'Project title is too long.';
    setFieldErrors(errors);
    if (!Object.keys(errors).length) { setAvailability('checking'); setStep(5); }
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
    if (submitting || !event.isOpen || registrationFull || (hasHardCapacity && availability !== 'ready')) return;
    setSubmitError('');
    const extraErrors = validateRegistrationDetails(details, true);
    const finalCheck = validateTeamSubmission({ eventSlug: event.slug, teamName, projectTitle, collegeName, leaderPhone, leaderEmail, members,
      eligibilityConfirmed, rulesConfirmed, consentConfirmed });
    const profileErrors = validateParticipantProfiles(members);
    if (!finalCheck.valid || Object.keys(profileErrors).length) {
      const combined = { ...finalCheck.errors, ...profileErrors };
      setFieldErrors(combined);
      setSubmitError(Object.values(combined)[0]);
      return;
    }
    if (!rulesConfirmed || Object.keys(extraErrors).length || !projectTitle.trim()) {
      setSubmitError('Complete your details and ask the team leader to acknowledge the rules before submitting.');
      return;
    }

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
          details,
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

      const submitted: PendingJoin = {
        eventSlug: event.slug,
        teamName: teamName.trim(),
        leaderName: leaderName.trim(),
        leaderPhone,
        memberCount: members.length,
        teamCode: json.registration.teamCode,
        totalFee: json.registration.totalFee,
        status: json.registration.status,
        emailNote: json.emailNote || '',
      };
      setReceipt(submitted);
      setWhatsappJoined(false);
      savePendingJoin(submitted);
      clearDraft();
      rememberTeamCode(json.registration.teamCode);
      setDraftRestored(false);
      setStep(6);
      void onRefreshEvents();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit registration.');
    } finally {
      setSubmitting(false);
    }
  }

  if (step !== 6 && (!event.isOpen || registrationFull)) {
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

  return (
    <div className="reg-flow">
      <header className="reg-header">
        <img className="reg-hero-art" src={registerHero} width={1300} height={560} alt="" />
        <div className="reg-header-inner">
          <button type="button" className="reg-return" onClick={() => onNavigate({ page: 'home', hash: 'tracks' })}><ArrowLeft size={15} /> Back to tracks</button>
          <p className="reg-eyebrow reg-eyebrow--brand">
            <span>Srusti TechHack 3.0</span>
            <span className="reg-eyebrow-odia" lang="or">ବିରାସତ</span>
          </p>
          <h1>{step === 6 ? (whatsappJoined ? 'Registration received.' : 'One last step.') : <>Register <em>your team</em></>}</h1>
          <p>{step === 6 ? event.title : 'Turn your ideas into solutions for Odisha’s heritage.'}</p>
          <ol aria-label="Registration steps" className="reg-steps" style={{ ['--progress' as string]: (step - 2) / 4 }}>
            {stepLabels.map((label, index) => <li key={label} aria-current={step === index + 2 ? 'step' : undefined} className={step === index + 2 ? (whatsappJoined ? 'is-done' : 'is-active') : step > index + 2 ? 'is-done' : ''}>
              <span className="reg-step-dot">{step > index + 2 ? <Check size={14} aria-label="Complete" /> : String(index + 1).padStart(2, '0')}</span><span className="reg-step-label">{label}</span>
            </li>)}
          </ol>
          <p className="reg-mobile-progress">Step {step - 1} of 5 · {stepLabels[step - 2]}</p>
        </div>
      </header>
      <main className="reg mx-auto max-w-6xl px-4 pb-12 sm:px-6">
      {draftRestored && step < 6 && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <span>
            Your registration draft was restored.
            {step === 5 && !isFree ? ' Please attach your payment screenshot again.' : ''}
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

      <div className={step < 6 ? 'mt-6 grid items-start gap-6 lg:grid-cols-12' : 'mt-6'}>
        {step < 6 && (
          <aside className="reg-aside lg:order-2 lg:col-span-4" data-first={step === 2} aria-label="Your registration">
            <section className="reg-date-card">
              <img src={templeGold} width={520} height={432} alt="" />
              <p><CalendarDays size={24} aria-hidden="true" /> Event date</p>
              <strong>{event.eventDateLabel}</strong>
              <p><MapPin size={24} aria-hidden="true" /> {event.venueLabel}</p>
            </section>

            <section className="reg-side-card">
              <h2><FileText size={26} strokeWidth={1.75} aria-hidden="true" /> Registration details</h2>
              <dl>
                {teamName && <div><Landmark size={20} aria-hidden="true" /><dt>Team</dt><dd>{teamName}</dd></div>}
                <div aria-live="polite"><ShieldCheck size={20} aria-hidden="true" /><dt>Entry fee</dt><dd>{isFree ? <span className="reg-free">Free</span> : `₹${feeSummary.totalFee}`}</dd></div>
                <div><Users size={20} aria-hidden="true" /><dt>Team size</dt><dd>{step === 2 ? '3–5 students' : `${members.length} members`}</dd></div>
                <div><CalendarDays size={20} aria-hidden="true" /><dt>Register by</dt><dd>{event.registrationDeadline}</dd></div>
              </dl>
            </section>

            {step === 2 && (
              <>
                <section className="reg-side-card reg-why">
                  <h2><Trophy size={26} strokeWidth={1.75} aria-hidden="true" /> Why participate?</h2>
                  <ul>
                    <li><Landmark size={20} aria-hidden="true" /> Solve a real heritage challenge</li>
                    <li><MonitorPlay size={20} aria-hidden="true" /> Show your prototype in a live demo</li>
                    <li><Medal size={20} aria-hidden="true" /> 1st prize comes with an internship</li>
                    <li><Trophy size={20} aria-hidden="true" /> <span>Win from a prize pool of <b>₹{event.prizePoolTotal.toLocaleString('en-IN')}</b></span></li>
                  </ul>
                  <PanelWave />
                </section>
                <section className="reg-side-card reg-help">
                  <h2><Headphones size={26} strokeWidth={1.75} aria-hidden="true" /> Need help?</h2>
                  <p>Get in touch with the organizing team.</p>
                  <button type="button" onClick={() => onNavigate({ page: 'team' })}>Contact organizers <ArrowUpRight size={18} aria-hidden="true" /></button>
                </section>
              </>
            )}
          </aside>
        )}

        <div className={step < 6 ? 'min-w-0 lg:order-1 lg:col-span-8' : ''}>
          {step === 4 && (
            <section className="reg-stage rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
              <p className="reg-eyebrow">03 · Project idea</p><h2 ref={stepHeading} tabIndex={-1}>What will your team build?</h2>
              <p className="reg-intro">{event.statementLocked ? 'The full problem statement is released on 29 January 2027, so a first idea based on the challenge is enough for now.' : 'Describe the problem you want to solve and how you plan to approach it. A clear starting idea is enough.'}</p>
                              <div>
                  <label htmlFor="reg-project-title" className="block text-xs font-medium text-slate-700">
                    Project / idea title *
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

              <RegistrationDetailsFields value={details} onChange={setDetails} errors={fieldErrors} fields={PROJECT_FIELDS} title="Your approach" description="Explain who it helps, what it does and the tools you expect to use." />
              <div className="reg-actions"><button type="button" className="reg-back" onClick={() => setStep(3)}>Back to Participants</button><button type="button" className="reg-next" onClick={goToReview}>Review &amp; confirm <ArrowRight size={16} aria-hidden="true" /></button></div>
            </section>
          )}
          {step === 2 && (
            <section className="reg-stage rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
              <h2 ref={stepHeading} tabIndex={-1} className="sr-only">Challenge and team</h2>
              <StageHead icon={Target} number={1} title="Choose a challenge">
                {event.statementLocked ? 'Select one for your team. The full problem statement opens on 29 January 2027.' : 'Select one problem statement for your team.'}
              </StageHead>
              <fieldset className="reg-choices">
                <legend className="sr-only">Challenge</legend>
                {events.map((item) => {
                  const [name, tagline] = item.title.split(' — ');
                  const built = item.slug === 'heritagepulse';
                  const TrackIcon = built ? Activity : Layers3;
                  return (
                    <label key={item.id} className="reg-choice">
                      <input
                        type="radio"
                        name="reg-event"
                        value={item.slug}
                        checked={item.slug === event.slug}
                        disabled={!item.isOpen || item.registrationFull}
                        onChange={() => onNavigate({ page: 'register', slug: item.slug })}
                      />
                      <span>
                        <TrackIcon size={32} strokeWidth={1.75} aria-hidden="true" />
                        <strong>{name}</strong>
                        <b>{tagline}</b>
                        <small>{item.registrationFull ? 'All slots are full.' : !item.isOpen ? 'Registration is closed.' : item.subtitle}</small>
                      </span>
                      <img src={built ? wheelSketch : templeSketch} alt="" loading="lazy" decoding="async" className={built ? 'is-wheel' : undefined} />
                    </label>
                  );
                })}
              </fieldset>

              <StageHead icon={Users} number={2} title="Your team">Your college applies to every teammate unless you change it later.</StageHead>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">

                <div className="sm:col-span-2">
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

              <fieldset className="reg-leader mt-6">
                <legend><CircleUserRound size={28} strokeWidth={1.75} aria-hidden="true" /> Team leader contact</legend>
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
                      placeholder="Enter the team leader’s full name"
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
                      Team leader’s contact number (10 digits) *
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      value={leaderPhone}
                      onChange={(e) => updateLeaderPhone(e.target.value)}
                      aria-describedby="reg-phone-hint"
                      aria-invalid={phoneState.tone === 'error'}
                      placeholder="9876543210"
                      className={`mt-1.5 min-h-10 w-full rounded-md border bg-white px-4 py-2 font-mono text-sm text-slate-900 focus:outline-none ${digitBorderClass(phoneState.tone)}`}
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
                      onChange={(e) => updateLeaderEmail(e.target.value)}
                      placeholder="leader@college.edu.in"
                      className={inputClass}
                    />
                    {fieldErrors.leaderEmail && <p className="mt-1 text-xs text-red-600">{fieldErrors.leaderEmail}</p>}
                  </div>
                </div>
              </fieldset>

              <div className="reg-extra mt-6"><label htmlFor="reg-team-size">Number of team members, including the leader *</label>
                <select id="reg-team-size" value={members.length} onChange={e => changeTeamSize(Number(e.target.value))}>
                  {[3, 4, 5].map(count => <option key={count} value={count}>{count} members</option>)}
                </select><p>Include the team leader in this count.</p>
              </div>
              <StageHead icon={Award} number={3} title="Your experience">First-time teams are welcome.</StageHead>
              <RegistrationDetailsFields value={details} onChange={setDetails} errors={fieldErrors} fields={['experience']} title="Your experience" />

              <details className="reg-event-info mt-6"><summary><CalendarDays size={22} aria-hidden="true" /> Event date, venue, schedule and prizes</summary>
                <dl className="reg-event-facts"><div><dt>Date</dt><dd>{event.eventDateLabel}</dd></div><div><dt>Venue</dt><dd>{event.venueLabel}</dd></div><div><dt>Team size</dt><dd>3–5 participants, including the leader</dd></div><div><dt>Registration closes</dt><dd>{event.registrationDeadline.replace(/\d+ (team slots|slots|teams) fill/i, 'slots fill')}</dd></div></dl>
                <p>{event.rulesJson.eligibilitySummary}</p>
                <ol>{event.rulesJson.stages.map(stage => <li key={stage.stageNumber}><strong>{stage.name}</strong><p>{stage.formatAndTeams.replace(/^up to \d+ (registered )?teams( for )?/i, '')} · {stage.advancement}</p></li>)}</ol><p>{hasRegistrationCapacityLimit(event.slug) ? `Event prizes, shared by both tracks: ₹${event.prizePoolTotal.toLocaleString('en-IN')} in total` : 'Prizes'}</p><ul>{event.prizeBreakdown.map(prize => <li key={prize.position}>{prize.position} · ₹{prize.cashPrize.toLocaleString('en-IN')}{prize.award && ` · ${prize.award}`}</li>)}</ul>
              </details>

              {Object.keys(fieldErrors).length > 0 && <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                Please review the highlighted fields before continuing.
                <ul className="mt-2 list-disc pl-5">{[...new Set(Object.values(fieldErrors))].map(error => <li key={error}>{error}</li>)}</ul>
              </div>}
              <div className="reg-actions">
                <span className="reg-saved"><ShieldCheck size={18} aria-hidden="true" /> Your progress is saved on this device.</span>
                <button
                  type="button"
                  onClick={goToParticipants}
                  className="reg-next"
                >
                  Continue to Participants <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                <div>
                  <p className="reg-eyebrow">02 · Participants</p>
                  <h2 ref={stepHeading} tabIndex={-1}>Meet the participants</h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Fill in one member at a time. The next one opens when you save. Everyone is registered with {collegeName || 'the leader’s college'} unless you say otherwise.
                  </p>
                </div>
                <span className="reg-ready-pill" role="status">
                  {readyRoles.size} of {members.length} ready
                </span>
              </div>

              {members.map((member, index) => {
                const waitingFor = members.slice(0, index).find((m) => !readyRoles.has(m.slotRole));
                const next = members.find((m) => m.slotRole !== member.slotRole && !readyRoles.has(m.slotRole));
                return <RegistrationMemberCard
                  key={member.slotRole}
                  member={member}
                  label={ROLE_LABELS[member.slotRole]}
                  complete={readyRoles.has(member.slotRole)}
                  open={openRole === member.slotRole}
                  waitingFor={waitingFor && !readyRoles.has(member.slotRole) ? SHORT_LABELS[waitingFor.slotRole] : undefined}
                  saveLabel={next ? `Save and continue to ${SHORT_LABELS[next.slotRole]}` : 'Save member'}
                  onOpen={() => openMember(member.slotRole)}
                  onSave={() => saveMember(member.slotRole)}
                  removable={member.slotRole !== 'LEAD' && member.slotRole !== 'M2' && member.slotRole !== 'M3'}
                  errors={fieldErrors}
                  teamLeader={leader}
                  onChange={(patch) => updateMember(member.slotRole, patch)}
                  onRemove={() => removeMember(member.slotRole)}
                />;
              })}

              {allReady && nextAvailableRole && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-white p-4">
                  <div className="text-xs text-slate-600">
                    Want to add another teammate? Teams can have up to 5 members.
                  </div>
                  <button
                    type="button"
                    onClick={addMember}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add {ROLE_LABELS[nextAvailableRole]}
                  </button>
                </div>
              )}

              {Object.keys(fieldErrors).length > 0 && (
                <div role="alert" tabIndex={-1} className="reg-validation-summary">
                  <strong>A few participant details still need attention.</strong>
                  <ul>
                    {Object.entries(fieldErrors).map(([key, message]) => (
                      <li key={key}>
                        {key.startsWith('member_') ? `${ROLE_LABELS[key.split('_')[1] as TeamRole] || 'Participant'} — ` : ''}
                        {message}
                      </li>
                    ))}
                  </ul>
                  {['teamName', 'collegeName', 'member_LEAD_fullName', 'leaderPhone', 'leaderEmail'].some((k) => k in fieldErrors) && (
                    <button type="button" onClick={() => setStep(2)} className="mt-2 text-xs font-bold underline">
                      Go back to the team details to fix this
                    </button>
                  )}
                </div>
              )}
              <div className="reg-actions">
                <button type="button" className="reg-back" onClick={() => setStep(2)}>
                  Back to Team
                </button>
                {allReady ? (
                  <button type="button" id="reg-participants-done" onClick={goToProject} className="reg-next">
                    Continue to Project idea <ArrowRight size={16} aria-hidden="true" />
                  </button>
                ) : (
                  <p className="reg-wait">Fill in all {members.length} members to continue.</p>
                )}
              </div>
            </section>
          )}

          {step === 5 && hasHardCapacity && availability !== 'ready' && (
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <p className="reg-eyebrow">04 · Review</p>
              <h2 ref={stepHeading} tabIndex={-1}>
                {isFree ? 'Review & submit' : 'Review & payment'}
              </h2>
              <p role="status" className="mt-2 text-sm text-slate-600">
                {availability === 'checking'
                  ? 'Checking track availability…'
                  : 'Unable to verify availability right now. Retrying shortly.'}
              </p>
            </section>
          )}

          {step === 5 && (!hasHardCapacity || availability === 'ready') && (
            <section className="mb-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
              <p className="reg-eyebrow">04 · Review</p>
              <h2 ref={stepHeading} tabIndex={-1}>Review your registration</h2><p className="reg-intro">Check the details below before the team leader acknowledges the rules.</p>
              <dl className="reg-review mt-4">
                <div><dt>Challenge</dt><dd>{event.title}</dd></div>
                <div><dt>Team</dt><dd>{teamName} · {members.length} members</dd></div>
                <div><dt>Leader</dt><dd>{leaderName} · {leaderEmail} · {leaderPhone}</dd></div>
                <div><dt>College</dt><dd>{collegeName}</dd></div>
                <div><dt>Hackathon experience</dt><dd>{details.experience}</dd></div>
              </dl>
              <button type="button" className="reg-edit-link" onClick={() => setStep(2)}>Edit team details</button>
              <div className="reg-project-review"><p className="reg-eyebrow">Project idea</p><h3>{projectTitle}</h3><p>{details.description}</p><dl><div><dt>Category</dt><dd>{details.category}</dd></div><div><dt>Technology</dt><dd>{details.techStack}</dd></div></dl>
                <button type="button" className="reg-edit-link" onClick={() => setStep(4)}>Edit project idea</button>
              </div>

              <h3 className="mt-5 font-semibold text-slate-900">Participants</h3>
              <ul className="reg-review-members">{members.map(member => <li key={member.slotRole}>
                <strong>{member.fullName} · {member.memberRole}</strong>
                <p>{member.participantId} · {member.collegeOverride?.trim() || collegeName} · {member.academicLevel === 'Others' ? member.otherAcademicLevel : member.academicLevel}</p>
                {member.profile && (
                  <p>
                    {member.profile.contactPhone} (WhatsApp: {member.profile.whatsappPhone}) · {member.profile.email} · {member.profile.gender} · {member.profile.department} ({member.profile.yearSemester}) · {member.profile.city}, {member.profile.state}
                  </p>
                )}
              </li>)}</ul>
              <button type="button" className="reg-edit-link" onClick={() => setStep(3)}>Edit participants</button>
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
                    checked={consentConfirmed}
                    onChange={(e) => setConsentConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-slate-900"
                  />
                  <span>
                    We acknowledge the data-consent guideline: we will use sample data for our repository and use real
                    community recordings or site data only with the consent of the people and authorities concerned. I agree that organisers may use our submitted team details to manage registration, contact our team and arrange check-in.
                  </span>
                </label>
                {fieldErrors.consentConfirmed && <p className="text-red-600">{fieldErrors.consentConfirmed}</p>}
              </div>

              <RegistrationRulesDialog accepted={rulesConfirmed && details.rulesVersion === RULES_VERSION}
                trackRules={event.rulesJson.specialRules} onAccept={() => { setRulesConfirmed(true); setDetails(prev => ({ ...prev, rulesVersion: RULES_VERSION })); setSubmitError(''); }} />
            </section>
          )}

          {step === 5 && isFree && (!hasHardCapacity || availability === 'ready') && (
            <form onSubmit={handleSubmitRegistration} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="text-lg font-bold text-slate-900">
                Submit your registration
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Registration is <strong>free</strong> — there is nothing to pay. Submitting saves your team as{' '}
                <strong>Pending Verification</strong>; your slot is confirmed once the organisers review your team. After submitting, your team must join the official WhatsApp group.
              </p>

              {submitError && (
                <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                  {submitError}
                </div>
              )}

              <div className="reg-actions">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="reg-back"
                >
                  Back to Project idea
                </button>
                <button
                  type="submit"
                  disabled={submitting || !eligibilityConfirmed || !consentConfirmed || !rulesConfirmed || details.rulesVersion !== RULES_VERSION}
                  className="reg-next disabled:opacity-45"
                >
                  {submitting ? 'Submitting…' : 'Submit registration'}
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </form>
          )}

          {step === 5 && !isFree && (!hasHardCapacity || availability === 'ready') && (
            <form onSubmit={handleSubmitRegistration} className="grid gap-5 md:grid-cols-2">
              <PaymentQrPanel event={event} feeSummary={feeSummary} upiIntentUri={upiIntentUri} />

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="text-lg font-bold text-slate-900">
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
                      className={`mt-1.5 min-h-10 w-full rounded-md border bg-white px-4 py-2 font-mono text-sm text-slate-900 focus:outline-none ${digitBorderClass(utrState.tone)}`}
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
                            className="max-h-40 rounded-sm border border-slate-200 bg-white object-contain p-1"
                          />
                          <span className="font-mono text-xs break-all text-emerald-700">
                            {screenshotFile.name} ({Math.round(screenshotFile.size / 1024)} KB) — Click to replace
                          </span>
                        </div>
                      ) : (
                        <>
                          <Upload className="h-6 w-6 text-slate-400" aria-hidden="true" />
                          <span className="mt-2 text-xs font-medium text-slate-700">Click to select screenshot</span>
                          <span className="mt-1 text-xs text-slate-500">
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

                  <div className="reg-actions">
                    <button
                      type="button"
                      onClick={() => setStep(4)}
                      className="reg-back"
                    >
                      Back to Project idea
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || !paymentReady || !eligibilityConfirmed || !consentConfirmed || !rulesConfirmed || details.rulesVersion !== RULES_VERSION}
                      className="reg-next disabled:opacity-45"
                    >
                      {submitting ? 'Submitting…' : 'Submit registration'}
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {step === 6 && receipt && (
            <section className="reg-confirm mx-auto max-w-2xl">
              <div className="reg-confirm-head">
                <div className="reg-confirm-top">
                  <span className="reg-eyebrow">06 · Confirmation</span>
                  <span className="reg-status-pill">
                    {!whatsappJoined ? 'Action required' : receipt.status === 'pending' ? 'Awaiting organiser review' : receipt.status}
                  </span>
                </div>
                <h2 ref={stepHeading} tabIndex={-1} className="reg-confirm-title">
                  {!whatsappJoined
                    ? `${receipt.teamName || 'Your team'} is saved. Now join WhatsApp.`
                    : `${receipt.teamName || 'Your team'} is registered.`}
                </h2>
                <p className="reg-confirm-note">
                  {whatsappJoined ? receipt.emailNote : 'Your details are saved. Join the official group to complete your registration.'}
                </p>
              </div>

              <div className="reg-confirm-body">
                <div className="reg-ticket">
                  <div>
                    <span className="reg-ticket-label">Team Registration ID</span>
                    <strong className="reg-ticket-code">{receipt.teamCode}</strong>
                  </div>
                  <button
                    type="button"
                    className="reg-copy-btn"
                    onClick={() => copyTeamCode(receipt.teamCode)}
                    aria-label="Copy Team Registration ID"
                  >
                    {copiedCode ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                    <span>{copiedCode ? 'Copied' : 'Copy ID'}</span>
                  </button>
                </div>

                {!whatsappJoined ? (
                  <>
                    <WhatsAppJoin
                      teamCode={receipt.teamCode}
                      leaderPhone={receipt.leaderPhone}
                      onJoined={() => {
                        clearPendingJoin();
                        setWhatsappJoined(true);
                        window.scrollTo({ top: 0, behavior: 'instant' });
                      }}
                    />
                    <p className="reg-wa-other">
                      Registering a different team? Keep the Team ID above, then{' '}
                      <button type="button" onClick={registerAnotherTeam}>start a new registration</button>. You can confirm this
                      team later from Track status.
                    </p>
                  </>
                ) : (
                <>
                <dl className="reg-confirm-meta">
                  <div>
                    <dt>Problem statement</dt>
                    <dd>{event.trackTitle} · {event.title}</dd>
                  </div>
                  <div>
                    <dt>Team roster</dt>
                    <dd>{receipt.memberCount} participants · Led by {receipt.leaderName || 'Team Leader'}</dd>
                  </div>
                  <div>
                    <dt>{receipt.totalFee > 0 ? 'Submitted fee' : 'Registration fee'}</dt>
                    <dd className="tabular-nums">{receipt.totalFee > 0 ? `₹${receipt.totalFee}` : 'Free'}</dd>
                  </div>
                </dl>

                <div className="reg-next-steps">
                  <p className="reg-eyebrow">What happens next</p>
                  <ol>
                    <li>
                      <span>01</span>
                      <div>
                        <strong>Organiser verification</strong>
                        <p>The SAMT desk reviews your team. Participating teams are announced on 20 January 2027.</p>
                      </div>
                    </li>
                    <li>
                      <span>02</span>
                      <div>
                        <strong>Workshop &amp; QR pass</strong>
                        <p>Problem statements are released on 29 January. Download your pass from Track status once verified.</p>
                      </div>
                    </li>
                    <li>
                      <span>03</span>
                      <div>
                        <strong>Campus reporting</strong>
                        <p>Report by 8:00 AM on 4 February 2027 with a college photo ID for every participant.</p>
                      </div>
                    </li>
                  </ol>
                </div>

                <details className="reg-event-info mt-5">
                  <summary>Acknowledged rules &amp; track requirements</summary>
                  <div className="mt-3">
                    <RegistrationRules trackRules={event.rulesJson.specialRules} />
                    <p className="mt-3 text-xs text-slate-600">
                      Acknowledged by the team leader during registration. Share these rules with every teammate.
                    </p>
                  </div>
                </details>

                <div className="reg-actions">
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'home', hash: 'tracks' })}
                    className="reg-back"
                  >
                    Back to problem statements
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'track', prefillCode: receipt.teamCode })}
                    className="reg-next"
                  >
                    <span>Track verification status</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
                </>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
    </div>
  );
}
