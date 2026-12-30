import { normalizeParticipantProfile, validateParticipantProfiles, type ParticipantProfile } from '../src/lib/participantProfile.js';
import { normalizeRegistrationDetails, validateRegistrationDetails, type RegistrationDetails } from '../src/lib/registrationDetails.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ClientInputError, RegistrationFullError } from './errors.js';
import { isPostgresConfigured } from './pg.js';
import * as pgStore from './pgStore.js';
import type { StoredAnnouncement, StoredDelivery } from './operations.js';
import { DEFAULT_VENUE } from '../src/lib/academy.js';
import {
  CHECK_IN_PAGE_SIZE,
  confirmedSeat,
  isWaitlistSlot,
  type AttendanceEntry,
  type AttendanceMark,
  type CheckInTeam,
  type VolunteerAccount,
} from '../src/lib/checkIn.js';
import {
  DEFAULT_EVENTS,
  EVENT_DATE_LABEL,
  currentSchedule,
  hasRegistrationCapacityLimit,
  registrationDeadlinePassed,
  withCurrentDetails,
  type CampusEvent,
} from '../src/lib/defaultEvents.js';
import { FULL_EVENTS } from './problemStatements.js';
import {
  assignFirstFreeTeamSlot,
  calculateRegistrationFee,
  formatTeamCode,
  isValidEmail,
  isValidIndianPhone,
  isValidUpiVpa,
  isFreeRegistration,
  isValidUtr,
  normalizePhone,
  normalizeUtr,
  OTHER_ACADEMIC_LEVEL,
  TEAM_ROLES,
  validateTeamSubmission,
  type MemberInput,
  type RegistrationStatus,
} from '../src/lib/hackathonRules.js';

export interface StoredTeamMember extends Omit<MemberInput, 'otherAcademicLevel'> {
  id: string;
  registrationId: string;
  eventId: string;
}

export interface StoredPaymentProof {
  id: string;
  registrationId: string;
  utrNumber: string;
  upiApp: string;
  paidAmount: number;
  screenshotPath: string;
  fileSha256: string;
  reviewStatus: 'pending' | 'approved' | 'rejected' | 'reupload_required';
  rejectionReason: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export interface StoredRegistration {
  id: string;
  teamCode: string;
  eventId: string;
  teamName: string;
  projectTitle: string;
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
  status: RegistrationStatus;
  slotNumber: string | null;
  groupName: string | null;
  eligibilityConfirmed: boolean;
  rulesConfirmed: boolean;
  consentConfirmed: boolean;
  rejectionReason: string | null;
  lastEmailStatus: string;
  lastEmailAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAuditLog {
  id: string;
  registrationId: string;
  actorLabel: string;
  action:
    | 'SUBMIT'
    | 'REUPLOAD'
    | 'APPROVE'
    | 'REJECT'
    | 'REQUEST_REUPLOAD'
    | 'EMAIL_SENT'
    | 'EMAIL_FAIL'
    | 'REFUNDED';
  notes: string;
  createdAt: string;
}

export interface RegistrationBundle {
  registration: StoredRegistration;
  event: CampusEvent;
  members: StoredTeamMember[];
  proofs: StoredPaymentProof[];
  auditLogs: StoredAuditLog[];
  latestProofUrl?: string | null;
}

interface VolunteerCredentials extends VolunteerAccount {
  passwordHash: string;
  sessionVersion?: string | null;
}

interface LocalStoreData {
  events: CampusEvent[];
  registrations: StoredRegistration[];
  members: StoredTeamMember[];
  proofs: StoredPaymentProof[];
  auditLogs: StoredAuditLog[];
  eventSequences: Record<string, number>;
  volunteers?: VolunteerCredentials[];
  attendance?: AttendanceMark[];
  settings?: Record<string, unknown>;
  announcements?: StoredAnnouncement[];
  deliveries?: StoredDelivery[];
}

const DATA_DIR =
  process.env.TECHHACK_DATA_DIR || process.env.EFEST_DATA_DIR
    ? path.resolve((process.env.TECHHACK_DATA_DIR || process.env.EFEST_DATA_DIR)!)
    : process.env.VERCEL
      ? path.join('/tmp', '.data')
      : path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const QR_DIR = path.join(DATA_DIR, 'qr');

export { isPostgresConfigured };

/** Backend priority: Neon/Postgres (DATABASE_URL) > Supabase > local JSON file. */
export function isSupabaseConfigured(): boolean {
  if (isPostgresConfigured()) return false;
  return Boolean(
    process.env.SUPABASE_URL &&
      process.env.SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
      !process.env.SUPABASE_URL.includes('your-project-ref')
  );
}

let cachedServiceClient: SupabaseClient | null = null;
let cachedAnonClient: SupabaseClient | null = null;

export function getSupabaseServiceClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedServiceClient) {
    cachedServiceClient = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
  }
  return cachedServiceClient;
}

export function getSupabaseAnonClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedAnonClient) {
    cachedAnonClient = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
  }
  return cachedAnonClient;
}

export function teamCodePrefix(event: CampusEvent): string {
  return formatTeamCode(event.rulesJson?.codePrefix || 'TH26', 1).split('-')[0];
}

function highestTeamSequence(teamCodes: Iterable<string>, prefix: string): number {
  let highest = 0;
  for (const code of teamCodes) {
    if (!code.startsWith(`${prefix}-`)) continue;
    const sequence = Number(code.slice(prefix.length + 1));
    if (Number.isSafeInteger(sequence)) highest = Math.max(highest, sequence);
  }
  return highest;
}

function ensureLocalDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  if (!fs.existsSync(QR_DIR)) fs.mkdirSync(QR_DIR, { recursive: true });
}

export function readLocalStore(): LocalStoreData {
  ensureLocalDirs();
  if (!fs.existsSync(STORE_FILE)) {
    const initial: LocalStoreData = {
      events: FULL_EVENTS,
      registrations: [],
      members: [],
      proofs: [],
      auditLogs: [],
      eventSequences: {
        'evt-genbridge': 0,
        'evt-heritagepulse': 0,
      },
    };
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8')) as LocalStoreData;
  let updated = false;
  for (const event of parsed.events) {
    const template = DEFAULT_EVENTS.find((d) => d.slug === event.slug);
    if (!template || !event.rulesJson) continue;
    if (event.venueLabel === 'MCA Department, SAMT Campus, Bhubaneswar' || event.venueLabel === 'Srusti Academy of Management & Technology') {
      event.venueLabel = template.venueLabel;
      updated = true;
    }
    if (event.rulesJson.teamSizeLabel?.includes('2 to 5')) {
      event.rulesJson.teamSizeLabel = template.rulesJson.teamSizeLabel;
      updated = true;
    }
    if (event.rulesJson.eligibilitySummary?.includes('2 to 5')) {
      event.rulesJson.eligibilitySummary = template.rulesJson.eligibilitySummary;
      updated = true;
    }
  }
  if (updated) fs.writeFileSync(STORE_FILE, JSON.stringify(parsed, null, 2));
  parsed.events = parsed.events.map(withCurrentDetails);
  return parsed;
}

export function writeLocalStore(data: LocalStoreData) {
  ensureLocalDirs();
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2));
}

