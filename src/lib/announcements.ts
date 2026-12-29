import type { StatementMode } from './statementRelease.js';
import { isValidEmail } from './hackathonRules.js';

export const AUDIENCES = [
  { key: 'active', label: 'All teams (not rejected)' },
  { key: 'verified', label: 'Approved teams' },
  { key: 'pending', label: 'Teams waiting for review' },
  { key: 'whatsapp_missing', label: 'Teams that have not joined WhatsApp' },
] as const;
export type AudienceKey = (typeof AUDIENCES)[number]['key'];

export interface AnnouncementInput {
  title: string;
  message: string;
  audience: AudienceKey;
  /** A track id, or "all". */
  track: string;
  recipients: 'leaders' | 'members';
  sendEmail: boolean;
  showOnSite: boolean;
}

export interface DeliveryCounts { pending: number; sending: number; sent: number; failed: number }
export interface DeliveryRow { email: string; teamCode: string; status: keyof DeliveryCounts; error: string }

export interface Announcement extends AnnouncementInput {
  id: string;
  createdBy: string;
  createdAt: string;
  counts: DeliveryCounts;
}

export interface PublicAnnouncement { id: string; title: string; message: string; createdAt: string }

export interface SystemCheck {
  id: string;
  label: string;
  status: 'ok' | 'warn' | 'fail';
  detail: string;
}
export interface SystemReport {
  checkedAt: string;
  storage: string;
  statementMode: StatementMode;
  statementsReleased: boolean;
  checks: SystemCheck[];
}

export const MAX_ANNOUNCEMENT_TITLE = 120;
export const MAX_ANNOUNCEMENT_MESSAGE = 3000;

interface Audienceable {
  registration: {
    teamCode: string; eventId: string; status: string; leaderEmail: string;
    details?: { whatsappJoinedAt?: string };
  };
  members: Array<{ profile?: { email?: string } }>;
}

/** One entry per address, so nobody receives the same announcement twice. */
export function announcementRecipients(
  bundles: Audienceable[],
  input: Pick<AnnouncementInput, 'audience' | 'track' | 'recipients'>
): Array<{ email: string; teamCode: string }> {
  const found = new Map<string, string>();
  for (const { registration: r, members } of bundles) {
    if (r.status === 'rejected') continue;
    if (input.track !== 'all' && r.eventId !== input.track) continue;
    if (input.audience === 'verified' && r.status !== 'verified') continue;
    if (input.audience === 'pending' && r.status === 'verified') continue;
    if (input.audience === 'whatsapp_missing' && r.details?.whatsappJoinedAt) continue;
    const emails = [r.leaderEmail, ...(input.recipients === 'members' ? members.map((m) => m.profile?.email || '') : [])];
    for (const raw of emails) {
      const email = raw.trim().toLowerCase();
      if (isValidEmail(email) && !found.has(email)) found.set(email, r.teamCode);
    }
  }
  return [...found].map(([email, teamCode]) => ({ email, teamCode }));
}
