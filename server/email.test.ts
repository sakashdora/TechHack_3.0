import test from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import {
  buildTeamConfirmationEmail,
  createCheckInQr,
  isSmtpConfigured,
  loadRegistrationEmailBranding,
  resolveSmtpFrom,
  type TeamConfirmationEmailParams,
} from './email.js';
import { EVENT_DATE_LABEL } from '../src/lib/defaultEvents.js';
import { escapeHtml } from '../src/lib/hackathonRules.js';

const input = {
  toEmail: 'leader@example.test',
  teamCode: 'THGB-003',
  teamName: 'Virasat & Builders',
  projectTitle: 'Odia Oral Archive',
  eventTitle: 'GenBridge — Knowledge That Must Not Disappear',
  trackTitle: 'Problem Statement 1',
  status: 'pending' as const,
  totalFee: 399,
  lunchCount: 2,
  vegCount: 1,
  nonVegCount: 1,
  utrNumber: '123456789012',
};

const appUrl = 'https://techhack.example.test';

function hasCenterLogo(png: PNG): boolean {
  const start = Math.floor(png.width * 0.4);
  const end = Math.ceil(png.width * 0.6);
  for (let y = start; y < end; y++) {
    for (let x = start; x < end; x++) {
      const pixel = (y * png.width + x) * 4;
      if (png.data[pixel] > 190 && png.data[pixel + 2] < 100) return true;
    }
  }
  return false;
}

const approved: TeamConfirmationEmailParams = {
  ...input,
  status: 'verified',
  groupName: 'Batch A',
  slotNumber: 'A1',
  venueLabel: 'Srusti Academy of Management and Technology Campus',
  eventDateLabel: EVENT_DATE_LABEL,
  members: [
    {
      slotRole: 'LEAD',
      fullName: 'Demo <Leader>',
      memberRole: 'AI / ML',
      participantId: '24MCA001',
      academicLevel: 'MCA',
      collegeOverride: 'Demo College',
      wantsLunch: true,
      dietType: 'VEG',
    },
    {
      slotRole: 'M2',
      fullName: 'Demo Teammate',
      memberRole: 'Frontend',
      participantId: '24MCA002',
      academicLevel: 'MCA',
      wantsLunch: false,
      dietType: 'NONE',
    },
  ],
};

test('participant emails use Srusti TechHack 3.0 branding, full academy name, and safe escaping', () => {
  const cases = [
    { status: 'pending', title: 'Registration Received', action: 'Track registration' },
    { status: 'verified', title: 'Team Slot Confirmed', action: 'Open team pass' },
    { status: 'reupload_required', title: 'Payment Proof Re-upload Required', action: 'Update payment proof' },
    { status: 'rejected', title: 'Registration Not Approved', action: 'Review team status' },
  ] as const;

  for (const { status, title, action } of cases) {
    const email = buildTeamConfirmationEmail({
      ...input,
      status,
      groupName: 'Batch A',
      slotNumber: 'A1',
      rejectionReason: '<unreadable>',
    }, appUrl);
    assert.equal(email.subject, `Srusti TechHack 3.0 — ${title} — THGB-003`);
    for (const version of [email.html, email.text]) {
      assert.ok(version.includes('Srusti Academy of Management and Technology (Autonomous)'));
      assert.ok(version.includes('https://techhack.example.test/track?code=THGB-003'));
      assert.ok(version.includes(action));
      assert.equal(version.includes('Batch A · Slot A1'), status === 'verified');
    }
    assert.ok(email.html.includes('Virasat &amp; Builders'));
    assert.equal(email.html.includes('<unreadable>'), false);
    assert.equal(email.html.includes('&lt;unreadable&gt;'), status === 'rejected' || status === 'reupload_required');
  }
});