export function detectImageMimeFromMagicBytes(buf: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

export function extFromMime(mime: 'image/jpeg' | 'image/png' | 'image/webp'): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

export function mapSupabaseEvent(row: Record<string, unknown>): CampusEvent {
  return withCurrentDetails({
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    subtitle: String(row.subtitle || ''),
    trackTitle: String(row.track_title || ''),
    eventType: (row.event_type as CampusEvent['eventType']) || 'hackathon_team',
    maxTeams: Number(row.max_teams || 30),
    baseFee: Number(row.base_fee ?? 299),
    lunchFee: Number(row.lunch_fee ?? 100),
    prizePoolTotal: Number(row.prize_pool_total ?? 15000),
    prizeBreakdown: (row.prize_breakdown as CampusEvent['prizeBreakdown']) || [],
    qrImageUrl: String(row.qr_image_url || ''),
    upiVpa: String(row.upi_vpa || ''),
    upiPayeeName: String(row.upi_payee_name || 'Srusti Academy of Management and Technology'),
    eventDateLabel: String(row.event_date_label || EVENT_DATE_LABEL),
    registrationDeadline: String(row.registration_deadline || 'Open until slots fill'),
    venueLabel: String(row.venue_label || DEFAULT_VENUE),
    isOpen: Boolean(row.is_open),
    rulesJson: row.rules_json as CampusEvent['rulesJson'],
  });
}

export function mapSupabaseRegistration(row: Record<string, unknown>): StoredRegistration {
  return {
    id: String(row.id),
    teamCode: String(row.team_code),
    eventId: String(row.event_id),
    teamName: String(row.team_name),
    projectTitle: String(row.project_title || ''),
    details: row.registration_details as RegistrationDetails | undefined,
    collegeName: String(row.college_name),
    leaderPhone: String(row.leader_phone),
    leaderEmail: String(row.leader_email),
    memberCount: Number(row.member_count || 2),
    lunchCount: Number(row.lunch_count || 0),
    vegCount: Number(row.veg_count || 0),
    nonVegCount: Number(row.non_veg_count || 0),
    baseFee: Number(row.base_fee ?? 299),
    lunchTotal: Number(row.lunch_total || 0),
    totalFee: Number(row.total_fee ?? 299),
    status: row.status as RegistrationStatus,
    slotNumber: row.slot_number ? String(row.slot_number) : null,
    groupName: row.group_name ? String(row.group_name) : null,
    eligibilityConfirmed: Boolean(row.eligibility_confirmed),
    rulesConfirmed: Boolean(row.rules_confirmed),
    consentConfirmed: Boolean(row.consent_confirmed),
    rejectionReason: row.rejection_reason ? String(row.rejection_reason) : null,
    lastEmailStatus: String(row.last_email_status || 'none'),
    lastEmailAt: row.last_email_at ? String(row.last_email_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

const RELEASED_ID_MARKER = '~released~';

function releasedParticipantId(participantId: string, registrationId: string): string {
  return `${participantId}${RELEASED_ID_MARKER}${registrationId.slice(0, 8)}`;
}

function originalParticipantId(stored: string): string {
  return stored.split(RELEASED_ID_MARKER)[0];
}

export function sortByRole<T extends { slotRole: string }>(members: T[]): T[] {
  return members
    .slice()
    .sort(
      (a, b) =>
        TEAM_ROLES.indexOf(a.slotRole as (typeof TEAM_ROLES)[number]) -
        TEAM_ROLES.indexOf(b.slotRole as (typeof TEAM_ROLES)[number])
    );
}

function isUniqueViolation(error: { code?: string } | null | undefined): boolean {
  return error?.code === '23505';
}

export function mapSupabaseMember(row: Record<string, unknown>): StoredTeamMember {
  return {
    id: String(row.id),
    registrationId: String(row.registration_id),
    eventId: String(row.event_id),
    slotRole: row.slot_role as MemberInput['slotRole'],
    fullName: String(row.full_name),
    memberRole: String(row.member_role),
    participantId: originalParticipantId(String(row.participant_id)),
    academicLevel: String(row.academic_level || 'MCA'),
    collegeOverride: row.college_override ? String(row.college_override) : undefined,
    profile: row.participant_profile as ParticipantProfile | undefined,
    wantsLunch: Boolean(row.wants_lunch),
    dietType: row.diet_type as MemberInput['dietType'],
  };
}

export function mapSupabaseProof(row: Record<string, unknown>): StoredPaymentProof {
  return {
    id: String(row.id),
    registrationId: String(row.registration_id),
    utrNumber: String(row.utr_number),
    upiApp: String(row.upi_app || 'UPI'),
    paidAmount: Number(row.paid_amount || 0),
    screenshotPath: String(row.screenshot_path),
    fileSha256: String(row.file_sha256),
    reviewStatus: row.review_status as StoredPaymentProof['reviewStatus'],
    rejectionReason: row.rejection_reason ? String(row.rejection_reason) : null,
    verifiedBy: row.verified_by ? String(row.verified_by) : null,
    verifiedAt: row.verified_at ? String(row.verified_at) : null,
    createdAt: String(row.created_at),
  };
}

export function mapSupabaseAudit(row: Record<string, unknown>): StoredAuditLog {
  return {
    id: String(row.id),
    registrationId: String(row.registration_id),
    actorLabel: String(row.actor_label || 'SYSTEM'),
    action: row.action as StoredAuditLog['action'],
    notes: String(row.notes || ''),
    createdAt: String(row.created_at),
  };
}

let seedPromise: Promise<void> | null = null;

export async function ensureSeedEventsInSupabase(): Promise<void> {
  if (!seedPromise) {
    seedPromise = seedEventsInSupabase().catch((err) => {
      seedPromise = null;
      console.error('Supabase seed check warning:', err instanceof Error ? err.message : err);
    });
  }
  return seedPromise;
}

async function seedEventsInSupabase(): Promise<void> {
  const sb = getSupabaseServiceClient();
  if (!sb) return;
  const { data: existing, error } = await sb.from('events').select('slug');
  if (error) {
    seedPromise = null;
    console.error('Supabase seed check warning:', error.message);
    return;
  }
  const existingSlugs = new Set((existing || []).map((e) => String(e.slug)));
  for (const evt of FULL_EVENTS) {
    if (!existingSlugs.has(evt.slug)) {
      await sb.from('events').insert({
        slug: evt.slug,
        title: evt.title,
        subtitle: evt.subtitle,
        track_title: evt.trackTitle,
        event_type: evt.eventType,
        max_teams: evt.maxTeams,
        base_fee: evt.baseFee,
        lunch_fee: evt.lunchFee,
        prize_pool_total: evt.prizePoolTotal,
        prize_breakdown: evt.prizeBreakdown,
        qr_image_url: evt.qrImageUrl,
        upi_vpa: evt.upiVpa || null,
        upi_payee_name: evt.upiPayeeName,
        event_date_label: evt.eventDateLabel,
        registration_deadline: evt.registrationDeadline,
        venue_label: evt.venueLabel,
        rules_json: evt.rulesJson,
        is_open: evt.isOpen,
      });
    }
  }
}

function countActiveRegistrations(sb: SupabaseClient, eventId: string) {
  return sb
    .from('registrations')
    .select('id', { count: 'exact', head: true })
    .eq('event_id', eventId)
    .neq('status', 'rejected');
}

export async function listPublicEvents(): Promise<CampusEvent[]> {
  if (isPostgresConfigured()) return pgStore.listEvents();
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    return store.events.map((event) =>
      hasRegistrationCapacityLimit(event.slug)
        ? {
            ...event,
            registrationFull:
              store.registrations.filter((r) => r.eventId === event.id && r.status !== 'rejected').length >=
              event.maxTeams,
          }
        : event
    );
  }

  const seeded = ensureSeedEventsInSupabase();
  const { data, error } = await sb.from('events').select('*').order('created_at', { ascending: true });
  let eventsData = data;
  if (error) throw new ClientInputError('Unable to complete the database request. Please try again.');
  if (!DEFAULT_EVENTS.every((d) => (eventsData || []).some((e) => e.slug === d.slug))) {
    await seeded;
    const retry = await sb.from('events').select('*').order('created_at', { ascending: true });
    if (!retry.error) eventsData = retry.data;
  }

  const events = (eventsData || []).map(mapSupabaseEvent);
  const limitedEvents = events.filter((event) => hasRegistrationCapacityLimit(event.slug));
  await Promise.all(
    limitedEvents.map(async (event) => {
      const { count, error: countError } = await countActiveRegistrations(sb, event.id);
      if (countError || count === null) {
        throw new ClientInputError('Unable to check registration availability. Please try again.');
      }
      event.registrationFull = count >= event.maxTeams;
    })
  );
  return events;
}

async function getEventForRegistration(slug: string): Promise<CampusEvent | null> {
  if (isPostgresConfigured()) return pgStore.getEventRowBySlug(slug);
  const sb = getSupabaseServiceClient();
  if (!sb) return readLocalStore().events.find((event) => event.slug === slug) ?? null;
  await ensureSeedEventsInSupabase();
  const { data, error } = await sb.from('events').select('*').eq('slug', slug).maybeSingle();
  if (error) throw new ClientInputError('Unable to complete the database request. Please try again.');
  return data ? mapSupabaseEvent(data as Record<string, unknown>) : null;
}

export async function getEventBySlug(slug: string): Promise<CampusEvent | null> {
  const all = await listPublicEvents();
  return all.find((e) => e.slug === slug) || null;
}

export async function createRegistrationWithProof(input: {
  eventSlug: string;
  teamName: string;
  projectTitle?: string;
  details?: RegistrationDetails;
  collegeName: string;
  leaderPhone: string;
  leaderEmail: string;
  members: MemberInput[];
  eligibilityConfirmed: boolean;
  rulesConfirmed: boolean;
  consentConfirmed: boolean;
  utrNumber: string;
  upiApp: string;
  /** Payment screenshot. Not needed (and ignored) for free tracks. */
  fileBuffer?: Buffer;
}): Promise<RegistrationBundle> {
  const event = await getEventForRegistration(input.eventSlug);
  if (!event) throw new ClientInputError('Selected track or event was not found.');
  if (!event.isOpen) throw new ClientInputError('Registrations for this track are currently closed.');

  if (registrationDeadlinePassed(event)) {
    throw new ClientInputError(`Registration closed on ${event.registrationDeadline}.`);
  }

  let details: RegistrationDetails | undefined;
  if (input.details !== undefined) {
    const errors = validateRegistrationDetails(input.details, true);
    if (!input.projectTitle?.trim()) errors.projectTitle = 'Enter your project title.';
    if (Object.keys(errors).length) throw new ClientInputError(Object.values(errors)[0]);
    details = { ...normalizeRegistrationDetails(input.details), acceptedAt: new Date().toISOString() };
  }
  const hasHardCapacity = hasRegistrationCapacityLimit(event.slug);
  const free = isFreeRegistration(event);
  if (!free && !event.qrImageUrl && !event.upiVpa) {
    throw new ClientInputError('Payment details for this track are not published yet. Please check back later.');
  }

  const validation = validateTeamSubmission({
    eventSlug: event.slug,
    teamName: input.teamName,
    projectTitle: input.projectTitle,
    collegeName: input.collegeName,
    leaderPhone: input.leaderPhone,
    leaderEmail: input.leaderEmail,
    members: input.members,
    eligibilityConfirmed: input.eligibilityConfirmed,
    rulesConfirmed: input.rulesConfirmed,
    consentConfirmed: input.consentConfirmed,
  });

  if (Array.isArray(input.members) && input.members.some(member => member.profile !== undefined)) {
    Object.assign(validation.errors, validateParticipantProfiles(input.members));
    validation.valid = Object.keys(validation.errors).length === 0;
  }
  if (!validation.valid) {
    throw new ClientInputError(Object.values(validation.errors)[0] || 'Invalid team registration details.');
  }

  // Paid tracks need a valid UTR and screenshot; free tracks skip the payment proof entirely.
  let normalizedUtr = '';
  let mime: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/png';
  let fileSha256 = '';
  const fileBuffer = input.fileBuffer;
  if (!free) {
    if (!fileBuffer || fileBuffer.length === 0) throw new ClientInputError('Payment screenshot image is required.');
    normalizedUtr = normalizeUtr(input.utrNumber);
    if (!isValidUtr(normalizedUtr)) {
      throw new ClientInputError('Enter a valid 12-digit UPI UTR / Transaction Reference Number.');
    }
    const detected = detectImageMimeFromMagicBytes(fileBuffer);
    if (!detected) throw new ClientInputError('Payment screenshot must be a valid JPEG, PNG, or WebP image.');
    mime = detected;
    if (fileBuffer.length > 5 * 1024 * 1024) {
      throw new ClientInputError('Payment screenshot exceeds the 5 MB upload limit.');
    }
    fileSha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');
  }
  const activeMembers = sortByRole(
    input.members.map(({ otherAcademicLevel, ...member }) => ({
      ...member,
      academicLevel:
        member.academicLevel.trim() === OTHER_ACADEMIC_LEVEL
          ? otherAcademicLevel?.trim() ?? ''
          : member.academicLevel.trim(),
      collegeOverride: member.collegeOverride?.trim() || input.collegeName.trim(),
      profile: member.profile ? normalizeParticipantProfile(member.profile) : undefined,
    }))
  );
  const fees = calculateRegistrationFee(activeMembers, event.baseFee, event.lunchFee);
  const cleanPhone = normalizePhone(input.leaderPhone);
  const cleanEmail = input.leaderEmail.trim().toLowerCase();
  const cleanTeamName = input.teamName.trim();
  const cleanProjectTitle = (input.projectTitle || '').trim();
  const cleanCollege = input.collegeName.trim();

  if (isPostgresConfigured()) {
    return pgStore.insertRegistration({
      event,
      hasHardCapacity,
      free,
      members: activeMembers,
      fees,
      teamName: cleanTeamName,
      projectTitle: cleanProjectTitle,
      details,
      collegeName: cleanCollege,
      leaderPhone: cleanPhone,
      leaderEmail: cleanEmail,
      eligibilityConfirmed: input.eligibilityConfirmed,
      rulesConfirmed: input.rulesConfirmed,
      consentConfirmed: input.consentConfirmed,
      utrNumber: normalizedUtr,
      upiApp: input.upiApp,
      mime,
      fileSha256,
      storageName: `${event.slug}/${crypto.randomUUID()}.${extFromMime(mime)}`,
      fileBuffer,
      codePrefix: teamCodePrefix(event),
    });
  }

  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    const activeEventRegs = store.registrations.filter((r) => r.eventId === event.id && r.status !== 'rejected');
    const isWaitlisted = activeEventRegs.length >= event.maxTeams;
    if (hasHardCapacity && isWaitlisted) throw new RegistrationFullError(event.trackTitle);

    if (activeEventRegs.some((r) => r.teamName.toLowerCase() === cleanTeamName.toLowerCase())) {
      throw new ClientInputError(`Team name "${cleanTeamName}" is already registered for ${event.title}.`);
    }

    const activeParticipantIds = new Set(
      store.members
        .filter((m) => {
          const reg = store.registrations.find((r) => r.id === m.registrationId);
          return m.eventId === event.id && reg && reg.status !== 'rejected';
        })
        .map((m) => m.participantId.trim().toLowerCase())
    );
    for (const member of activeMembers) {
      if (activeParticipantIds.has(member.participantId.trim().toLowerCase())) {
        throw new ClientInputError(
          `Student ID "${member.participantId}" is already registered in another team for ${event.title}.`
        );
      }
    }

    if (!free) {
      const activeProofs = store.proofs.filter((p) => p.reviewStatus !== 'rejected');
      if (activeProofs.some((p) => p.utrNumber.toUpperCase() === normalizedUtr)) {
        throw new ClientInputError(`UTR / Reference "${normalizedUtr}" has already been used for another registration.`);
      }
      if (activeProofs.some((p) => p.fileSha256 === fileSha256)) {
        throw new ClientInputError('This exact payment screenshot file has already been submitted.');
      }
    }

    const prefix = teamCodePrefix(event);
    const priorSequences = store.events
      .filter((item) => teamCodePrefix(item) === prefix)
      .map((item) => store.eventSequences[item.id] || 0);
    const lastIssued = highestTeamSequence(store.registrations.map((r) => r.teamCode), prefix);
    const nextSeq = Math.max(lastIssued, ...priorSequences) + 1;
    store.eventSequences[event.id] = nextSeq;
    const teamCode = formatTeamCode(prefix, nextSeq);
    const now = new Date().toISOString();
    const regId = crypto.randomUUID();
    const fileName = `${regId}-${Date.now()}.${extFromMime(mime)}`;
    if (!free && fileBuffer) fs.writeFileSync(path.join(UPLOAD_DIR, fileName), fileBuffer);

    const registration: StoredRegistration = {
      id: regId,
      teamCode,
      eventId: event.id,
      teamName: cleanTeamName,
      projectTitle: cleanProjectTitle,
      details,
      collegeName: cleanCollege,
      leaderPhone: cleanPhone,
      leaderEmail: cleanEmail,
      memberCount: activeMembers.length,
      lunchCount: fees.lunchCount,
      vegCount: fees.vegCount,
      nonVegCount: fees.nonVegCount,
      baseFee: fees.baseFee,
      lunchTotal: fees.lunchTotal,
      totalFee: fees.totalFee,
      status: isWaitlisted ? 'waitlisted' : 'pending',
      slotNumber: null,
      groupName: null,
      eligibilityConfirmed: input.eligibilityConfirmed,
      rulesConfirmed: input.rulesConfirmed,
      consentConfirmed: input.consentConfirmed,
      rejectionReason: null,
      lastEmailStatus: 'pending_send',
      lastEmailAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const storedMembers: StoredTeamMember[] = activeMembers.map((m) => ({
      ...m,
      id: crypto.randomUUID(),
      registrationId: regId,
      eventId: event.id,
      fullName: m.fullName.trim(),
      memberRole: m.memberRole.trim(),
      participantId: m.participantId.trim(),
      dietType: m.wantsLunch ? m.dietType : 'NONE',
    }));

    const proof: StoredPaymentProof | null = free ? null : {
      id: crypto.randomUUID(),
      registrationId: regId,
      utrNumber: normalizedUtr,
      upiApp: input.upiApp.trim() || 'UPI',
      paidAmount: fees.totalFee,
      screenshotPath: fileName,
      fileSha256,
      reviewStatus: 'pending',
      rejectionReason: null,
      verifiedBy: null,
      verifiedAt: null,
      createdAt: now,
    };

    const audit: StoredAuditLog = {
      id: crypto.randomUUID(),
      registrationId: regId,
      actorLabel: `LEADER (${cleanPhone})`,
      action: 'SUBMIT',
      notes: free
        ? `Submitted team (${storedMembers.length} members, free registration).`
        : `Submitted team (${storedMembers.length} members, Rs. ${fees.totalFee}, UTR ${normalizedUtr}).`,
      createdAt: now,
    };

    store.registrations.push(registration);
    store.members.push(...storedMembers);
    if (proof) store.proofs.push(proof);
    store.auditLogs.push(audit);
    writeLocalStore(store);

    return { registration, event, members: storedMembers, proofs: proof ? [proof] : [], auditLogs: [audit] };
  }

  const prefix = teamCodePrefix(event);
  const participantIds = activeMembers.map((m) => m.participantId.trim());
  const [activeCountRes, dupUtrRes, dupHashRes, recentCodesRes, activeTeamsRes, dupMembersRes] = await Promise.all([
    countActiveRegistrations(sb, event.id),
    free
      ? Promise.resolve({ data: [] as { id: string }[], error: null })
      : sb.from('payment_proofs').select('id').eq('utr_number', normalizedUtr).neq('review_status', 'rejected').limit(1),
    free
      ? Promise.resolve({ data: [] as { id: string }[], error: null })
      : sb.from('payment_proofs').select('id').eq('file_sha256', fileSha256).neq('review_status', 'rejected').limit(1),
    sb.from('registrations').select('team_code').like('team_code', `${prefix}-%`).order('created_at', { ascending: false }).limit(12),
    sb
      .from('registrations')
      .select('id')
      .eq('event_id', event.id)
      .neq('status', 'rejected')
      .ilike('team_name', cleanTeamName.replace(/[\\%_]/g, (c) => `\\${c}`))
      .limit(1),
    sb.from('team_members').select('participant_id').eq('event_id', event.id).in('participant_id', participantIds),
  ]);

  const firstError = [activeCountRes, dupUtrRes, dupHashRes, recentCodesRes, activeTeamsRes, dupMembersRes]
    .map((r) => r.error)
    .find(Boolean);
  if (firstError) {
    console.error('Registration pre-check failed:', firstError.message);
    throw new ClientInputError('Registration service is busy. Please try again in a moment.');
  }

  const isWaitlisted = (activeCountRes.count || 0) >= event.maxTeams;
  if (hasHardCapacity && isWaitlisted) throw new RegistrationFullError(event.trackTitle);
  const highestTeamNumber = highestTeamSequence((recentCodesRes.data || []).map((row) => row.team_code), prefix);
  if (dupUtrRes.data && dupUtrRes.data.length > 0) {
    throw new ClientInputError(`UTR / Reference "${normalizedUtr}" has already been submitted.`);
  }
  if (dupHashRes.data && dupHashRes.data.length > 0) {
    throw new ClientInputError('This exact payment screenshot file has already been submitted.');
  }
  if (activeTeamsRes.data && activeTeamsRes.data.length > 0) {
    throw new ClientInputError(`Team name "${cleanTeamName}" is already registered for ${event.title}.`);
  }
  const takenId = (dupMembersRes.data || [])[0];
  if (takenId) {
    throw new ClientInputError(
      `Student ID "${takenId.participant_id}" is already registered in another team for ${event.title}.`
    );
  }

  const storagePath = `${event.slug}/${crypto.randomUUID()}.${extFromMime(mime)}`;
  const insertRegistration = async () => {
    let row: Record<string, unknown> | null = null;
    let err: { code?: string; message: string } | null = null;
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      const sequence = attempt < 6 ? highestTeamNumber + attempt : crypto.randomInt(100_000_000, 1_000_000_000);
      const teamCode = formatTeamCode(prefix, sequence);
      const result = await sb
        .from('registrations')
        .insert({
          team_code: teamCode,
          event_id: event.id,
          team_name: cleanTeamName,
          project_title: cleanProjectTitle,
          registration_details: details ?? {},
          college_name: cleanCollege,
          leader_phone: cleanPhone,
          leader_email: cleanEmail,
          member_count: activeMembers.length,
          lunch_count: fees.lunchCount,
          veg_count: fees.vegCount,
          non_veg_count: fees.nonVegCount,
          base_fee: fees.baseFee,
          lunch_total: fees.lunchTotal,
          total_fee: fees.totalFee,
          status: isWaitlisted ? 'waitlisted' : 'pending',
          last_email_status: 'pending_send',
          eligibility_confirmed: input.eligibilityConfirmed,
          rules_confirmed: input.rulesConfirmed,
          consent_confirmed: input.consentConfirmed,
        })
        .select()
        .single();
      row = (result.data as Record<string, unknown> | null) ?? null;
      err = result.error;
      const codeClash = isUniqueViolation(err) && /team_code/i.test(err?.message || '');
      if (!codeClash) break;
    }
    return { row, err };
  };

  const uploadProof = () =>
    sb.storage.from('payment-proofs').upload(storagePath, fileBuffer!, { contentType: mime, upsert: false });
  const [regResult, parallelUpload] = await Promise.all([
    insertRegistration(),
    hasHardCapacity || free ? null : uploadProof(),
  ]);
  const regRow = regResult.row;
  const regErr = regResult.err;
  const uploadRes = free ? null : (parallelUpload ?? (regRow && !regErr ? await uploadProof() : null));

  if (uploadRes?.error || regErr || !regRow) {
    if (regRow) await sb.from('registrations').delete().eq('id', String(regRow.id));
    if (uploadRes && !uploadRes.error) await sb.storage.from('payment-proofs').remove([storagePath]);
    if (regErr?.code === 'PES01') throw new RegistrationFullError(event.trackTitle);
    if (regErr?.code === 'PES02') throw new ClientInputError('Registrations for this track are currently closed.');
    if (uploadRes?.error) {
      console.error('Payment proof upload failed:', uploadRes.error.message);
      throw new ClientInputError('Unable to save payment screenshot. Please try again.');
    }
    if (isUniqueViolation(regErr) && /team_name/i.test(regErr?.message || '')) {
      throw new ClientInputError(`Team name "${cleanTeamName}" is already registered for ${event.title}.`);
    }
    console.error('Registration insert failed:', regErr?.message);
    throw new ClientInputError('Registration could not be saved. Please try again.');
  }

  const regId = String(regRow.id);
  const memberInserts = activeMembers.map((m) => ({
    registration_id: regId,
    event_id: event.id,
    slot_role: m.slotRole,
    full_name: m.fullName.trim(),
    member_role: m.memberRole.trim(),
    participant_id: m.participantId.trim(),
    academic_level: m.academicLevel,
    college_override: m.collegeOverride || null,
    participant_profile: m.profile ?? {},
    wants_lunch: m.wantsLunch,
    diet_type: m.wantsLunch ? m.dietType : 'NONE',
  }));

  const [memRes, proofRes, auditRes] = await Promise.all([
    sb.from('team_members').insert(memberInserts).select(),
    free
      ? Promise.resolve({ data: null, error: null })
      : sb
          .from('payment_proofs')
          .insert({
            registration_id: regId,
            utr_number: normalizedUtr,
            upi_app: input.upiApp.trim() || 'UPI',
            paid_amount: fees.totalFee,
            screenshot_path: storagePath,
            file_sha256: fileSha256,
            review_status: 'pending',
          })
          .select()
          .single(),
    sb
      .from('payment_audit_logs')
      .insert({
        registration_id: regId,
        actor_label: `LEADER (${cleanPhone})`,
        action: 'SUBMIT',
        notes: free
          ? `Submitted team (${activeMembers.length} members, free registration).`
          : `Submitted team (${activeMembers.length} members, Rs. ${fees.totalFee}, UTR ${normalizedUtr}).`,
      })
      .select()
      .single(),
  ]);

  if (memRes.error || proofRes.error || (!free && !proofRes.data)) {
    await sb.from('registrations').delete().eq('id', regId);
    if (!free) await sb.storage.from('payment-proofs').remove([storagePath]);
    if (isUniqueViolation(memRes.error)) {
      throw new ClientInputError('One of these Student IDs is already registered in another team for this track.');
    }
    if (isUniqueViolation(proofRes.error)) {
      throw new ClientInputError('This UTR or payment screenshot has already been submitted.');
    }
    console.error('Registration write failed:', (memRes.error || proofRes.error)?.message);
    throw new ClientInputError('Unable to save your registration. Please try again.');
  }

  return {
    registration: mapSupabaseRegistration(regRow as Record<string, unknown>),
    event,
    members: sortByRole((memRes.data || []).map((m) => mapSupabaseMember(m as Record<string, unknown>))),
    proofs: proofRes.data ? [mapSupabaseProof(proofRes.data as Record<string, unknown>)] : [],
    auditLogs: auditRes.data ? [mapSupabaseAudit(auditRes.data as Record<string, unknown>)] : [],
  };
}

export async function recordEmailAudit(
  registrationId: string,
  sent: boolean,
  notes: string,
  expectedStatus?: RegistrationStatus
): Promise<void> {
  const now = new Date().toISOString();
  const statusStr = sent ? 'sent' : 'failed_or_unconfigured';
  const action = sent ? 'EMAIL_SENT' : 'EMAIL_FAIL';
  if (isPostgresConfigured()) return pgStore.recordEmail(registrationId, sent, notes, expectedStatus);
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    const reg = store.registrations.find((r) => r.id === registrationId);
    if (reg && (!expectedStatus || reg.status === expectedStatus)) {
      reg.lastEmailStatus = statusStr;
      reg.lastEmailAt = now;
      reg.updatedAt = now;
    }
    store.auditLogs.push({
      id: crypto.randomUUID(),
      registrationId,
      actorLabel: 'EMAIL_SERVICE',
      action,
      notes,
      createdAt: now,
    });
    writeLocalStore(store);
    return;
  }

  let update = sb
    .from('registrations')
    .update({ last_email_status: statusStr, last_email_at: now, updated_at: now })
    .eq('id', registrationId);
  if (expectedStatus) update = update.eq('status', expectedStatus);
  const { error: statusError } = await update;
  if (statusError) throw new Error('Email status update failed.');

  const { error: auditError } = await sb.from('payment_audit_logs').insert({
    registration_id: registrationId,
    actor_label: 'EMAIL_SERVICE',
    action,
    notes,
  });
  if (auditError) throw new Error('Email audit update failed.');
}

/** One identifier reveals status only, never the other identifier or payment/member data. */
export async function lookupRegistrationStatus(teamCodeRaw: string, phoneRaw: string) {
  const code = teamCodeRaw.trim().toUpperCase();
  const phone = normalizePhone(phoneRaw);
  if ((!code && !phone) || (code && !/^[A-Z0-9-]{3,40}$/.test(code)) || (phoneRaw.trim() && !isValidIndianPhone(phone))) {
    throw new ClientInputError('Enter a valid Team Registration ID or 10-digit team leader mobile number.');
  }
  if (isPostgresConfigured()) return pgStore.statusLookup(code, phone);
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    return store.registrations
      .filter((r) => (!code || r.teamCode.toUpperCase() === code) && (!phone || r.leaderPhone === phone))
      .map((r) => {
        const event = store.events.find((e) => e.id === r.eventId);
        return {
          teamName: r.teamName,
          status: r.status,
          slotNumber: r.slotNumber,
          groupName: r.groupName,
          eventTitle: event?.title || '',
          venueLabel: event?.venueLabel || '',
          eventDateLabel: event?.eventDateLabel || '',
        };
      });
  }
  let query = sb
    .from('registrations')
    .select('team_name,status,slot_number,group_name,events(slug,title,venue_label,event_date_label)')
    .order('created_at', { ascending: false });
  if (code) query = query.eq('team_code', code);
  if (phone) query = query.eq('leader_phone', phone);
  const { data, error } = await query;
  if (error) throw new Error('Status lookup unavailable.');
  return (data || []).map((row) => {
    const event = (Array.isArray(row.events) ? row.events[0] : row.events) as
      | { slug: string; title: string; venue_label: string; event_date_label: string }
      | null;
    return {
      teamName: row.team_name,
      status: row.status,
      slotNumber: row.slot_number,
      groupName: row.group_name,
      eventTitle: event?.title || '',
      ...currentSchedule(event?.slug || '', event?.venue_label || '', event?.event_date_label || ''),
    };
  });
}

