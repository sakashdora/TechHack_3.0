import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignFirstFreeTeamSlot,
  assignTeamSlot,
  buildUpiIntentUri,
  calculateRegistrationFee,
  escapeCsvCell,
  escapeHtml,
  formatTeamCode,
  isStrict12DigitUtr,
  isValidEmail,
  isValidIndianPhone,
  isValidUpiVpa,
  normalizePhone,
  OTHER_ACADEMIC_LEVEL,
  validateTeamSubmission,
  type MemberInput,
  type TeamRole,
} from './hackathonRules';

function makeMembers(lunchFlags: Array<{ lunch: boolean; diet: 'VEG' | 'NON_VEG' | 'NONE' }>): MemberInput[] {
  const roles: TeamRole[] = ['LEAD', 'M2', 'M3', 'M4', 'M5'];
  return lunchFlags.map((flag, idx) => ({
    slotRole: roles[idx],
    fullName: `Participant ${idx + 1}`,
    memberRole: idx === 0 ? 'Full-Stack Dev' : 'AI / ML',
    participantId: `24MCA00${idx + 1}`,
    academicLevel: 'MCA',
    collegeOverride: `College ${idx + 1}`,
    wantsLunch: flag.lunch,
    dietType: flag.diet,
  }));
}

test('calculateRegistrationFee applies Rs. 299 base + Rs. 100 once per team opting for lunch', () => {
  const noLunch = calculateRegistrationFee(
    makeMembers([
      { lunch: false, diet: 'NONE' },
      { lunch: false, diet: 'NONE' },
    ])
  );
  assert.equal(noLunch.totalFee, 299);
  assert.equal(noLunch.lunchCount, 0);

  const twoMeals = calculateRegistrationFee(
    makeMembers([
      { lunch: true, diet: 'VEG' },
      { lunch: false, diet: 'NONE' },
      { lunch: true, diet: 'NON_VEG' },
    ])
  );
  assert.equal(twoMeals.baseFee, 299);
  assert.equal(twoMeals.lunchCount, 2);
  assert.equal(twoMeals.vegCount, 1);
  assert.equal(twoMeals.nonVegCount, 1);
  assert.equal(twoMeals.lunchTotal, 100);
  assert.equal(twoMeals.totalFee, 399);

  const fiveMeals = calculateRegistrationFee(
    makeMembers([
      { lunch: true, diet: 'VEG' },
      { lunch: true, diet: 'VEG' },
      { lunch: true, diet: 'NON_VEG' },
      { lunch: true, diet: 'NON_VEG' },
      { lunch: true, diet: 'VEG' },
    ])
  );
  assert.equal(fiveMeals.totalFee, 399);
  assert.equal(fiveMeals.vegCount, 3);
  assert.equal(fiveMeals.nonVegCount, 2);
});

test('UTR, phone, and email validation enforce clean formats', () => {
  assert.equal(isStrict12DigitUtr('432198765432'), true);
  assert.equal(isStrict12DigitUtr('4321 9876 5432'), true);
  assert.equal(isStrict12DigitUtr('12345'), false);
  assert.equal(isStrict12DigitUtr('ABC123456789'), false);

  assert.equal(normalizePhone('+91 98765-43210'), '9876543210');
  assert.equal(isValidIndianPhone('9876543210'), true);
  assert.equal(isValidIndianPhone('1234567890'), false);

  assert.equal(isValidEmail('leader@srustiacademy.edu.in'), true);
  assert.equal(isValidEmail('invalid-email'), false);
});

test('CSV export neutralizes spreadsheet formulas', () => {
  assert.equal(escapeCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapeCsvCell('Team Heritage'), 'Team Heritage');
});

test('roster validation enforces 3-5 members and rejects duplicated roles or student IDs', () => {
  const input = {
    eventSlug: 'genbridge',
    teamName: 'Virasat Builders',
    collegeName: 'SAMT',
    leaderPhone: '9876543210',
    leaderEmail: 'lead@example.test',
    eligibilityConfirmed: true,
    rulesConfirmed: true,
    consentConfirmed: true,
    members: makeMembers(Array.from({ length: 3 }, () => ({ lunch: false, diet: 'NONE' as const }))),
  };
  assert.equal(validateTeamSubmission(input).valid, true);

  const dupRole = {
    ...input,
    members: makeMembers(Array.from({ length: 3 }, () => ({ lunch: false, diet: 'NONE' as const }))),
  };
  dupRole.members[2].slotRole = 'M2';
  assert.equal(validateTeamSubmission(dupRole).valid, false);

  const dupId = {
    ...input,
    members: makeMembers(Array.from({ length: 3 }, () => ({ lunch: false, diet: 'NONE' as const }))),
  };
  dupId.members[2].participantId = dupId.members[0].participantId;
  const dupRes = validateTeamSubmission(dupId);
  assert.equal(dupRes.valid, false);
  assert.ok(dupRes.errors.member_M3_participantId);

  assert.equal(validateTeamSubmission({ ...input, members: input.members.slice(0, 2) }).valid, false);
  assert.equal(validateTeamSubmission({ ...input, members: [input.members[0]] }).valid, false);
  assert.equal(validateTeamSubmission({ ...input, members: [null] as unknown as MemberInput[] }).valid, false);
});