test('confirmed slot generates a scannable PNG with the full check-in roster', async () => {
  const qr = await createCheckInQr(approved, appUrl);
  assert.ok(qr);
  assert.equal(qr.contents, 'roster');
  assert.equal(qr.png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const png = PNG.sync.read(qr.png);
  assert.ok(hasCenterLogo(png));
  assert.equal(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data, qr.encoded);

  for (const detail of ['THGB-003', 'Batch A · Slot A1', 'Demo College', 'MCA', 'Veg lunch', 'Demo Teammate', 'Frontend', '24MCA002']) {
    assert.ok(qr.encoded.includes(detail), detail);
  }
  assert.ok(!qr.encoded.includes(approved.toEmail));
  assert.ok(!qr.encoded.includes(approved.utrNumber));
  const email = buildTeamConfirmationEmail(approved, appUrl, qr.contents);
  assert.ok(email.html.includes('cid:techhack-team-check-in'));
  assert.ok(email.html.includes('Hello, Virasat &amp; Builders!'));
  assert.ok(email.html.includes('cid:techhack-email-hero'));
  assert.ok(email.html.includes('cid:techhack-email-wheel'));
  assert.ok(email.html.indexOf('Event details') < email.html.indexOf('cid:techhack-team-check-in'));
  assert.equal(email.html.split(escapeHtml(approved.venueLabel!)).length - 1, 1);
  assert.ok(email.text.includes('Open pass and download QR: https://techhack.example.test/track?code=THGB-003'));
  assert.ok(!email.html.includes('24MCA002'));
  assert.ok(!email.text.includes('Demo Teammate'));
});

test('email branding uses the layered hero and wheel with a text fallback', async () => {
  const branding = await loadRegistrationEmailBranding();
  assert.deepEqual(branding.map((image) => image.cid), [
    'techhack-email-hero', 'techhack-email-wheel',
  ]);
  const email = buildTeamConfirmationEmail(approved, appUrl, 'roster');
  for (const image of branding) {
    assert.ok(Buffer.isBuffer(image.content));
    if (image.cid === 'techhack-email-hero') {
      assert.equal(image.contentType, 'image/jpeg');
      assert.equal(image.content.subarray(0, 3).toString('hex'), 'ffd8ff');
    } else {
      assert.equal(image.contentType, 'image/png');
      assert.ok(PNG.sync.read(image.content).width > 0);
    }
    assert.ok(email.html.includes(`src="cid:${image.cid}"`));
  }
  assert.ok(email.html.indexOf('cid:techhack-email-hero') < email.html.indexOf('Hello, Virasat &amp; Builders!'));
  assert.ok(email.html.includes('Srusti Academy and eSSPL present TechHack 3.0 · ବିରାସତ'));
  assert.ok(email.html.includes('Code the past.') && email.html.includes('Protect the future.'));
  const fallback = buildTeamConfirmationEmail(approved, appUrl, 'roster', false);
  assert.ok(fallback.html.includes('Srusti TechHack 3.0'));
  assert.ok(fallback.html.includes('Srusti Academy &times; eSSPL'));
  assert.ok(fallback.text.includes('Srusti Academy × eSSPL'));
  assert.ok(!fallback.html.includes('cid:techhack-email-'));
  assert.ok(fallback.html.includes('cid:techhack-team-check-in'));
});

test('the verified roster download and the emailed arrival pass have separate eligibility', async () => {
  for (const change of [
    { status: 'pending' as const },
    { status: 'rejected' as const },
    { status: 'reupload_required' as const },
    { slotNumber: null },
    { groupName: 'Waitlist', slotNumber: 'WL-1' },
  ]) {
    const params = { ...approved, ...change };
    assert.equal(await createCheckInQr(params, appUrl), null);
    const email = buildTeamConfirmationEmail(params, appUrl, 'roster');
    const getsArrivalPass = params.status === 'pending' || params.status === 'verified';
    assert.equal(email.html.includes('cid:techhack-team-check-in'), getsArrivalPass);
    assert.equal(email.html.includes('once it has a confirmed slot'), getsArrivalPass);
  }
  const waitlisted = buildTeamConfirmationEmail({ ...approved, slotNumber: 'WL-1' }, appUrl);
  assert.ok(waitlisted.subject.includes('Waitlisted'));
  assert.ok(!waitlisted.text.includes('Team Slot Confirmed'));
});

test('an oversized roster falls back to the private status URL in the QR', async () => {
  const params = {
    ...approved,
    members: (['LEAD', 'M2', 'M3', 'M4', 'M5'] as const).map((slotRole) => ({
      ...approved.members![0],
      slotRole,
      fullName: 'ଅ'.repeat(60),
      memberRole: 'ଆ'.repeat(30),
      collegeOverride: 'କ'.repeat(120),
      academicLevel: 'ମ'.repeat(80),
    })),
  };
  const qr = await createCheckInQr(params, appUrl);
  assert.equal(qr?.contents, 'status');
  assert.equal(qr?.encoded, `${appUrl}/track?code=THGB-003`);
  const png = PNG.sync.read(qr!.png);
  assert.ok(hasCenterLogo(png));
  assert.equal(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data, qr?.encoded);
  const email = buildTeamConfirmationEmail(params, appUrl, qr?.contents);
  assert.ok(email.text.includes(`${appUrl}/track?code=THGB-003`));
  assert.ok(email.html.includes('private roster'));
});

test('SMTP configuration rejects example placeholders and resolves From safely', () => {
  const saved = {
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    SMTP_FROM: process.env.SMTP_FROM,
  };
  try {
    process.env.SMTP_HOST = 'smtp.gmail.com';
    process.env.SMTP_USER = 'smtp-user@example.test';
    process.env.SMTP_PASS = 'your-16-char-app-password';
    process.env.SMTP_FROM = 'Srusti TechHack 3.0 (No-Reply) <smtp-user@example.test>';
    assert.equal(isSmtpConfigured(), false);

    process.env.SMTP_USER = 'techhack@srustiacademy.ac.in';
    process.env.SMTP_PASS = 'abcd efgh ijkl mnop';
    assert.equal(isSmtpConfigured(), true);
    assert.equal(resolveSmtpFrom(), 'Srusti TechHack 3.0 <techhack@srustiacademy.ac.in>');

    process.env.SMTP_FROM = 'Srusti TechHack Desk <desk@srustiacademy.ac.in>';
    assert.equal(resolveSmtpFrom(), 'Srusti TechHack Desk <desk@srustiacademy.ac.in>');
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});