export async function trackRegistration(teamCodeRaw: string, leaderPhoneRaw: string): Promise<RegistrationBundle | null> {
  const cleanCode = teamCodeRaw.trim().toUpperCase();
  const cleanPhone = normalizePhone(leaderPhoneRaw);
  if (!cleanCode || !isValidIndianPhone(cleanPhone)) return null;

  if (isPostgresConfigured()) return pgStore.trackBundle(cleanCode, cleanPhone);
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    const matches = store.registrations.filter(
      (r) => r.teamCode.toUpperCase() === cleanCode && r.leaderPhone === cleanPhone
    );
    return matches.length === 1 ? loadLocalBundle(store, matches[0]) : null;
  }

  const { data: regRow, error: regErr } = await sb
    .from('registrations')
    .select('*')
    .eq('team_code', cleanCode)
    .eq('leader_phone', cleanPhone)
    .maybeSingle();
  if (regErr) throw new Error(`Registration lookup failed: ${regErr.message}`);
  if (!regRow) return null;
  return loadSupabaseBundle(sb, regRow as Record<string, unknown>);
}

/** Records (or clears) the team's WhatsApp group confirmation inside the registration details, so no migration is needed. */
export async function setWhatsappJoined(registrationId: string, joined: boolean): Promise<StoredRegistration | null> {
  if (isPostgresConfigured()) return pgStore.setWhatsappJoined(registrationId, joined);
  const now = new Date().toISOString();
  const apply = (details: RegistrationDetails | undefined) => {
    const next = { ...details } as RegistrationDetails;
    if (joined) next.whatsappJoinedAt ||= now;
    else delete next.whatsappJoinedAt;
    return next;
  };
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    const reg = store.registrations.find((r) => r.id === registrationId);
    if (!reg) return null;
    reg.details = apply(reg.details);
    reg.updatedAt = now;
    writeLocalStore(store);
    return reg;
  }
  const current = await getRegistrationBundleById(registrationId);
  if (!current) return null;
  const { data, error } = await sb
    .from('registrations')
    .update({ registration_details: apply(current.registration.details), updated_at: now })
    .eq('id', registrationId)
    .select()
    .single();
  if (error || !data) throw new Error('WhatsApp confirmation update failed.');
  return mapSupabaseRegistration(data as Record<string, unknown>);
}

