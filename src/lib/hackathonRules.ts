import type { ParticipantProfile } from './participantProfile.js';
import type { RegistrationDetails } from './registrationDetails.js';
export type DietType = 'VEG' | 'NON_VEG' | 'NONE';

export type TeamRole = 'LEAD' | 'M2' | 'M3' | 'M4' | 'M5';

export const TEAM_ROLES: readonly TeamRole[] = ['LEAD', 'M2', 'M3', 'M4', 'M5'];
export const REQUIRED_TEAM_ROLES: readonly TeamRole[] = ['LEAD', 'M2', 'M3'];

export const OTHER_ACADEMIC_LEVEL = 'Others';
export const MAX_ACADEMIC_LEVEL_LENGTH = 80;
export const MAX_COLLEGE_NAME_LENGTH = 120;
export const MAX_PROJECT_TITLE_LENGTH = 120;

export type RegistrationStatus =
  | 'pending'
  | 'verified'
  | 'rejected'
  | 'reupload_required'
  | 'waitlisted';

export interface MemberInput {
  profile?: ParticipantProfile;
  slotRole: TeamRole;
  fullName: string;
  memberRole: string;
  participantId: string;
  academicLevel: string;
  otherAcademicLevel?: string;
  collegeOverride?: string;
  wantsLunch: boolean;
  dietType: DietType;
}

