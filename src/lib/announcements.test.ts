import assert from 'node:assert/strict';
import test from 'node:test';
import { announcementRecipients } from './announcements.js';

const team = (teamCode: string, status: string, eventId: string, emails: string[], joined = false) => ({
  registration: { teamCode, status, eventId, leaderEmail: emails[0], details: joined ? { whatsappJoinedAt: 'x' } : {} },
  members: emails.map((email) => ({ profile: { email } })),
});
const teams = [
  team('A', 'verified', 'g', ['a@x.test', 'Shared@x.test'], true),
  team('B', 'pending', 'h', ['b@x.test', 'shared@x.test', 'not-an-email']),
  team('C', 'rejected', 'g', ['c@x.test']),
];
const pick = (audience: 'active' | 'verified' | 'pending' | 'whatsapp_missing', track = 'all', recipients: 'leaders' | 'members' = 'leaders') =>
  announcementRecipients(teams, { audience, track, recipients }).map((r) => r.email);

test('announcements reach the chosen teams once and never a rejected team', () => {
  assert.deepEqual(pick('active'), ['a@x.test', 'b@x.test']);
  assert.deepEqual(pick('verified'), ['a@x.test']);
  assert.deepEqual(pick('pending'), ['b@x.test']);
  assert.deepEqual(pick('whatsapp_missing'), ['b@x.test']);
  assert.deepEqual(pick('active', 'g'), ['a@x.test']);
  assert.deepEqual(pick('active', 'all', 'members'), ['a@x.test', 'shared@x.test', 'b@x.test']);
});
