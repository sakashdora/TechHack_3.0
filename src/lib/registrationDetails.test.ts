import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES_VERSION, emptyRegistrationDetails, validateRegistrationDetails, normalizeRegistrationDetails } from './registrationDetails';

const complete = () => ({ ...emptyRegistrationDetails(), experience: 'No', category: 'Web application',
  description: 'A multilingual archive of local crafts.', techStack: 'React, Python', gender: 'Prefer not to say',
  department: 'MCA', yearSemester: '2', city: 'Bhubaneswar', state: 'Odisha', tshirtSize: 'M', rulesVersion: RULES_VERSION });

test('registration details validate required fields and explicit rules acknowledgement', () => {
  assert.deepEqual(validateRegistrationDetails(complete(), true), {});
  assert.ok(validateRegistrationDetails(undefined).details);
  assert.ok(validateRegistrationDetails({ ...complete(), description: ' ' }).description);
  assert.ok(validateRegistrationDetails({ ...complete(), experience: 'Maybe' }).experience);
  assert.ok(validateRegistrationDetails({ ...complete(), tshirtSize: 'invalid' }).tshirtSize);
  assert.ok(validateRegistrationDetails({ ...complete(), rulesVersion: '' }, true).rulesVersion);
  assert.ok(validateRegistrationDetails({ ...complete(), rulesVersion: 'old' }, true).rulesVersion);
});

test('profile URLs, text limits and malformed values are rejected without throwing', () => {
  assert.ok(validateRegistrationDetails({ ...complete(), profileUrl: 'javascript:alert(1)' }).profileUrl);
  assert.deepEqual(validateRegistrationDetails({ ...complete(), profileUrl: 'https://github.com/example' }), {});
  assert.ok(validateRegistrationDetails({ ...complete(), description: 'x'.repeat(2001) }).description);
  assert.ok(validateRegistrationDetails({ ...complete(), city: 123 }).city);
  assert.ok(validateRegistrationDetails([]).details);
  assert.equal(normalizeRegistrationDetails({ ...complete(), city: '  Bhubaneswar  ' }).city, 'Bhubaneswar');
});