function loadLocalBundle(store: LocalStoreData, registration: StoredRegistration): RegistrationBundle {
  const event = store.events.find((e) => e.id === registration.eventId) || DEFAULT_EVENTS[0];
  const members = sortByRole(store.members.filter((m) => m.registrationId === registration.id));
  const proofs = store.proofs
    .filter((p) => p.registrationId === registration.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const auditLogs = store.auditLogs
    .filter((a) => a.registrationId === registration.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { registration, event, members, proofs, auditLogs };
}

async function loadSupabaseBundle(sb: SupabaseClient, regRow: Record<string, unknown>): Promise<RegistrationBundle> {
  const reg = mapSupabaseRegistration(regRow);
  const [{ data: evtRow }, { data: memRows }, { data: proofRows }, { data: auditRows }] = await Promise.all([
    sb.from('events').select('*').eq('id', reg.eventId).maybeSingle(),
    sb.from('team_members').select('*').eq('registration_id', reg.id),
    sb.from('payment_proofs').select('*').eq('registration_id', reg.id).order('created_at', { ascending: false }),
    sb.from('payment_audit_logs').select('*').eq('registration_id', reg.id).order('created_at', { ascending: false }),
  ]);

  return {
    registration: reg,
    event: evtRow ? mapSupabaseEvent(evtRow as Record<string, unknown>) : DEFAULT_EVENTS[0],
    members: sortByRole((memRows || []).map((m) => mapSupabaseMember(m as Record<string, unknown>))),
    proofs: (proofRows || []).map((p) => mapSupabaseProof(p as Record<string, unknown>)),
    auditLogs: (auditRows || []).map((a) => mapSupabaseAudit(a as Record<string, unknown>)),
  };
}

export async function getRegistrationBundleById(registrationId: string): Promise<RegistrationBundle | null> {
  if (isPostgresConfigured()) return pgStore.getBundleById(registrationId);
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    const reg = store.registrations.find((r) => r.id === registrationId);
    return reg ? loadLocalBundle(store, reg) : null;
  }
  if (!/^[0-9a-f-]{36}$/i.test(registrationId)) return null;
  const { data: regRow, error } = await sb.from('registrations').select('*').eq('id', registrationId).maybeSingle();
  if (error) throw new Error(`Registration lookup failed: ${error.message}`);
  return regRow ? loadSupabaseBundle(sb, regRow as Record<string, unknown>) : null;
}

async function reactivateRejectedTeam(bundle: RegistrationBundle): Promise<void> {
  const reg = bundle.registration;
  if (reg.status !== 'rejected') return;
  const ids = bundle.members.map((m) => m.participantId.trim().toLowerCase());
  const sb = getSupabaseServiceClient();

  if (!sb) {
    const store = readLocalStore();
    const activeOthers = store.registrations.filter(
      (r) => r.eventId === reg.eventId && r.id !== reg.id && r.status !== 'rejected'
    );
    if (activeOthers.some((r) => r.teamName.toLowerCase() === reg.teamName.toLowerCase())) {
      throw new ClientInputError(`Team name "${reg.teamName}" has since been registered by another team.`);
    }
    const activeIds = new Set(
      store.members
        .filter((m) => activeOthers.some((r) => r.id === m.registrationId))
        .map((m) => m.participantId.trim().toLowerCase())
    );
    if (ids.some((id) => activeIds.has(id))) {
      throw new ClientInputError('A member from this team has since been registered in another team.');
    }
    return;
  }

  const { data: nameRows, error: nameErr } = await sb
    .from('registrations')
    .select('id')
    .eq('event_id', reg.eventId)
    .neq('id', reg.id)
    .neq('status', 'rejected')
    .ilike('team_name', reg.teamName.replace(/[\\%_]/g, (c) => `\\${c}`))
    .limit(1);
  if (nameErr) throw new ClientInputError('Unable to complete the database request. Please try again.');
  if (nameRows && nameRows.length > 0) {
    throw new ClientInputError(`Team name "${reg.teamName}" has since been registered by another team.`);
  }

  for (const member of bundle.members) {
    const { error } = await sb.from('team_members').update({ participant_id: member.participantId }).eq('id', member.id);
    if (error) {
      for (const restored of bundle.members) {
        if (restored.id === member.id) break;
        await sb
          .from('team_members')
          .update({ participant_id: releasedParticipantId(restored.participantId, reg.id) })
          .eq('id', restored.id);
      }
      if (isUniqueViolation(error)) {
        throw new ClientInputError(`Student ID "${member.participantId}" has since been registered in another team.`);
      }
      throw new ClientInputError('Unable to complete the database request. Please try again.');
    }
  }
}

async function releaseRejectedTeamIds(sb: SupabaseClient, registrationId: string): Promise<void> {
  const { data: rows, error } = await sb
    .from('team_members')
    .select('id, participant_id')
    .eq('registration_id', registrationId);
  if (error) {
    console.error('Could not release participant IDs:', error.message);
    return;
  }
  await Promise.all(
    (rows || [])
      .filter((row) => !String(row.participant_id).includes(RELEASED_ID_MARKER))
      .map((row) =>
        sb
          .from('team_members')
          .update({ participant_id: releasedParticipantId(String(row.participant_id), registrationId) })
          .eq('id', row.id)
      )
  );
}

export async function resubmitPaymentProof(input: {
  teamCode: string;
  leaderPhone: string;
  utrNumber: string;
  upiApp: string;
  fileBuffer: Buffer;
}): Promise<RegistrationBundle> {
  const bundle = await trackRegistration(input.teamCode, input.leaderPhone);
  if (!bundle) {
    throw new ClientInputError('Team Registration ID and Team Leader Phone Number did not match any record.');
  }
  if (bundle.registration.status !== 'reupload_required' && bundle.registration.status !== 'rejected') {
    throw new ClientInputError('Re-upload is only permitted when payment proof is flagged or rejected.');
  }

  const normalizedUtr = normalizeUtr(input.utrNumber);
  if (!isValidUtr(normalizedUtr)) {
    throw new ClientInputError('Enter a valid 12-digit UPI UTR / Reference Number.');
  }
  const mime = detectImageMimeFromMagicBytes(input.fileBuffer);
  if (!mime) throw new ClientInputError('Payment screenshot must be JPEG, PNG, or WebP.');
  if (input.fileBuffer.length > 5 * 1024 * 1024) throw new ClientInputError('Payment screenshot exceeds 5 MB.');

  const fileSha256 = crypto.createHash('sha256').update(input.fileBuffer).digest('hex');
  const now = new Date().toISOString();
  const ownRegistrationId = bundle.registration.id;
  if (isPostgresConfigured()) {
    return pgStore.reuploadProof(bundle, {
      normalizedUtr,
      upiApp: input.upiApp,
      fileBuffer: input.fileBuffer,
      fileSha256,
      mime,
      storageName: `${bundle.event.slug}/${crypto.randomUUID()}.${extFromMime(mime)}`,
    });
  }
  const sb = getSupabaseServiceClient();

  if (!sb) {
    const store = readLocalStore();
    const activeProofs = store.proofs.filter((p) => p.reviewStatus !== 'rejected');
    if (
      activeProofs.some(
        (p) => p.registrationId !== ownRegistrationId && p.utrNumber.toUpperCase() === normalizedUtr
      )
    ) {
      throw new ClientInputError(`UTR "${normalizedUtr}" is already used by another submission.`);
    }
    if (activeProofs.some((p) => p.fileSha256 === fileSha256)) {
      throw new ClientInputError('This exact screenshot file has already been uploaded.');
    }
    await reactivateRejectedTeam(bundle);
    for (const p of store.proofs) {
      if (p.registrationId === ownRegistrationId && p.reviewStatus === 'reupload_required') {
        p.reviewStatus = 'rejected';
      }
    }

    const fileName = `${bundle.registration.id}-reup-${Date.now()}.${extFromMime(mime)}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, fileName), input.fileBuffer);

    const newProof: StoredPaymentProof = {
      id: crypto.randomUUID(),
      registrationId: bundle.registration.id,
      utrNumber: normalizedUtr,
      upiApp: input.upiApp.trim() || 'UPI',
      paidAmount: bundle.registration.totalFee,
      screenshotPath: fileName,
      fileSha256,
      reviewStatus: 'pending',
      rejectionReason: null,
      verifiedBy: null,
      verifiedAt: null,
      createdAt: now,
    };

    const reg = store.registrations.find((r) => r.id === bundle.registration.id)!;
    reg.status = 'pending';
    reg.rejectionReason = null;
    reg.updatedAt = now;

    store.proofs.push(newProof);
    store.auditLogs.push({
      id: crypto.randomUUID(),
      registrationId: reg.id,
      actorLabel: `LEADER (${reg.leaderPhone})`,
      action: 'REUPLOAD',
      notes: `Re-uploaded proof with UTR ${normalizedUtr}.`,
      createdAt: now,
    });
    writeLocalStore(store);

    return (await trackRegistration(reg.teamCode, reg.leaderPhone))!;
  }

  const { data: dupUtr, error: dupUtrErr } = await sb
    .from('payment_proofs')
    .select('id')
    .eq('utr_number', normalizedUtr)
    .neq('review_status', 'rejected')
    .neq('registration_id', ownRegistrationId)
    .limit(1);
  if (dupUtrErr) throw new ClientInputError('Unable to complete the database request. Please try again.');
  if (dupUtr && dupUtr.length > 0) {
    throw new ClientInputError(`UTR "${normalizedUtr}" is already used by another submission.`);
  }
  const { data: dupHash, error: dupHashErr } = await sb
    .from('payment_proofs')
    .select('id')
    .eq('file_sha256', fileSha256)
    .neq('review_status', 'rejected')
    .limit(1);
  if (dupHashErr) throw new ClientInputError('Unable to complete the database request. Please try again.');
  if (dupHash && dupHash.length > 0) {
    throw new ClientInputError('This exact screenshot file has already been uploaded.');
  }

  const wasRejected = bundle.registration.status === 'rejected';
  await reactivateRejectedTeam(bundle);
  try {
    return await storeSupabaseReupload(sb, bundle, {
      normalizedUtr,
      upiApp: input.upiApp,
      fileBuffer: input.fileBuffer,
      fileSha256,
      mime,
      now,
    });
  } catch (err) {
    if (wasRejected) await releaseRejectedTeamIds(sb, ownRegistrationId);
    throw err;
  }
}

async function storeSupabaseReupload(
  sb: SupabaseClient,
  bundle: RegistrationBundle,
  input: {
    normalizedUtr: string;
    upiApp: string;
    fileBuffer: Buffer;
    fileSha256: string;
    mime: 'image/jpeg' | 'image/png' | 'image/webp';
    now: string;
  }
): Promise<RegistrationBundle> {
  const { normalizedUtr, fileSha256, mime, now } = input;
  const ownRegistrationId = bundle.registration.id;
  const storagePath = `${bundle.event.slug}/${crypto.randomUUID()}.${extFromMime(mime)}`;
  const { error: uploadErr } = await sb.storage
    .from('payment-proofs')
    .upload(storagePath, input.fileBuffer, { contentType: mime });
  if (uploadErr) throw new ClientInputError('Unable to save the image. Please try again.');

  const { data: supersededRows, error: supersedeErr } = await sb
    .from('payment_proofs')
    .update({ review_status: 'rejected' })
    .eq('registration_id', ownRegistrationId)
    .eq('review_status', 'reupload_required')
    .select('id');
  if (supersedeErr) {
    await sb.storage.from('payment-proofs').remove([storagePath]);
    throw new ClientInputError('Unable to save payment proof. Please try again.');
  }
  const supersededIds = (supersededRows || []).map((row) => String(row.id));

  const { error: proofErr } = await sb.from('payment_proofs').insert({
    registration_id: bundle.registration.id,
    utr_number: normalizedUtr,
    upi_app: input.upiApp.trim() || 'UPI',
    paid_amount: bundle.registration.totalFee,
    screenshot_path: storagePath,
    file_sha256: fileSha256,
    review_status: 'pending',
  });
  if (proofErr) {
    if (supersededIds.length > 0) {
      await sb.from('payment_proofs').update({ review_status: 'reupload_required' }).in('id', supersededIds);
    }
    await sb.storage.from('payment-proofs').remove([storagePath]);
    throw new ClientInputError('Unable to save payment proof. Please try again.');
  }

  const { error: statusErr } = await sb
    .from('registrations')
    .update({ status: 'pending', rejection_reason: null, updated_at: now })
    .eq('id', bundle.registration.id);
  if (statusErr) {
    console.error('Re-upload status update failed:', statusErr.message);
    throw new ClientInputError('Your proof was saved but the status could not be updated. Please contact the organizers.');
  }

  await sb.from('payment_audit_logs').insert({
    registration_id: bundle.registration.id,
    actor_label: `LEADER (${bundle.registration.leaderPhone})`,
    action: 'REUPLOAD',
    notes: `Re-uploaded proof with UTR ${normalizedUtr}.`,
  });

  return (await trackRegistration(bundle.registration.teamCode, bundle.registration.leaderPhone))!;
}

const CHECK_IN_SETUP_ERROR_CODES = new Set(['PGRST200', 'PGRST202', 'PGRST204', 'PGRST205', '42501', '42703', '42P01']);

export function isCheckInSetupError(error: unknown): boolean {
  const code = (error as { code?: string })?.code;
  return CHECK_IN_SETUP_ERROR_CODES.has(code || '');
}

export type AdminTeamMember = StoredTeamMember & { attendance: AttendanceMark | null };
export type AdminRegistrationBundle = Omit<RegistrationBundle, 'auditLogs' | 'members'> & {
  members: AdminTeamMember[];
};

export async function listAdminDashboardData(): Promise<{
  events: CampusEvent[];
  bundles: AdminRegistrationBundle[];
}> {
  if (isPostgresConfigured()) return pgStore.adminDashboard();
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const events = await listPublicEvents();
    const eventMap = new Map(events.map((e) => [e.id, e]));
    const store = readLocalStore();
    const attendanceByMember = new Map((store.attendance ?? []).map((mark) => [mark.memberId, mark]));
    const bundles: AdminRegistrationBundle[] = store.registrations
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((reg) => {
        const proofs = store.proofs
          .filter((p) => p.registrationId === reg.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        const latest = proofs[0];
        return {
          registration: reg,
          event: eventMap.get(reg.eventId) || DEFAULT_EVENTS[0],
          members: sortByRole(store.members.filter((m) => m.registrationId === reg.id)).map((m) => ({
            ...m,
            attendance: attendanceByMember.get(m.id) ?? null,
          })),
          proofs,
          latestProofUrl: latest ? `/api/admin/proof-image/${latest.id}` : null,
        };
      });

    return { events, bundles };
  }

  const [events, regRes, memRes, proofRes, attRes] = await Promise.all([
    listPublicEvents(),
    sb.from('registrations').select('*').order('created_at', { ascending: false }),
    sb.from('team_members').select('*'),
    sb.from('payment_proofs').select('*').order('created_at', { ascending: false }),
    sb.from('check_in_attendance').select('member_id,checked_in_at,checked_in_by'),
  ]);
  const loadErr = [regRes, memRes, proofRes].map((r) => r.error).find(Boolean);
  if (loadErr) throw new Error(`Admin dashboard load failed: ${loadErr.message}`);
  if (attRes.error && !isCheckInSetupError(attRes.error)) {
    throw new Error(`Admin dashboard load failed: ${attRes.error.message}`);
  }
  const attendanceByMember = new Map<string, AttendanceMark>();
  for (const row of attRes.data || []) {
    const mark = mapAttendance(row as { member_id: string; checked_in_at: string; checked_in_by: string });
    attendanceByMember.set(mark.memberId, mark);
  }
  const eventMap = new Map(events.map((e) => [e.id, e]));

  const membersByReg = new Map<string, AdminTeamMember[]>();
  for (const row of memRes.data || []) {
    const m = mapSupabaseMember(row as Record<string, unknown>);
    const list = membersByReg.get(m.registrationId) || [];
    list.push({ ...m, attendance: attendanceByMember.get(m.id) ?? null });
    membersByReg.set(m.registrationId, list);
  }

  const proofsByReg = new Map<string, StoredPaymentProof[]>();
  for (const row of proofRes.data || []) {
    const p = mapSupabaseProof(row as Record<string, unknown>);
    const list = proofsByReg.get(p.registrationId) || [];
    list.push(p);
    proofsByReg.set(p.registrationId, list);
  }

  const bundles: AdminRegistrationBundle[] = [];
  for (const row of regRes.data || []) {
    const reg = mapSupabaseRegistration(row as Record<string, unknown>);
    const proofs = proofsByReg.get(reg.id) || [];
    const latest = proofs[0];
    bundles.push({
      registration: reg,
      event: eventMap.get(reg.eventId) || DEFAULT_EVENTS[0],
      members: sortByRole(membersByReg.get(reg.id) || []) as AdminTeamMember[],
      proofs,
      latestProofUrl: latest ? `/api/admin/proof-image/${latest.id}` : null,
    });
  }

  return { events, bundles };
}

export async function getProofFile(proofId: string): Promise<{ buffer: Buffer; mime: string } | null> {
  if (isPostgresConfigured()) return pgStore.getProofImage(proofId);
  const sb = getSupabaseServiceClient();
  if (!sb) return getLocalProofFile(proofId);
  if (!/^[0-9a-f-]{36}$/i.test(proofId)) return null;
  const { data: row } = await sb.from('payment_proofs').select('screenshot_path').eq('id', proofId).maybeSingle();
  if (!row?.screenshot_path) return null;
  const { data: blob, error } = await sb.storage.from('payment-proofs').download(String(row.screenshot_path));
  if (error || !blob) return null;
  const buffer = Buffer.from(await blob.arrayBuffer());
  return { buffer, mime: detectImageMimeFromMagicBytes(buffer) || 'image/jpeg' };
}

export async function getLocalProofFile(proofId: string): Promise<{ buffer: Buffer; mime: string } | null> {
  const store = readLocalStore();
  const proof = store.proofs.find((p) => p.id === proofId);
  if (!proof) return null;
  const fullPath = path.join(UPLOAD_DIR, path.basename(proof.screenshotPath));
  if (!fs.existsSync(fullPath)) return null;
  const buffer = fs.readFileSync(fullPath);
  const mime = detectImageMimeFromMagicBytes(buffer) || 'image/jpeg';
  return { buffer, mime };
}

export async function getLocalQrFile(fileName: string): Promise<{ buffer: Buffer; mime: string } | null> {
  if (!/^qr-[a-z0-9-]{1,80}-\d{1,16}\.(?:jpg|png|webp)$/i.test(fileName)) return null;
  if (isPostgresConfigured()) return pgStore.getQrFile(fileName);
  const fullPath = path.join(QR_DIR, fileName);
  if (!fs.existsSync(fullPath)) return null;
  const buffer = fs.readFileSync(fullPath);
  const mime = detectImageMimeFromMagicBytes(buffer) || 'image/png';
  return { buffer, mime };
}

export async function decideRegistrationPayment(input: {
  registrationId: string;
  decision: 'approve' | 'reject' | 'reupload_required';
  reason?: string;
  actorEmail: string;
  actorId?: string | null;
}): Promise<RegistrationBundle> {
  if (isPostgresConfigured()) return pgStore.decide(input);
  const supabase = getSupabaseServiceClient();
  if (supabase) return decideInSupabase(supabase, input);

  const now = new Date().toISOString();
  const current = await getRegistrationBundleById(input.registrationId);
  if (!current) throw new ClientInputError('Registration not found.');
  if (input.decision !== 'reject') await reactivateRejectedTeam(current);

  const store = readLocalStore();
  const reg = store.registrations.find((r) => r.id === input.registrationId);
  if (!reg) throw new ClientInputError('Registration not found.');
  const event = store.events.find((e) => e.id === reg.eventId) || DEFAULT_EVENTS[0];
  const latestProof = store.proofs
    .filter((p) => p.registrationId === reg.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

  if (input.decision === 'approve') {
    const takenSlots = store.registrations
      .filter((r) => r.eventId === reg.eventId && r.status === 'verified' && r.id !== reg.id)
      .map((r) => r.slotNumber);
    const slot = chooseApprovalSlot(reg, takenSlots, event.maxTeams);

    reg.status = 'verified';
    reg.slotNumber = slot.slotNumber;
    reg.groupName = slot.groupName;
    reg.rejectionReason = null;
    reg.updatedAt = now;
    if (latestProof) {
      latestProof.reviewStatus = 'approved';
      latestProof.rejectionReason = null;
      latestProof.verifiedAt = now;
      latestProof.verifiedBy = input.actorEmail;
    }
    store.auditLogs.push({
      id: crypto.randomUUID(),
      registrationId: reg.id,
      actorLabel: input.actorEmail,
      action: 'APPROVE',
      notes: `${latestProof ? `Verified UTR ${latestProof.utrNumber}.` : 'Approved team (free registration).'} Assigned ${slot.groupName} · ${slot.slotNumber}.`,
      createdAt: now,
    });
  } else {
    const reasonText =
      input.reason?.trim() ||
      (input.decision === 'reupload_required'
        ? 'Screenshot unclear or UTR could not be matched. Please re-upload a clear receipt.'
        : 'Payment verification failed or invalid transaction.');
    reg.status = input.decision === 'reupload_required' ? 'reupload_required' : 'rejected';
    reg.rejectionReason = reasonText;
    reg.slotNumber = null;
    reg.groupName = null;
    reg.updatedAt = now;
    if (latestProof) {
      latestProof.reviewStatus = input.decision === 'reupload_required' ? 'reupload_required' : 'rejected';
      latestProof.rejectionReason = reasonText;
      latestProof.verifiedAt = now;
      latestProof.verifiedBy = input.actorEmail;
    }
    store.auditLogs.push({
      id: crypto.randomUUID(),
      registrationId: reg.id,
      actorLabel: input.actorEmail,
      action: input.decision === 'reupload_required' ? 'REQUEST_REUPLOAD' : 'REJECT',
      notes: reasonText,
      createdAt: now,
    });
  }

  reg.lastEmailStatus = 'none';
  reg.lastEmailAt = null;
  writeLocalStore(store);
  return loadLocalBundle(store, reg);
}

export function chooseApprovalSlot(registration: StoredRegistration, takenSlots: Iterable<string | null>, capacity: number) {
  const { status, slotNumber, groupName } = registration;
  const existing = status === 'verified' && slotNumber && groupName ? { slotNumber, groupName } : null;
  if (existing && confirmedSeat(registration)) return existing;
  const available = assignFirstFreeTeamSlot(takenSlots, capacity);
  return existing && isWaitlistSlot({ ...available, status }) ? existing : available;
}

async function decideInSupabase(
  sb: SupabaseClient,
  input: {
    registrationId: string;
    decision: 'approve' | 'reject' | 'reupload_required';
    reason?: string;
    actorEmail: string;
    actorId?: string | null;
  }
): Promise<RegistrationBundle> {
  const id = input.registrationId;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ClientInputError('Registration not found.');
  const now = new Date().toISOString();
  const approve = input.decision === 'approve';

  const [regRes, proofRes, slotRes] = await Promise.all([
    sb.from('registrations').select('*, events(*), team_members(*)').eq('id', id).maybeSingle(),
    sb.from('payment_proofs').select('*').eq('registration_id', id).order('created_at', { ascending: false }),
    approve
      ? sb.from('registrations').select('event_id, slot_number').eq('status', 'verified').neq('id', id)
      : Promise.resolve({ data: [] as Array<Record<string, unknown>>, error: null }),
  ]);
  const loadError = regRes.error || proofRes.error || slotRes.error;
  if (loadError) {
    console.error('Decision load failed:', loadError.message);
    throw new ClientInputError('Unable to load the registration. Please try again.');
  }
  if (!regRes.data) throw new ClientInputError('Registration not found.');

  const { events: eventRaw, team_members: rosterRows, ...regRow } = regRes.data as Record<string, unknown>;
  const reg = mapSupabaseRegistration(regRow);
  const eventRow = (Array.isArray(eventRaw) ? eventRaw[0] : eventRaw) as Record<string, unknown> | undefined;
  const event = eventRow ? mapSupabaseEvent(eventRow) : DEFAULT_EVENTS[0];
  const proofs = (proofRes.data || []).map((row) => mapSupabaseProof(row as Record<string, unknown>));
  const members = sortByRole((Array.isArray(rosterRows) ? rosterRows : []).map(mapSupabaseMember));
  const latest = proofs[0];

  if (reg.status === 'rejected' && input.decision !== 'reject') {
    const full = await getRegistrationBundleById(id);
    if (full) await reactivateRejectedTeam(full);
  }

  const reasonText =
    input.reason?.trim().slice(0, 500) ||
    (input.decision === 'reupload_required'
      ? 'Screenshot unclear or UTR could not be matched. Please re-upload a clear receipt.'
      : 'Payment verification failed or invalid transaction.');
  const nextStatus = approve ? 'verified' : input.decision === 'reupload_required' ? 'reupload_required' : 'rejected';

  let slot: { slotNumber: string; groupName: string } | null = null;
  if (approve) {
    const takenSlots = (slotRes.data || [])
      .filter((row) => String(row.event_id) === reg.eventId)
      .map((row) => (row.slot_number ? String(row.slot_number) : null));
    slot = chooseApprovalSlot(reg, takenSlots, event.maxTeams);
  }

  const statusPatch = approve
    ? { status: 'verified', slot_number: slot!.slotNumber, group_name: slot!.groupName, rejection_reason: null, updated_at: now }
    : { status: nextStatus, rejection_reason: reasonText, slot_number: null, group_name: null, updated_at: now };
  const regPatch = { ...statusPatch, last_email_status: 'none', last_email_at: null };
  const proofPatch = {
    review_status: approve ? 'approved' : nextStatus,
    rejection_reason: approve ? null : reasonText,
    verified_by: input.actorId || null,
    verified_at: now,
  };

  const [regUpd, proofUpd, auditIns] = await Promise.all([
    sb.from('registrations').update(regPatch).eq('id', id).select().single(),
    latest
      ? sb.from('payment_proofs').update(proofPatch).eq('id', latest.id).select().single()
      : Promise.resolve({ data: null, error: null }),
    sb
      .from('payment_audit_logs')
      .insert({
        registration_id: id,
        actor_id: input.actorId || null,
        actor_label: input.actorEmail,
        action: approve ? 'APPROVE' : input.decision === 'reupload_required' ? 'REQUEST_REUPLOAD' : 'REJECT',
        notes: approve
          ? `${latest ? `Verified UTR ${latest.utrNumber}.` : 'Approved team (free registration).'} Assigned ${slot!.groupName} · ${slot!.slotNumber}.`
          : reasonText,
      })
      .select()
      .single(),
  ]);

  const writeError = regUpd.error || proofUpd.error;
  if (writeError || !regUpd.data) {
    const undo: PromiseLike<unknown>[] = [];
    if (!regUpd.error && regUpd.data) {
      undo.push(
        sb
          .from('registrations')
          .update({
            status: reg.status,
            slot_number: reg.slotNumber,
            group_name: reg.groupName,
            rejection_reason: reg.rejectionReason,
            updated_at: reg.updatedAt,
            last_email_status: reg.lastEmailStatus,
            last_email_at: reg.lastEmailAt,
          })
          .eq('id', id)
      );
    }
    if (!proofUpd.error && proofUpd.data && latest) {
      undo.push(
        sb
          .from('payment_proofs')
          .update({ review_status: latest.reviewStatus, rejection_reason: latest.rejectionReason })
          .eq('id', latest.id)
      );
    }
    if (auditIns.data) undo.push(sb.from('payment_audit_logs').delete().eq('id', String((auditIns.data as Record<string, unknown>).id)));
    await Promise.all(undo);
    if (isUniqueViolation(writeError)) {
      throw new ClientInputError(
        /utr|sha256/i.test(writeError?.message || '')
          ? 'This UTR or screenshot is already used by another active team.'
          : `Team name "${reg.teamName}" is already used by another active team.`
      );
    }
    console.error('Decision write failed:', writeError?.message);
    throw new ClientInputError('Unable to save the decision. Please try again.');
  }

  if (nextStatus === 'rejected') await releaseRejectedTeamIds(sb, id);

  return {
    registration: mapSupabaseRegistration(regUpd.data as Record<string, unknown>),
    event,
    members,
    proofs: proofUpd.data ? [mapSupabaseProof(proofUpd.data as Record<string, unknown>), ...proofs.slice(1)] : proofs,
    auditLogs: auditIns.data ? [mapSupabaseAudit(auditIns.data as Record<string, unknown>)] : [],
  };
}

type EventConfigPatch = Partial<{
  title: string;
  subtitle: string;
  maxTeams: number;
  baseFee: number;
  lunchFee: number;
  upiVpa: string;
  upiPayeeName: string;
  eventDateLabel: string;
  registrationDeadline: string;
  venueLabel: string;
  isOpen: boolean;
  qrImageUrl: string;
}>;

const EVENT_TEXT_FIELDS = [
  'title',
  'subtitle',
  'upiVpa',
  'upiPayeeName',
  'eventDateLabel',
  'registrationDeadline',
  'venueLabel',
  'qrImageUrl',
] as const;

function sanitizeEventPatch(raw: unknown): EventConfigPatch {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const patch: EventConfigPatch = {};
  for (const key of EVENT_TEXT_FIELDS) {
    const value = input[key];
    if (value === undefined) continue;
    if (typeof value !== 'string' || value.length > 500) throw new ClientInputError('Invalid event settings.');
    patch[key] = value;
  }
  if (patch.title !== undefined && !patch.title.trim()) throw new ClientInputError('Track title is required.');
  if (patch.upiVpa !== undefined) {
    patch.upiVpa = patch.upiVpa.trim();
    if (patch.upiVpa && !isValidUpiVpa(patch.upiVpa)) {
      throw new ClientInputError('Enter a valid UPI ID, for example collegename@sbi.');
    }
  }
  if (patch.qrImageUrl !== undefined) {
    patch.qrImageUrl = patch.qrImageUrl.trim();
    if (patch.qrImageUrl && !/^(https:\/\/|\/api\/public\/qr\/)/.test(patch.qrImageUrl)) {
      throw new ClientInputError('QR image must be uploaded through the QR upload button.');
    }
  }
  if (input.isOpen !== undefined) {
    if (typeof input.isOpen !== 'boolean') throw new ClientInputError('Invalid event settings.');
    patch.isOpen = input.isOpen;
  }
  for (const key of ['maxTeams', 'baseFee', 'lunchFee'] as const) {
    if (input[key] === undefined) continue;
    const value = Number(input[key]);
    const isCapacity = key === 'maxTeams';
    if (!Number.isFinite(value) || value < (isCapacity ? 2 : 0) || (isCapacity && !Number.isInteger(value))) {
      throw new ClientInputError('Enter valid fees and a whole-number team capacity of at least 2.');
    }
    patch[key] = value;
  }
  return patch;
}

export async function updateEventConfig(eventId: string, rawPatch: EventConfigPatch): Promise<CampusEvent> {
  const patch = sanitizeEventPatch(rawPatch);
  if (isPostgresConfigured()) return pgStore.updateEvent(eventId, patch);
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    const evt = store.events.find((e) => e.id === eventId);
    if (!evt) throw new ClientInputError('Event not found.');
    Object.assign(evt, patch);
    writeLocalStore(store);
    return evt;
  }

  const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.title !== undefined) dbPatch.title = patch.title;
  if (patch.subtitle !== undefined) dbPatch.subtitle = patch.subtitle;
  if (patch.maxTeams !== undefined) dbPatch.max_teams = patch.maxTeams;
  if (patch.baseFee !== undefined) dbPatch.base_fee = patch.baseFee;
  if (patch.lunchFee !== undefined) dbPatch.lunch_fee = patch.lunchFee;
  if (patch.upiVpa !== undefined) dbPatch.upi_vpa = patch.upiVpa || null;
  if (patch.upiPayeeName !== undefined) dbPatch.upi_payee_name = patch.upiPayeeName;
  if (patch.eventDateLabel !== undefined) dbPatch.event_date_label = patch.eventDateLabel;
  if (patch.registrationDeadline !== undefined) dbPatch.registration_deadline = patch.registrationDeadline;
  if (patch.venueLabel !== undefined) dbPatch.venue_label = patch.venueLabel;
  if (patch.isOpen !== undefined) dbPatch.is_open = patch.isOpen;
  if (patch.qrImageUrl !== undefined) dbPatch.qr_image_url = patch.qrImageUrl;

  const { data, error } = await sb.from('events').update(dbPatch).eq('id', eventId).select().single();
  if (error || !data) {
    console.error('Supabase event update failed:', error?.message || 'no row returned');
    throw new ClientInputError('Failed to update event.');
  }
  return mapSupabaseEvent(data as Record<string, unknown>);
}

export async function createExtensibleEvent(input: {
  title: string;
  subtitle: string;
  trackTitle: string;
  maxTeams: number;
  baseFee: number;
  lunchFee: number;
  prizePoolTotal: number;
  eventDateLabel: string;
  venueLabel: string;
  upiVpa?: string;
}): Promise<CampusEvent> {
  if (
    typeof input.title !== 'string' ||
    !input.title.trim() ||
    typeof input.trackTitle !== 'string' ||
    !input.trackTitle.trim()
  ) {
    throw new ClientInputError('Track title and category label are required.');
  }
  for (const [field, fallback] of [
    ['maxTeams', 30],
    ['baseFee', 299],
    ['lunchFee', 100],
    ['prizePoolTotal', 15000],
  ] as const) {
    const value = Number(input[field] ?? fallback);
    if (!Number.isFinite(value) || value < (field === 'maxTeams' ? 2 : 0) || (field === 'maxTeams' && !Number.isInteger(value))) {
      throw new ClientInputError('Enter valid fees, prize amount and a whole-number team capacity of at least 2.');
    }
  }
  const slug =
    input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') +
    '-' +
    Math.floor(100 + Math.random() * 900);

  const prefix = input.trackTitle.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4) || 'TH';
  const baseEvent: CampusEvent = {
    id: crypto.randomUUID(),
    slug,
    title: input.title.trim(),
    subtitle: String(input.subtitle ?? '').trim() || 'Srusti TechHack 3.0 Track',
    trackTitle: input.trackTitle.trim(),
    eventType: 'hackathon_team',
    maxTeams: Math.max(2, Number(input.maxTeams || 30)),
    baseFee: Math.max(0, Number(input.baseFee ?? 299)),
    lunchFee: Math.max(0, Number(input.lunchFee ?? 100)),
    prizePoolTotal: Math.max(0, Number(input.prizePoolTotal ?? 15000)),
    prizeBreakdown: [
      { position: '1st Position', cashPrize: Math.round(Number(input.prizePoolTotal ?? 15000) * 0.6), award: 'Winner Trophy & Certificate' },
      { position: '2nd Position', cashPrize: Math.round(Number(input.prizePoolTotal ?? 15000) * 0.4), award: 'Runner-Up Trophy & Certificate' },
    ],
    qrImageUrl: '',
    upiVpa: input.upiVpa?.trim() || '',
    upiPayeeName: 'Srusti Academy of Management and Technology',
    eventDateLabel: String(input.eventDateLabel ?? '').trim() || EVENT_DATE_LABEL,
    registrationDeadline: 'Open until slots fill',
    venueLabel: String(input.venueLabel ?? '').trim() || DEFAULT_VENUE,
    isOpen: true,
    rulesJson: {
      codePrefix: `${prefix}26`,
      teamSizeLabel: '3 to 5 Members (Member 1 = Team Leader)',
      eligibilitySummary: '3 to 5 team members. Valid College/Institution ID mandatory at check-in.',
      innovationFocus: String(input.subtitle ?? '').trim() || 'Open innovation hackathon track.',
      problemBackground: String(input.subtitle ?? '').trim() || 'Details shared by the organizing committee.',
      challengeSummary: String(input.subtitle ?? '').trim() || 'Design and demo a working prototype.',
      functionalRequirements: ['Working prototype solving the stated challenge'],
      deliverables: [
        { title: 'Working prototype', detail: 'Demonstrates core functionality live.' },
        { title: 'Source code & README', detail: 'Runnable locally with setup instructions.' },
      ],
      successVision: 'Practical, transparent, and user-ready solution.',
      dataConsentNote: 'Use sample data for repositories and obtain consent for any real records.',
      stages: [
        {
          stageNumber: '01',
          name: 'Main Track Evaluation',
          formatAndTeams: 'Registered teams',
          advancement: 'Conducted under Srusti TechHack 3.0 guidelines.',
        },
      ],
      specialRules: [
        'All participants must carry a valid College/Institution ID card.',
        'All code and deliverables must adhere to hackathon originality guidelines.',
      ],
      evaluationCriteria: ['Working prototype', 'Clarity of design note and README', 'Live demo'],
    },
  };

  if (isPostgresConfigured()) return pgStore.insertEvent(baseEvent);
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    store.events.push(baseEvent);
    store.eventSequences[baseEvent.id] = 0;
    writeLocalStore(store);
    return baseEvent;
  }

  const { data, error } = await sb
    .from('events')
    .insert({
      slug: baseEvent.slug,
      title: baseEvent.title,
      subtitle: baseEvent.subtitle,
      track_title: baseEvent.trackTitle,
      event_type: baseEvent.eventType,
      max_teams: baseEvent.maxTeams,
      base_fee: baseEvent.baseFee,
      lunch_fee: baseEvent.lunchFee,
      prize_pool_total: baseEvent.prizePoolTotal,
      prize_breakdown: baseEvent.prizeBreakdown,
      qr_image_url: '',
      upi_vpa: baseEvent.upiVpa || null,
      upi_payee_name: baseEvent.upiPayeeName,
      event_date_label: baseEvent.eventDateLabel,
      registration_deadline: baseEvent.registrationDeadline,
      venue_label: baseEvent.venueLabel,
      rules_json: baseEvent.rulesJson,
      is_open: true,
    })
    .select()
    .single();
  if (error || !data) {
    console.error('Supabase event insert failed:', error?.message);
    throw new ClientInputError('Failed to create track.');
  }
  return mapSupabaseEvent(data as Record<string, unknown>);
}

export async function saveOfficialQrImage(eventId: string, fileBuffer: Buffer): Promise<string> {
  const mime = detectImageMimeFromMagicBytes(fileBuffer);
  if (!mime) throw new ClientInputError('QR image must be a valid PNG, JPEG, or WebP file.');
  if (fileBuffer.length > 3 * 1024 * 1024) throw new ClientInputError('QR image must be under 3 MB.');
  const ext = extFromMime(mime);

  if (isPostgresConfigured()) return pgStore.saveQr(eventId, fileBuffer, mime, ext);
  const sb = getSupabaseServiceClient();
  if (!sb) {
    ensureLocalDirs();
    const fileName = `qr-${eventId}-${Date.now()}.${ext}`;
    fs.writeFileSync(path.join(QR_DIR, fileName), fileBuffer);
    const url = `/api/public/qr/${fileName}`;
    await updateEventConfig(eventId, { qrImageUrl: url });
    return url;
  }

  const storagePath = `qr/${eventId}-${Date.now()}.${ext}`;
  const { error } = await sb.storage.from('event-assets').upload(storagePath, fileBuffer, { contentType: mime, upsert: true });
  if (error) {
    console.error('QR upload to Supabase Storage bucket "event-assets" failed:', error.message);
    throw new ClientInputError('Could not save the QR image to storage. Check the Supabase "event-assets" bucket.');
  }
  const { data } = sb.storage.from('event-assets').getPublicUrl(storagePath);
  try {
    await updateEventConfig(eventId, { qrImageUrl: data.publicUrl });
  } catch (err) {
    console.error('QR image stored but the event row was not updated:', err instanceof Error ? err.message : err);
    await sb.storage.from('event-assets').remove([storagePath]);
    throw new ClientInputError('The QR image was uploaded but the event could not be updated. Please try again.');
  }
  return data.publicUrl;
}

function jwtSubject(token: string): string | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1] || '', 'base64url').toString('utf-8'));
    return typeof payload.sub === 'string' && /^[0-9a-f-]{36}$/i.test(payload.sub) ? payload.sub : null;
  } catch {
    return null;
  }
}

const ADMIN_SESSION_TTL_MS = 60_000;
const adminSessionCache = new Map<string, { email: string; userId: string; expiresAt: number }>();

export function getLocalAdminPasscode(): string | undefined {
  // The passcode is only trusted on serverless hosts when a real database backs the deployment.
  const passcode = process.env.VERCEL && !isPostgresConfigured() ? undefined : process.env.ADMIN_DEMO_PASSCODE;
  return passcode || undefined;
}

export async function verifyAdminToken(authHeader: string | undefined): Promise<{
  ok: boolean;
  email: string;
  userId: string | null;
}> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return { ok: false, email: '', userId: null };
  const token = authHeader.slice(7).trim();
  const sb = getSupabaseServiceClient();

  if (!sb) {
    const secret = getLocalAdminPasscode();
    if (!secret) return { ok: false, email: '', userId: null };
    const [payloadB64, sig] = token.split('.');
    if (!payloadB64 || !sig) return { ok: false, email: '', userId: null };
    const expectedSig = crypto.createHmac('sha256', secret).update(payloadB64).digest('hex');
    if (
      Buffer.byteLength(sig) !== Buffer.byteLength(expectedSig) ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
    ) {
      return { ok: false, email: '', userId: null };
    }
    try {
      const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
      if (!Number.isFinite(payload.exp) || Date.now() > payload.exp) return { ok: false, email: '', userId: null };
      return { ok: true, email: String(payload.email || 'admin@samt.local'), userId: null };
    } catch {
      return { ok: false, email: '', userId: null };
    }
  }

  const cacheKey = crypto.createHash('sha256').update(token).digest('hex');
  const cached = adminSessionCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return { ok: true, email: cached.email, userId: cached.userId };
  adminSessionCache.delete(cacheKey);

  const claimedSubject = jwtSubject(token);
  const [userRes, allowRes] = await Promise.all([
    sb.auth.getUser(token),
    claimedSubject
      ? sb.from('admin_users').select('email, role').eq('user_id', claimedSubject).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  const data = userRes.data;
  if (userRes.error || !data.user) return { ok: false, email: '', userId: null };

  let allowRow = allowRes.data;
  if (data.user.id !== claimedSubject) {
    const lookup = await sb.from('admin_users').select('email, role').eq('user_id', data.user.id).maybeSingle();
    allowRow = lookup.data;
  }

  if (!allowRow) return { ok: false, email: '', userId: null };
  if (adminSessionCache.size > 200) {
    const now = Date.now();
    for (const [key, entry] of adminSessionCache) if (entry.expiresAt <= now) adminSessionCache.delete(key);
  }
  adminSessionCache.set(cacheKey, {
    email: String(allowRow.email),
    userId: data.user.id,
    expiresAt: Date.now() + ADMIN_SESSION_TTL_MS,
  });
  return { ok: true, email: String(allowRow.email), userId: data.user.id };
}

export async function deleteRegistrations(ids: unknown): Promise<{ deleted: number }> {
  if (!Array.isArray(ids)) throw new ClientInputError('Choose at least one record to delete.');
  const unique = [...new Set(ids.filter((id): id is string => typeof id === 'string' && id.length > 0))];
  if (unique.length === 0) throw new ClientInputError('Choose at least one record to delete.');
  if (unique.length > 200) throw new ClientInputError('Delete at most 200 records at a time.');

  if (isPostgresConfigured()) return { deleted: await pgStore.deleteRegs(unique) };
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    const targets = new Set(unique);
    const found = store.registrations.filter((r) => targets.has(r.id));
    for (const proof of store.proofs.filter((p) => targets.has(p.registrationId))) {
      try {
        fs.unlinkSync(path.join(UPLOAD_DIR, path.basename(proof.screenshotPath)));
      } catch {
        // Ignore missing upload file.
      }
    }
    store.registrations = store.registrations.filter((r) => !targets.has(r.id));
    store.members = store.members.filter((m) => !targets.has(m.registrationId));
    if (store.attendance) {
      const remainingMembers = new Set(store.members.map((member) => member.id));
      store.attendance = store.attendance.filter((mark) => remainingMembers.has(mark.memberId));
    }
    store.proofs = store.proofs.filter((p) => !targets.has(p.registrationId));
    store.auditLogs = store.auditLogs.filter((a) => !targets.has(a.registrationId));
    writeLocalStore(store);
    return { deleted: found.length };
  }

  const valid = unique.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (valid.length === 0) throw new ClientInputError('Those records no longer exist.');
  const { data: proofRows } = await sb.from('payment_proofs').select('screenshot_path').in('registration_id', valid);
  const { data: deletedRows, error } = await sb.from('registrations').delete().in('id', valid).select('id');
  if (error) {
    console.error('Registration delete failed:', error.message);
    throw new ClientInputError('Unable to delete the records. Please try again.');
  }
  const paths = (proofRows || []).map((row) => String(row.screenshot_path)).filter(Boolean);
  if (paths.length > 0) {
    const { error: removeErr } = await sb.storage.from('payment-proofs').remove(paths);
    if (removeErr) console.error('Payment proof cleanup failed:', removeErr.message);
  }
  return { deleted: (deletedRows || []).length };
}

export async function getVolunteerCredentials(loginId: string): Promise<VolunteerCredentials | null> {
  if (isPostgresConfigured()) return pgStore.volunteerCredentials(loginId);
  const sb = getSupabaseServiceClient();
  if (!sb) return readLocalStore().volunteers?.find((v) => v.loginId === loginId) ?? null;
  const { data, error } = await sb
    .from('check_in_volunteers')
    .select('login_id,password_hash,session_version')
    .eq('login_id', loginId)
    .maybeSingle();
  if (error) throw error;
  return data ? { loginId: data.login_id, passwordHash: data.password_hash, sessionVersion: data.session_version } : null;
}

export async function listVolunteers(): Promise<VolunteerAccount[]> {
  if (isPostgresConfigured()) return pgStore.volunteers();
  const sb = getSupabaseServiceClient();
  if (!sb) {
    return (readLocalStore().volunteers ?? [])
      .map(({ loginId }) => ({ loginId }))
      .sort((a, b) => a.loginId.localeCompare(b.loginId));
  }
  const { data, error } = await sb.from('check_in_volunteers').select('login_id').order('login_id');
  if (error) throw error;
  return data.map((row) => ({ loginId: row.login_id }));
}

export async function createVolunteer(credentials: VolunteerCredentials): Promise<'saved' | 'duplicate'> {
  const { loginId, passwordHash } = credentials;
  if (isPostgresConfigured()) return pgStore.addVolunteer(loginId, passwordHash);
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    const volunteers = (store.volunteers ??= []);
    if (volunteers.some((v) => v.loginId === loginId)) return 'duplicate';
    volunteers.push(credentials);
    writeLocalStore(store);
    return 'saved';
  }
  const { error } = await sb.from('check_in_volunteers').insert({ login_id: loginId, password_hash: passwordHash });
  if (error?.code === '23505') return 'duplicate';
  if (error) throw error;
  return 'saved';
}

export async function updateVolunteer(
  currentId: string,
  { loginId, passwordHash }: { loginId: string; passwordHash?: string }
): Promise<'saved' | 'missing' | 'duplicate'> {
  if (isPostgresConfigured()) return pgStore.editVolunteer(currentId, loginId, passwordHash);
  const sessionVersion = loginId !== currentId ? crypto.randomUUID() : undefined;
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    const volunteers = store.volunteers ?? [];
    const volunteer = volunteers.find((item) => item.loginId === currentId);
    if (!volunteer) return 'missing';
    if (loginId !== currentId && volunteers.some((item) => item.loginId === loginId)) return 'duplicate';
    volunteer.loginId = loginId;
    if (passwordHash !== undefined) volunteer.passwordHash = passwordHash;
    if (sessionVersion) volunteer.sessionVersion = sessionVersion;
    writeLocalStore(store);
    return 'saved';
  }
  const patch: Record<string, string> = {};
  if (sessionVersion) {
    patch.login_id = loginId;
    patch.session_version = sessionVersion;
  }
  if (passwordHash !== undefined) patch.password_hash = passwordHash;
  const { data, error } = await sb
    .from('check_in_volunteers')
    .update(patch)
    .eq('login_id', currentId)
    .select('login_id')
    .maybeSingle();
  if (error?.code === '23505') return 'duplicate';
  if (error) throw error;
  return data ? 'saved' : 'missing';
}

export async function deleteVolunteer(loginId: string): Promise<boolean> {
  if (isPostgresConfigured()) return pgStore.removeVolunteer(loginId);
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    const before = store.volunteers?.length ?? 0;
    store.volunteers = (store.volunteers ?? []).filter((v) => v.loginId !== loginId);
    if (store.volunteers.length === before) return false;
    writeLocalStore(store);
    return true;
  }
  const { data, error } = await sb.from('check_in_volunteers').delete().eq('login_id', loginId).select('login_id');
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

function checkInTeam(
  registration: StoredRegistration,
  event: CampusEvent,
  members: StoredTeamMember[],
  marks: AttendanceMark[]
): CheckInTeam {
  const attendance = new Map(marks.map((mark) => [mark.memberId, mark]));
  return {
    teamCode: registration.teamCode,
    teamName: registration.teamName,
    eventTitle: event.title,
    eventDate: event.eventDateLabel,
    venue: event.venueLabel,
    seat: confirmedSeat(registration),
    members: sortByRole(members).map((member) => ({
      id: member.id,
      fullName: member.fullName,
      slotRole: member.slotRole,
      memberRole: member.memberRole,
      participantId: member.participantId,
      college: member.collegeOverride || registration.collegeName,
      academicLevel: member.academicLevel,
      wantsLunch: member.wantsLunch,
      dietType: member.dietType,
      attendance: attendance.get(member.id) ?? null,
    })),
  };
}

function mapAttendance(row: { member_id: string; checked_in_at: string; checked_in_by: string }): AttendanceMark {
  return { memberId: row.member_id, checkedInAt: row.checked_in_at, checkedInBy: row.checked_in_by };
}

function findLocalCheckInRegistration(store: LocalStoreData, teamCode: string): StoredRegistration | null {
  const matches = store.registrations.filter((row) => row.teamCode === teamCode);
  return matches.length === 1 && confirmedSeat(matches[0]) ? matches[0] : null;
}

export async function getCheckInTeam(teamCode: string): Promise<CheckInTeam | null> {
  if (isPostgresConfigured()) return pgStore.checkInTeam(teamCode);
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    const registration = findLocalCheckInRegistration(store, teamCode);
    if (!registration) return null;
    const members = store.members.filter((row) => row.registrationId === registration.id);
    return checkInTeam(
      registration,
      store.events.find((event) => event.id === registration.eventId) || DEFAULT_EVENTS[0],
      members,
      store.attendance ?? []
    );
  }
  const { data: row, error } = await sb
    .from('registrations')
    .select('id,team_code,team_name,college_name,event_id,status,slot_number,group_name')
    .eq('team_code', teamCode)
    .maybeSingle();
  if (error) throw error;
  if (!row) return null;
  const registration = mapSupabaseRegistration(row);
  if (!confirmedSeat(registration)) return null;
  const [eventResult, roster] = await Promise.all([
    sb.from('events').select('*').eq('id', registration.eventId).single(),
    sb
      .from('team_members')
      .select('*,check_in_attendance(member_id,checked_in_at,checked_in_by)')
      .eq('registration_id', registration.id),
  ]);
  if (eventResult.error || roster.error) throw eventResult.error || roster.error;
  const marks = roster.data.flatMap((member) => {
    const mark = member.check_in_attendance;
    return mark ? (Array.isArray(mark) ? mark : [mark]).map(mapAttendance) : [];
  });
  return checkInTeam(registration, mapSupabaseEvent(eventResult.data), roster.data.map(mapSupabaseMember), marks);
}

export async function markParticipantPresent(teamCode: string, memberId: string, actor: string): Promise<AttendanceMark | null> {
  if (isPostgresConfigured()) return pgStore.markPresent(teamCode, memberId, actor);
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    const registration = findLocalCheckInRegistration(store, teamCode);
    if (!registration || !store.members.some((m) => m.id === memberId && m.registrationId === registration.id)) {
      return null;
    }
    const marks = (store.attendance ??= []);
    const existing = marks.find((mark) => mark.memberId === memberId);
    if (existing) return existing;
    const mark = { memberId, checkedInAt: new Date().toISOString(), checkedInBy: actor };
    marks.push(mark);
    writeLocalStore(store);
    return mark;
  }
  const { data, error } = await sb.rpc('mark_check_in_present', {
    p_team_code: teamCode,
    p_member_id: memberId,
    p_actor: actor,
  });
  if (error) throw error;
  return data?.member_id ? mapAttendance(data) : null;
}

export async function markTeamPresent(teamCode: string, actor: string): Promise<AttendanceMark[] | null> {
  const team = await getCheckInTeam(teamCode);
  if (!team) return null;
  const sb = getSupabaseServiceClient();
  if (!sb && !isPostgresConfigured()) {
    const store = readLocalStore();
    const registration = findLocalCheckInRegistration(store, teamCode);
    if (!registration) return null;
    const marks = (store.attendance ??= []);
    const now = new Date().toISOString();
    let changed = false;
    const result: AttendanceMark[] = [];
    for (const member of team.members) {
      const existing = marks.find((mark) => mark.memberId === member.id);
      if (existing) {
        result.push(existing);
      } else {
        const mark = { memberId: member.id, checkedInAt: now, checkedInBy: actor };
        marks.push(mark);
        result.push(mark);
        changed = true;
      }
    }
    if (changed) writeLocalStore(store);
    return result;
  }
  const results = await Promise.all(
    team.members.map((member) =>
      member.attendance ? Promise.resolve(member.attendance) : markParticipantPresent(teamCode, member.id, actor)
    )
  );
  return results.filter((mark): mark is AttendanceMark => Boolean(mark));
}

export async function listAttendance(page: number): Promise<{ entries: AttendanceEntry[]; hasMore: boolean }> {
  const start = (page - 1) * CHECK_IN_PAGE_SIZE;
  if (isPostgresConfigured()) return pgStore.attendanceList(page);
  const sb = getSupabaseServiceClient();
  if (!sb) {
    const store = readLocalStore();
    const members = new Map(store.members.map((member) => [member.id, member]));
    const registrations = new Map(store.registrations.map((registration) => [registration.id, registration]));
    const marks = [...(store.attendance ?? [])].sort(
      (a, b) => b.checkedInAt.localeCompare(a.checkedInAt) || a.memberId.localeCompare(b.memberId)
    );
    const records = marks.slice(start, start + CHECK_IN_PAGE_SIZE);
    return {
      entries: records.flatMap((mark) => {
        const member = members.get(mark.memberId);
        const registration = member && registrations.get(member.registrationId);
        return member && registration
          ? [{ ...mark, fullName: member.fullName, teamName: registration.teamName, teamCode: registration.teamCode }]
          : [];
      }),
      hasMore: marks.length > start + CHECK_IN_PAGE_SIZE,
    };
  }
  const { data, error } = await sb
    .from('check_in_attendance')
    .select('member_id,checked_in_at,checked_in_by,team_members!inner(full_name,registrations!inner(team_name,team_code))')
    .order('checked_in_at', { ascending: false })
    .order('member_id')
    .range(start, start + CHECK_IN_PAGE_SIZE)
    .returns<
      Array<
        Parameters<typeof mapAttendance>[0] & {
          team_members: { full_name: string; registrations: { team_name: string; team_code: string } };
        }
      >
    >();
  if (error) throw error;
  return {
    entries: data.slice(0, CHECK_IN_PAGE_SIZE).map((row) => ({
      ...mapAttendance(row),
      fullName: row.team_members.full_name,
      teamName: row.team_members.registrations.team_name,
      teamCode: row.team_members.registrations.team_code,
    })),
    hasMore: data.length > CHECK_IN_PAGE_SIZE,
  };
}

export function issueLocalAdminToken(email: string): string {
  const secret = getLocalAdminPasscode();
  if (!secret) throw new ClientInputError('Administrator login is not configured.');
  const payload = Buffer.from(JSON.stringify({ email, exp: Date.now() + 12 * 60 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export { isValidEmail };