test('teammates may leave their college to the leader, and Others needs an academic program', () => {
  const members = makeMembers(Array.from({ length: 3 }, () => ({ lunch: false, diet: 'NONE' as const })));
  members[1].academicLevel = OTHER_ACADEMIC_LEVEL;
  members[1].otherAcademicLevel = ' ';
  members[2].collegeOverride = '';
  const input = {
    eventSlug: 'heritagepulse',
    teamName: 'Heritage AI',
    collegeName: 'SAMT',
    leaderPhone: '9876543210',
    leaderEmail: 'lead@example.test',
    eligibilityConfirmed: true,
    rulesConfirmed: true,
    consentConfirmed: false,
    members,
  };
  const { errors } = validateTeamSubmission(input);
  assert.ok(errors.member_M2_otherAcademicLevel);
  assert.equal(errors.member_M3_collegeOverride, undefined);
  members[2].collegeOverride = 'X';
  assert.ok(validateTeamSubmission(input).errors.member_M3_collegeOverride);
  assert.ok(validateTeamSubmission({ ...input, collegeName: '' }).errors.collegeName);
  assert.ok(errors.consentConfirmed);

  members[1].otherAcademicLevel = 'Integrated MCA';
  members[2].collegeOverride = 'Member Three College';
  input.consentConfirmed = true;
  assert.equal(validateTeamSubmission(input).valid, true);
});

test('assignTeamSlot assigns Batch A, Batch B, and Waitlist', () => {
  assert.deepEqual(assignTeamSlot(0, 30), { groupName: 'Batch A', slotNumber: 'A1' });
  assert.deepEqual(assignTeamSlot(14, 30), { groupName: 'Batch A', slotNumber: 'A15' });
  assert.deepEqual(assignTeamSlot(15, 30), { groupName: 'Batch B', slotNumber: 'B1' });
  assert.deepEqual(assignTeamSlot(29, 30), { groupName: 'Batch B', slotNumber: 'B15' });
  assert.deepEqual(assignTeamSlot(30, 30), { groupName: 'Waitlist', slotNumber: 'WL-1' });
  assert.equal(formatTeamCode('THGB', 7), 'THGB-007');
});

test('assignFirstFreeTeamSlot reuses vacated slots and never duplicates occupied ones', () => {
  assert.deepEqual(assignFirstFreeTeamSlot([], 30), { groupName: 'Batch A', slotNumber: 'A1' });
  assert.deepEqual(assignFirstFreeTeamSlot(['A2'], 30), { groupName: 'Batch A', slotNumber: 'A1' });
  assert.deepEqual(assignFirstFreeTeamSlot(['A1', null, 'a2'], 30), { groupName: 'Batch A', slotNumber: 'A3' });
  const full = Array.from({ length: 4 }, (_, i) => assignTeamSlot(i, 4).slotNumber);
  assert.deepEqual(assignFirstFreeTeamSlot(full, 4), { groupName: 'Waitlist', slotNumber: 'WL-1' });
  assert.deepEqual(assignFirstFreeTeamSlot([...full, 'WL-1'], 4), { groupName: 'Waitlist', slotNumber: 'WL-2' });
});

test('buildUpiIntentUri & escapeHtml work securely', () => {
  const uri = buildUpiIntentUri({
    vpa: 'samt@sbi',
    payeeName: 'Srusti Academy',
    amount: 399,
    teamCode: 'THGB-001',
    eventTitle: 'GenBridge',
  });
  assert.ok(uri.startsWith('upi://pay?'));
  assert.ok(uri.includes('am=399.00'));
  assert.ok(uri.includes('pn=Srusti%20Academy'));
  assert.ok(!uri.includes('+'));
  assert.ok(!uri.includes('tr='));
  assert.ok(isValidUpiVpa('samt@sbi'));
  assert.ok(!isValidUpiVpa('samt sbi'));

  assert.equal(escapeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
});
