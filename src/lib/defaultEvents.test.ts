import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_EVENTS, EVENT_DATE_LABEL, EVENT_PRIZE_POOL, registrationDeadlinePassed, registrationDeadlineTime, withCurrentDetails, type CampusEvent } from './defaultEvents.js';

const current = DEFAULT_EVENTS[0];
const seeded: CampusEvent = {
  ...current,
  venueLabel: 'MCA Department, SAMT Campus, Bhubaneswar',
  eventDateLabel: EVENT_DATE_LABEL,
  registrationDeadline: 'Open until 30 team slots fill',
  prizePoolTotal: 15000,
  prizeBreakdown: [{ position: '1st Position (Winner)', cashPrize: 8000, award: 'Winner Trophy & Certificates' }],
  rulesJson: {
    ...current.rulesJson,
    eligibilitySummary: '3 to 5 team members (Team Leader + 2 members required, up to 2 additional members).',
    evaluationCriteria: ['Quality of README, 1–2 page design note, and 5–7 minute live demonstration'],
  },
};

test('tracks stored before the brochure are read with the current details', () => {
  assert.deepEqual(withCurrentDetails(seeded), current);
});

test('organiser edits and other events are left alone', () => {
  const edited = { ...seeded, venueLabel: 'New Hall', eventDateLabel: '6 February 2027', prizePoolTotal: 50000 };
  const read = withCurrentDetails(edited);
  assert.equal(read.venueLabel, 'New Hall');
  assert.equal(read.eventDateLabel, '6 February 2027');
  assert.equal(read.prizePoolTotal, 50000);
  const other = { ...seeded, slug: 'robotics' };
  assert.equal(withCurrentDetails(other), other);
});

test('registration closes at the end of the deadline day in IST', () => {
  assert.equal(registrationDeadlineTime('15 January 2027'), Date.parse('2027-01-16T00:00:00+05:30'));
  assert.equal(registrationDeadlineTime('31 Dec 2026'), Date.parse('2027-01-01T00:00:00+05:30'));
  assert.equal(registrationDeadlineTime('Open until slots fill'), null);
  assert.equal(registrationDeadlinePassed(current, Date.parse('2027-01-15T23:59:59+05:30')), false);
  assert.equal(registrationDeadlinePassed(current, Date.parse('2027-01-16T00:00:00+05:30')), true);
  assert.equal(registrationDeadlinePassed({ registrationDeadline: 'Open until slots fill' }), false);
});

test('prizes add up to the pool and judging weights to 100%', () => {
  assert.equal(current.prizeBreakdown.reduce((sum, p) => sum + p.cashPrize, 0), EVENT_PRIZE_POOL);
  assert.equal(current.rulesJson.evaluationCriteria.reduce((sum, c) => sum + Number(c.match(/\((\d+)%\)/)?.[1]), 0), 100);
});
