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
  assert.ok(validateRegistrationDetails({ ...complete(), rulesVersion: '' }, true).rulesVersion);
  assert.ok(validateRegistrationDetails({ ...complete(), rulesVersion: 'old' }, true).rulesVersion);
});

test('text limits and malformed values are rejected without throwing', () => {
  assert.ok(validateRegistrationDetails({ ...complete(), description: 'x'.repeat(2001) }).description);
  assert.ok(validateRegistrationDetails({ ...complete(), techStack: 123 }).techStack);
  assert.ok(validateRegistrationDetails([]).details);
  assert.equal(normalizeRegistrationDetails({ ...complete(), techStack: '  React  ' }).techStack, 'React');
});
