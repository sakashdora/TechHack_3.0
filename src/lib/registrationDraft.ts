import { DETAIL_FIELDS, type RegistrationDetails } from './registrationDetails';
import { TEAM_ROLES, type MemberInput } from './hackathonRules';

/**
 * Unfinished registrations are kept locally in this browser so a refresh or dropped connection
 * does not wipe what the participant typed. Deleted automatically on submission.
 */
export interface RegistrationDraft {
  version: 2 | 3;
  savedAt: number;
  eventSlug: string;
  step: 1 | 2 | 3 | 4 | 5;
  teamName: string;
  projectTitle: string;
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
}

const DRAFT_KEY = 'samt_techhack_draft_v2';
const LAST_TEAM_KEY = 'samt_techhack_last_team_code';
const DRAFT_TTL_MS = 3 * 24 * 60 * 60 * 1000;

function isDraft(value: unknown): value is RegistrationDraft {
  const d = value as Partial<RegistrationDraft> | null;
  return Boolean(
    d &&
      (d.version === 2 || d.version === 3) &&
      typeof d.savedAt === 'number' &&
      typeof d.eventSlug === 'string' &&
      (d.version === 2 ? [1, 2, 3] : [1, 2, 3, 4, 5]).includes(Number(d.step)) &&
      typeof d.teamName === 'string' &&
      (d.details === undefined || (d.details && typeof d.details === 'object' && DETAIL_FIELDS.every(field => typeof d.details?.[field.key] === 'string'))) &&
      typeof d.collegeName === 'string' &&
      typeof d.leaderPhone === 'string' &&
      typeof d.leaderEmail === 'string' &&
      Array.isArray(d.members) &&
      d.members.every(
        (m) =>
          m &&
          TEAM_ROLES.includes(m.slotRole) &&
          typeof m.fullName === 'string' &&
          typeof m.memberRole === 'string' &&
          typeof m.participantId === 'string' &&
          typeof m.wantsLunch === 'boolean'
      )
  );
}

export function loadDraft(): RegistrationDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isDraft(parsed) || Date.now() - parsed.savedAt > DRAFT_TTL_MS) {
      localStorage.removeItem(DRAFT_KEY);
      return null;
    }
    if (parsed.version === 2) return { ...parsed, version: 3, step: 2 };
    return parsed;
  } catch {
    return null;
  }
}

export function saveDraft(draft: Omit<RegistrationDraft, 'version' | 'savedAt'>): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, version: 3, savedAt: Date.now() }));
  } catch {
    // Private mode or full storage: form still works without persistence.
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}

export function rememberTeamCode(teamCode: string): void {
  try {
    localStorage.setItem(LAST_TEAM_KEY, teamCode);
  } catch {
    // Optional convenience only.
  }
}

export function lastTeamCode(): string {
  try {
    return localStorage.getItem(LAST_TEAM_KEY) || '';
  } catch {
    return '';
  }
}