export interface FeeBreakdown {
  baseFee: number;
  lunchFeePerTeam: number;
  lunchCount: number;
  vegCount: number;
  nonVegCount: number;
  lunchTotal: number;
  totalFee: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

/**
 * A track is free when both its team fee and its lunch fee are zero. Free tracks collect no UPI payment,
 * no UTR and no screenshot: the team is saved as pending and an organiser approves it as before.
 * Organisers can switch a track back to paid at any time by setting a fee in the admin desk.
 */
export function isFreeRegistration(event: { baseFee: number; lunchFee: number } | null | undefined): boolean {
  if (!event) return false;
  return !(Number(event.baseFee) > 0) && !(Number(event.lunchFee) > 0);
}

/**
 * Computes exact registration fee:
 * Base Team Fee + one optional team lunch charge regardless of meal count.
 */
export function calculateRegistrationFee(
  members: Pick<MemberInput, 'wantsLunch' | 'dietType'>[],
  baseFee = 299,
  lunchFeePerTeam = 100
): FeeBreakdown {
  let lunchCount = 0;
  let vegCount = 0;
  let nonVegCount = 0;

  for (const member of members) {
    if (member.wantsLunch) {
      lunchCount += 1;
      if (member.dietType === 'NON_VEG') {
        nonVegCount += 1;
      } else {
        vegCount += 1;
      }
    }
  }

  const lunchTotal = lunchCount > 0 ? lunchFeePerTeam : 0;
  return {
    baseFee,
    lunchFeePerTeam,
    lunchCount,
    vegCount,
    nonVegCount,
    lunchTotal,
    totalFee: baseFee + lunchTotal,
  };
}

/**
 * Validates Indian 12-digit NPCI UTR / UPI Reference Number.
 */
export function normalizeUtr(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

export function isValidUtr(raw: string): boolean {
  const normalized = normalizeUtr(raw);
  return /^\d{12}$/.test(normalized) || /^[A-Z0-9]{12,22}$/.test(normalized);
}

export function isStrict12DigitUtr(raw: string): boolean {
  return /^\d{12}$/.test(normalizeUtr(raw));
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidIndianPhone(raw: string): boolean {
  return /^[6-9]\d{9}$/.test(normalizePhone(raw));
}

export function isValidEmail(raw: string): boolean {
  const value = raw.trim();
  const [local, domain, extra] = value.split('@');
  if (!local || !domain || extra !== undefined || value.length > 254 || local.length > 64) return false;
  const labels = domain.split('.');
  return local.split('.').every((part) => /^[a-z0-9!#$%&'*+/=?^_{}|~-]+$/i.test(part))
    && labels.length > 1
    && labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
}

/**
 * Generates an NPCI standard UPI deep-link URI when a VPA is configured.
 */
export function buildUpiIntentUri(params: {
  vpa: string;
  payeeName: string;
  amount: number;
  teamCode: string;
  eventTitle: string;
}): string {
  const clean = (value: string, max: number) =>
    value.replace(/[^A-Za-z0-9 .\-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const fields: Array<[string, string]> = [
    ['pa', params.vpa.trim()],
    ['pn', clean(params.payeeName, 50) || 'Payee'],
    ['am', params.amount.toFixed(2)],
    ['cu', 'INR'],
    ['tn', clean(`${params.teamCode} ${params.eventTitle}`, 50)],
  ];
  return `upi://pay?${fields
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}=${encodeURIComponent(value).replace(/%40/g, '@')}`)
    .join('&')}`;
}

/** A basic UPI ID check (name@handle) so a mistyped VPA is caught when it is saved. */
export function isValidUpiVpa(raw: string): boolean {
  return /^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9.-]{1,64}$/.test(raw.trim());
}

/**
 * Assigns deterministic batch & slot number (A1..A15, B1..B15, then Waitlist WL-n).
 */
export function assignTeamSlot(verifiedIndexZeroBased: number, maxTeams = 30): {
  groupName: string;
  slotNumber: string;
} {
  if (verifiedIndexZeroBased < 0 || verifiedIndexZeroBased >= maxTeams) {
    return {
      groupName: 'Waitlist',
      slotNumber: `WL-${verifiedIndexZeroBased - maxTeams + 1}`,
    };
  }
  const half = Math.ceil(maxTeams / 2);
  if (verifiedIndexZeroBased < half) {
    return {
      groupName: 'Batch A',
      slotNumber: `A${verifiedIndexZeroBased + 1}`,
    };
  }
  return {
    groupName: 'Batch B',
    slotNumber: `B${verifiedIndexZeroBased - half + 1}`,
  };
}

/**
 * Assigns the first batch slot not already held by another verified team.
 */
export function assignFirstFreeTeamSlot(
  takenSlotNumbers: Iterable<string | null | undefined>,
  maxTeams = 30
): { groupName: string; slotNumber: string } {
  const taken = new Set<string>();
  for (const slot of takenSlotNumbers) if (slot) taken.add(slot.toUpperCase());
  for (let index = 0; ; index += 1) {
    const slot = assignTeamSlot(index, maxTeams);
    if (!taken.has(slot.slotNumber.toUpperCase())) return slot;
  }
}

/**
 * Generates a unique readable team registration code (e.g., THGB-001 or THHP-004).
 */
export function formatTeamCode(prefix: string, sequenceNumber: number): string {
  const cleanPrefix = prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6) || 'TH26';
  return `${cleanPrefix}-${String(sequenceNumber).padStart(3, '0')}`;
}

/**
 * Validates full hackathon team registration inputs before fee & proof submission.
 */
export function validateTeamSubmission(input: {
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
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (
    !Array.isArray(input.members) ||
    input.members.some(
      (member) =>
        !member ||
        !TEAM_ROLES.includes(member.slotRole) ||
        ['fullName', 'memberRole', 'participantId', 'academicLevel'].some(
          (key) => typeof member[key as keyof MemberInput] !== 'string'
        ) ||
        (member.collegeOverride !== undefined && typeof member.collegeOverride !== 'string') ||
        (member.otherAcademicLevel !== undefined && typeof member.otherAcademicLevel !== 'string') ||
        typeof member.wantsLunch !== 'boolean'
    )
  ) {
    return { valid: false, errors: { members: 'Provide a valid team roster.' } };
  }

  if (!input.teamName.trim() || input.teamName.trim().length < 2) {
    errors.teamName = 'Team Name must be at least 2 characters.';
  } else if (input.teamName.trim().length > 50) {
    errors.teamName = 'Team Name must be 50 characters or fewer.';
  }
  if (input.projectTitle && input.projectTitle.trim().length > MAX_PROJECT_TITLE_LENGTH) {
    errors.projectTitle = `Project title must be ${MAX_PROJECT_TITLE_LENGTH} characters or fewer.`;
  }
  if (!input.collegeName.trim() || input.collegeName.trim().length < 3) {
    errors.collegeName = 'College / Institution name is required.';
  } else if (input.collegeName.trim().length > MAX_COLLEGE_NAME_LENGTH) {
    errors.collegeName = `College / Institution name must be ${MAX_COLLEGE_NAME_LENGTH} characters or fewer.`;
  }
  if (!isValidIndianPhone(input.leaderPhone)) {
    errors.leaderPhone = 'Enter a valid 10-digit Indian mobile / WhatsApp number.';
  }
  if (!isValidEmail(input.leaderEmail)) {
    errors.leaderEmail = 'Enter a valid Team Leader email address.';
  }

  if (input.members.length < 3 || input.members.length > 5) {
    errors.members = 'A team must have 3 to 5 members (Team Leader + at least 2 members).';
  }
  if (new Set(input.members.map((m) => m.slotRole)).size !== input.members.length) {
    errors.members = 'Duplicate team member slots are not allowed.';
  }
  for (const role of REQUIRED_TEAM_ROLES) {
    if (!input.members.find((m) => m.slotRole === role)) {
      errors[`member_${role}`] = `Member ${role} details are required.`;
    }
  }

  const seenParticipantIds = new Set<string>();
  input.members.forEach((member) => {
    const prefix = `member_${member.slotRole}`;
    if (!member.fullName.trim()) {
      errors[`${prefix}_fullName`] = 'Full real name is required.';
    } else if (member.fullName.trim().length > 60) {
      errors[`${prefix}_fullName`] = 'Name must be 60 characters or fewer.';
    }
    if (!member.memberRole.trim()) {
      errors[`${prefix}_memberRole`] = 'Role / Skill is required (e.g., Full-Stack, AI/ML, UI/UX).';
    } else if (member.memberRole.trim().length > 40) {
      errors[`${prefix}_memberRole`] = 'Role / Skill must be 40 characters or fewer.';
    }
    const cleanId = member.participantId.trim().toLowerCase();
    if (!cleanId) {
      errors[`${prefix}_participantId`] = 'College Roll / Student ID is required.';
    } else if (!/^[a-z0-9_./-]{2,30}$/i.test(cleanId)) {
      errors[`${prefix}_participantId`] = 'Student ID may use 2–30 letters, numbers, ., _, /, or -.';
    } else if (seenParticipantIds.has(cleanId)) {
      errors[`${prefix}_participantId`] = 'Duplicate Student / Participant ID within the same team.';
    } else {
      seenParticipantIds.add(cleanId);
    }
    if (member.wantsLunch && member.dietType !== 'VEG' && member.dietType !== 'NON_VEG') {
      errors[`${prefix}_dietType`] = 'Select VEG or NON-VEG for lunch add-on.';
    }
    // Left empty, a member studies at the team's college.
    const college = member.collegeOverride?.trim() ?? '';
    if (college && college.length < 3) {
      errors[`${prefix}_collegeOverride`] = 'Enter this member’s college or institution name.';
    } else if (college.length > MAX_COLLEGE_NAME_LENGTH) {
      errors[`${prefix}_collegeOverride`] = `College or institution name must be ${MAX_COLLEGE_NAME_LENGTH} characters or fewer.`;
    }
    const level = member.academicLevel.trim();
    if (!level) {
      errors[`${prefix}_academicLevel`] = 'Select an academic program / level.';
    } else if (level === OTHER_ACADEMIC_LEVEL) {
      const course = member.otherAcademicLevel?.trim() ?? '';
      if (!course) {
        errors[`${prefix}_otherAcademicLevel`] = 'Enter this member’s academic program or year.';
      } else if (course.length > MAX_ACADEMIC_LEVEL_LENGTH) {
        errors[`${prefix}_otherAcademicLevel`] = `Academic program must be ${MAX_ACADEMIC_LEVEL_LENGTH} characters or fewer.`;
      }
    } else if (level.length > MAX_ACADEMIC_LEVEL_LENGTH) {
      errors[`${prefix}_academicLevel`] = `Academic level must be ${MAX_ACADEMIC_LEVEL_LENGTH} characters or fewer.`;
    }
  });

  if (!input.eligibilityConfirmed) {
    errors.eligibilityConfirmed = 'Confirm student eligibility and valid College ID at check-in.';
  }
  if (!input.rulesConfirmed) {
    errors.rulesConfirmed = 'The team leader must acknowledge the hackathon rules and code of conduct.';
  }
  if (!input.consentConfirmed) {
    errors.consentConfirmed = 'Acknowledge sample-data and consent requirements.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Escapes HTML special characters to prevent injection in transactional emails.
 */
export function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Escapes CSV cell values cleanly and neutralizes spreadsheet formula prefixes.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const str = /^[=+@\-\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
