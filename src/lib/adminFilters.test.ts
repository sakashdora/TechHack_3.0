import test from 'node:test';
import assert from 'node:assert/strict';
import { filterAdminRegistrations } from './adminFilters';

const rows = [
  {
    registration: {
      teamCode: 'THGB-001',
      teamName: 'Alpha',
      projectTitle: 'Odia Craft Voice',
      collegeName: 'Srusti',
      leaderPhone: '00123',
      leaderEmail: 'lead@example.test',
      eventId: 'genbridge',
      status: 'verified',
      lunchCount: 4,
      createdAt: '2026-12-18T19:00:00Z',
    },
    proofs: [{ utrNumber: '000123456789' }],
  },
  {
    registration: {
      teamCode: 'THHP-001',
      teamName: 'Beta',
      projectTitle: 'Temple Monitor',
      collegeName: 'Other',
      leaderPhone: '00456',
      leaderEmail: 'other@example.test',
      eventId: 'heritagepulse',
      status: 'pending',
      lunchCount: 0,
      createdAt: '2026-12-17T19:00:00Z',
    },
    proofs: [],
  },
];

test('admin filters combine event, status, lunch, search and inclusive IST dates', () => {
  assert.deepEqual(
    filterAdminRegistrations(rows, {
      event: 'genbridge',
      status: 'verified',
      lunch: 'yes',
      search: 'LEAD@',
      from: '2026-12-19',
      to: '2026-12-19',
    }),
    [rows[0]]
  );
  assert.deepEqual(filterAdminRegistrations(rows, { search: '000123' }), [rows[0]]);
  assert.deepEqual(filterAdminRegistrations(rows, { search: 'odia craft' }), [rows[0]]);
  assert.deepEqual(filterAdminRegistrations(rows, { lunch: 'no' }), [rows[1]]);
  assert.equal(filterAdminRegistrations(rows, { from: '2026-12-20' }).length, 0);
  assert.equal(filterAdminRegistrations(rows, { sort: 'oldest' })[0], rows[1]);
});

test('admin filters split teams by WhatsApp confirmation', () => {
  const joined = { ...rows[0], registration: { ...rows[0].registration, details: { whatsappJoinedAt: '2026-12-19T00:00:00Z' } } };
  const codes = (whatsapp: string) => filterAdminRegistrations([joined, rows[1]], { whatsapp }).map((b) => b.registration.teamCode);
  assert.deepEqual(codes('joined'), ['THGB-001']);
  assert.deepEqual(codes('missing'), ['THHP-001']);
  assert.equal(codes('all').length, 2);
});
