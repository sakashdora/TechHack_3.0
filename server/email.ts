import nodemailer from 'nodemailer';
import type { Attachment } from 'nodemailer/lib/mailer/index.js';
import { renderBrandedQr } from './qrPass.js';
import { ACADEMY_NAME, DEFAULT_VENUE, EVENT_BRAND, EVENT_THEME, ORGANIZER_LABEL } from '../src/lib/academy.js';
import { confirmedSeat, isWaitlistSlot } from '../src/lib/checkIn.js';
import { escapeHtml, type MemberInput, type TeamRole } from '../src/lib/hackathonRules.js';

export interface EmailSendResult {
  sent: boolean;
  mode: 'smtp' | 'unconfigured';
  messageId?: string;
  error?: string;
}

const PLACEHOLDER_SMTP_PASS = 'your-16-char-app-password';

function smtpSettings() {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const rawPass = process.env.SMTP_PASS || '';
  const port = Number(process.env.SMTP_PORT || '465');
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === 'true'
    : port === 465;
  // Google displays 16-char App Passwords in four 4-letter groups; normalize whitespace only for that Gmail format.
  const pass =
    /gmail\.com$/i.test(host) && /^\s*[a-z]{4}(?:\s+[a-z]{4}){3}\s*$/i.test(rawPass)
      ? rawPass.replace(/\s+/g, '')
      : rawPass;
  return { host, user, pass, port, secure };
}

export function resolveSmtpFrom(user = smtpSettings().user): string {
  const configured = (process.env.SMTP_FROM || '').trim();
  if (!configured || /@example\.test\b/i.test(configured)) {
    return user ? `${EVENT_BRAND} <${user}>` : '';
  }
  return configured;
}

export function isSmtpConfigured(): boolean {
  const { host, user, pass } = smtpSettings();
  if (!host || !user || !pass.trim()) return false;
  if (/@example\.test$/i.test(user) || pass.trim() === PLACEHOLDER_SMTP_PASS) return false;
  return true;
}

let cachedTransporter: ReturnType<typeof nodemailer.createTransport> | null = null;
let cachedTransporterKey = '';

function createTransporter() {
  const cfg = smtpSettings();
  const key = [cfg.host, cfg.port, cfg.secure, cfg.user, cfg.pass, Boolean(process.env.VERCEL)].join('|');
  if (!cachedTransporter || cachedTransporterKey !== key) {
    cachedTransporter = buildTransporter(cfg);
    cachedTransporterKey = key;
  }
  return cachedTransporter;
}

function buildTransporter(cfg: ReturnType<typeof smtpSettings>, pool = !process.env.VERCEL) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    // Serverless handlers freeze between invocations; avoid holding pooled TCP sockets there.
    pool,
    maxConnections: 3,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000,
  });
}

/** Public site address for links in emails (APP_URL, else the Vercel production domain). */
export function resolveAppUrl(): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) return configured.replace(/\/$/, '');
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercelHost) return `https://${vercelHost.replace(/\/$/, '')}`;
  return 'http://localhost:3000';
}

type CheckInMember = Pick<
  MemberInput,
  'slotRole' | 'fullName' | 'memberRole' | 'participantId' | 'collegeOverride' | 'academicLevel' | 'wantsLunch' | 'dietType'
>;

export interface TeamConfirmationEmailParams {
  toEmail: string;
  teamCode: string;
  teamName: string;
  projectTitle?: string;
  eventTitle: string;
  trackTitle: string;
  status: 'pending' | 'verified' | 'rejected' | 'reupload_required';
  totalFee: number;
  lunchCount: number;
  vegCount: number;
  nonVegCount: number;
  utrNumber: string;
  slotNumber?: string | null;
  groupName?: string | null;
  rejectionReason?: string | null;
  venueLabel?: string;
  eventDateLabel?: string;
  members?: readonly CheckInMember[];
}

const CHECK_IN_QR_CID = 'techhack-team-check-in';
type CheckInQrContents = 'roster' | 'status';

const MEMBER_ROLES: Record<TeamRole, string> = {
  LEAD: 'Team leader',
  M2: 'Member 2',
  M3: 'Member 3',
  M4: 'Member 4',
  M5: 'Member 5',
};

const CHECK_IN_STEPS = [
  'Bring each participant’s valid original college or institution photo ID to check-in.',
  'Ensure your prototype repository includes source code, a README, and your 1–2 page design note.',
  'Be ready for your 5–7 minute live demonstration at your scheduled evaluation slot.',
];

function eventDetails(params: TeamConfirmationEmailParams): [string, string][] {
  const event = params.eventTitle.toLowerCase().includes(params.trackTitle.toLowerCase())
    ? params.eventTitle
    : `${params.eventTitle} · ${params.trackTitle}`;
  const details: [string, string][] = [
    ['Track', event],
    ['Schedule', params.eventDateLabel || 'Dates to be announced'],
    ['Venue', params.venueLabel || DEFAULT_VENUE],
  ];
  if (params.projectTitle?.trim()) {
    details.splice(1, 0, ['Project title', params.projectTitle.trim()]);
  }
  return details;
}

function rosterDetails(member: CheckInMember, compact = false): string[] {
  return [
    compact ? member.memberRole : `Role: ${member.memberRole}`,
    compact ? member.participantId : `ID: ${member.participantId}`,
    member.collegeOverride || (compact ? '—' : ''),
    member.academicLevel,
    member.wantsLunch ? (member.dietType === 'VEG' ? 'Veg lunch' : 'Non-veg lunch') : 'No lunch',
  ].filter(Boolean);
}

function statusUrl(params: TeamConfirmationEmailParams, appUrl: string): string {
  return `${appUrl}/track?code=${encodeURIComponent(params.teamCode)}`;
}

export async function createCheckInQr(params: TeamConfirmationEmailParams, appUrl: string) {
  const seat = confirmedSeat(params);
  if (!seat || !params.members?.length) return null;

  const oneLine = (value: string) => value.replace(/\s+/g, ' ').trim();
  const roster = params.members.map(
    (member) =>
      `${MEMBER_ROLES[member.slotRole]}: ${oneLine(member.fullName)} | ${rosterDetails(member, true).map(oneLine).join(' | ')}`
  );
  const payload = [
    `${EVENT_BRAND} | Team check-in`,
    `Team code: ${oneLine(params.teamCode)}`,
    `Team: ${oneLine(params.teamName)}`,
    ...eventDetails(params).map(([label, value]) => `${label}: ${oneLine(value)}`),
    oneLine(seat),
    'Roster (name | Role | Student ID | College | Program | Lunch)',
    ...roster,
  ].join('\n');

  const contents: CheckInQrContents = Buffer.byteLength(payload) <= 750 ? 'roster' : 'status';
  const encoded = contents === 'roster' ? payload : statusUrl(params, appUrl);
  const png = await renderBrandedQr(encoded, contents === 'roster' ? 'M' : 'H');
  return { contents, png, encoded };
}

/** Free tracks submit no payment: no fee and no UTR on the registration. */
function isFreeTeam(params: TeamConfirmationEmailParams): boolean {
  return !(params.totalFee > 0) && !params.utrNumber;
}

function registrationMessage(params: TeamConfirmationEmailParams, slot: string) {
  const reason = params.rejectionReason?.trim();
  const free = isFreeTeam(params);
  switch (params.status) {
    case 'verified':
      if (isWaitlistSlot(params)) {
        return {
          title: free ? 'Registration Verified — Waitlisted' : 'Payment Verified — Waitlisted',
          status: 'Waitlisted',
          message: free
            ? 'The organizing desk verified your registration. Check Team Status for your waitlist position and updates.'
            : 'The organizing desk verified your payment. Check Team Status for your waitlist position and updates.',
          action: 'Check team status',
          accent: '#854d0e',
        };
      }
      return {
        title: slot ? 'Team Slot Confirmed' : 'Registration Verified',
        status: 'Verified',
        message: slot
          ? 'Your hackathon registration has been verified and your team slot is confirmed. Open your team check-in pass before arriving on campus.'
          : 'Your registration is verified. Check Team Status for your assigned slot.',
        action: slot ? 'Open team pass' : 'Check team status',
        accent: '#166534',
      };
    case 'reupload_required':
      return {
        title: 'Payment Proof Re-upload Required',
        status: 'Action required',
        message: 'Open Track Status and enter your Team ID and Team Leader mobile number to upload a clear payment screenshot with the 12-digit UTR visible.',
        reason: reason || 'The organizing desk could not verify the UTR or screenshot.',
        action: 'Update payment proof',
        accent: '#991b1b',
      };
    case 'rejected':
      return {
        title: 'Registration Not Approved',
        status: 'Review complete',
        message: 'Check Track Status for the latest decision or contact the hackathon organizers if you have questions.',
        reason:
          reason ||
          (free
            ? 'The organizing desk could not verify the submitted registration details.'
            : 'The organizing desk could not verify the submitted registration or payment details.'),
        action: 'Review team status',
        accent: '#991b1b',
      };
    case 'pending':
      return {
        title: 'Registration Received',
        status: 'Pending verification',
        message: free
          ? 'We received your team registration. Registration is free — the organizing desk will review your team before confirming your hackathon slot.'
          : 'We received your team registration and payment proof. The organizing desk will review your UPI reference before confirming your hackathon slot.',
        action: 'Track registration',
        accent: '#854d0e',
      };
  }
}

function checkInInstructions(contents: CheckInQrContents): string {
  return contents === 'roster'
    ? 'Show this QR at campus check-in. It contains your team roster and track details. Staff will verify the roster and college IDs.'
    : 'Scan the QR and enter the team leader’s phone number to open the private roster. Show this email at campus check-in.';
}

function renderCheckInPass(params: TeamConfirmationEmailParams, slot: string, contents: CheckInQrContents) {
  const members = (params.members || [])
    .map(
      (member) => `
    <tr><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;line-height:1.5;">
      <span style="font-size:12px;color:#475569;">${MEMBER_ROLES[member.slotRole]}</span><br>
      <strong style="font-size:15px;color:#0f172a;">${escapeHtml(member.fullName)}</strong><br>
      <span style="font-size:13px;color:#334155;overflow-wrap:anywhere;">${escapeHtml(rosterDetails(member).join(' · '))}</span>
    </td></tr>`
    )
    .join('');

  return `
    <tr><td style="padding:0 20px 20px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #cbd5e1;">
        <tr><td bgcolor="#0f172a" style="padding:20px;background-color:#0f172a;color:#ffffff;">
          <h2 style="margin:0 0 8px;font-size:20px;line-height:1.3;color:#ffffff;">Team check-in pass</h2>
          <p style="margin:0 0 6px;font-family:Consolas,'Courier New',monospace;font-size:22px;font-weight:bold;color:#f8fafc;overflow-wrap:anywhere;">${escapeHtml(params.teamCode)}</p>
          <p style="margin:0 0 10px;font-size:14px;font-weight:bold;color:#cbd5e1;">${escapeHtml(slot)}</p>
          ${eventDetails(params).map(([, value]) => `<p style="margin:0 0 4px;font-size:13px;line-height:1.45;color:#e2e8f0;overflow-wrap:anywhere;">${escapeHtml(value)}</p>`).join('')}
        </td></tr>
        <tr><td align="center" bgcolor="#ffffff" style="padding:16px;background-color:#ffffff;">
          <img src="cid:${CHECK_IN_QR_CID}" width="320" alt="Team check-in QR code" style="display:block;width:320px;max-width:100%;height:auto;margin:0 auto;color:#0f172a;">
          <p style="margin:8px 0 0;font-size:13px;line-height:1.5;color:#475569;">${checkInInstructions(contents)}</p>
        </td></tr>
        <tr><td bgcolor="#f8fafc" style="padding:12px 14px;background-color:#f8fafc;border-top:1px solid #e2e8f0;">
          <h3 style="margin:0;font-size:15px;color:#0f172a;">Registered team</h3>
        </td></tr>
        ${members}
      </table>
    </td></tr>`;
}

export function buildTeamConfirmationEmail(
  params: TeamConfirmationEmailParams,
  appUrl: string,
  qrContents?: CheckInQrContents
) {
  const slot = confirmedSeat(params);
  const checkIn = slot && params.members?.length ? qrContents : undefined;
  const message = registrationMessage(params, slot);
  const subject = `${EVENT_BRAND} — ${message.title} — ${params.teamCode}`;
  const trackUrl = statusUrl(params, appUrl);
  const replyToEmail = (process.env.SMTP_REPLY_TO || '').trim();
  const mealSummary =
    params.lunchCount > 0 ? `${params.lunchCount} (${params.vegCount} veg · ${params.nonVegCount} non-veg)` : 'None selected';
  const details = [
    ...eventDetails(params),
    ...(isFreeTeam(params)
      ? [['Registration fee', 'Free']]
      : [
          ['Submitted fee', `₹${params.totalFee.toLocaleString('en-IN')}`],
          ['UPI reference (UTR)', params.utrNumber || '—'],
        ]),
    ['Optional meals', mealSummary],
  ];
  const rows = (checkIn ? details.slice(3) : details)
    .map(
      ([label, value]) => `
    <tr>
      <th scope="row" align="left" valign="top" width="39%" style="padding:10px;border-bottom:1px solid #e2e8f0;font-size:13px;line-height:1.4;color:#475569;font-weight:normal;">${label}</th>
      <td valign="top" style="padding:10px;border-bottom:1px solid #e2e8f0;font-size:14px;line-height:1.4;color:#0f172a;font-weight:bold;overflow-wrap:anywhere;">${escapeHtml(value)}</td>
    </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${EVENT_BRAND}</title>
</head>
<body bgcolor="#f1f5f9" style="margin:0;padding:0;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f1f5f9" style="background-color:#f1f5f9;">
    <tr><td align="center" style="padding:18px 8px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:620px;background-color:#ffffff;border:1px solid #e2e8f0;">
        <tr><td bgcolor="#0f172a" style="padding:20px;background-color:#0f172a;color:#ffffff;">
          <p style="margin:0;font-size:19px;line-height:1.3;font-weight:bold;color:#ffffff;">${EVENT_BRAND}</p>
          <p style="margin:4px 0 0;font-size:13px;line-height:1.4;color:#cbd5e1;">${EVENT_THEME}</p>
          <p style="margin:6px 0 0;font-size:12px;line-height:1.4;color:#94a3b8;">${ORGANIZER_LABEL}</p>
        </td></tr>
        <tr><td style="padding:24px 20px 20px;">
          <p style="margin:0 0 6px;color:${message.accent};font-size:13px;font-weight:bold;line-height:1.4;">${message.status}</p>
          <h1 style="margin:0 0 12px;font-size:26px;line-height:1.15;color:#0f172a;">${message.title}</h1>
          <p style="margin:0 0 8px;font-size:15px;line-height:1.5;">Hello, team leader of <strong>${escapeHtml(params.teamName)}</strong>.</p>
          <p style="margin:0;font-size:15px;line-height:1.5;color:#334155;">${message.message}</p>
          ${message.reason ? `<p style="margin:14px 0 0;padding:10px 12px;background-color:#fef2f2;border-left:3px solid ${message.accent};font-size:14px;line-height:1.5;"><strong>Review note</strong><br>${escapeHtml(message.reason)}</p>` : ''}
        </td></tr>
        ${
          checkIn
            ? renderCheckInPass(params, slot, checkIn)
            : `<tr><td style="padding:0 20px 20px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f8fafc" style="background-color:#f8fafc;border-left:4px solid #0f172a;">
            <tr><td style="padding:12px 14px;">
              <p style="margin:0 0 4px;font-size:12px;color:#475569;">Team registration ID</p>
              <p style="margin:0;font-family:Consolas,'Courier New',monospace;font-weight:bold;font-size:22px;line-height:1.2;color:#0f172a;overflow-wrap:anywhere;">${escapeHtml(params.teamCode)}</p>
              ${slot ? `<p style="margin:8px 0 0;font-size:14px;font-weight:bold;color:#166534;">${escapeHtml(slot)}</p>` : ''}
            </td></tr>
          </table>
        </td></tr>`
        }
        <tr><td style="padding:0 20px 20px;">
          <h2 style="margin:0 0 6px;font-size:16px;color:#0f172a;">${checkIn && !isFreeTeam(params) ? 'Payment details' : 'Registration details'}</h2>
          <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f8fafc" style="background-color:#f8fafc;">${rows}</table>
        </td></tr>
        <tr><td style="padding:0 20px 24px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0">
            <tr><td bgcolor="#0f172a" style="background-color:#0f172a;border-radius:4px;">
              <a href="${escapeHtml(trackUrl)}" style="display:inline-block;padding:12px 18px;color:#ffffff;font-size:14px;line-height:1.4;font-weight:bold;text-decoration:none;">${checkIn ? 'Open pass &amp; download QR' : message.action}</a>
            </td></tr>
          </table>
          ${
            slot
              ? `<h2 style="margin:18px 0 6px;font-size:16px;color:#0f172a;">Hackathon check-in</h2>
          <ul style="margin:0;padding-left:20px;color:#334155;font-size:14px;line-height:1.55;">${CHECK_IN_STEPS.map((item) => `<li>${item}</li>`).join('')}</ul>`
              : ''
          }
        </td></tr>
        <tr><td bgcolor="#f8fafc" style="padding:16px 20px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:13px;line-height:1.55;color:#475569;">
          <h2 style="margin:0 0 4px;font-size:14px;color:#0f172a;">${EVENT_BRAND} Organizing Desk</h2>
          <p style="margin:0;">${ACADEMY_NAME}</p>
          ${replyToEmail ? `<p style="margin:4px 0 0;">Email <a href="mailto:${escapeHtml(replyToEmail)}" style="color:#0f172a;">${escapeHtml(replyToEmail)}</a></p>` : ''}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    EVENT_BRAND,
    EVENT_THEME,
    ORGANIZER_LABEL,
    '',
    `${message.title} · ${message.status}`,
    `Hello, team leader of ${params.teamName}.`,
    message.message,
    ...(message.reason ? [`Review note: ${message.reason}`] : []),
    '',
    `Team registration ID: ${params.teamCode}`,
    ...(slot ? [slot] : []),
    ...details.map(([label, value]) => `${label}: ${value}`),
    ...(checkIn
      ? [
          '',
          'Team check-in pass',
          checkInInstructions(checkIn),
          'Registered team',
          ...(params.members || []).map(
            (member) => `${MEMBER_ROLES[member.slotRole]}: ${member.fullName} — ${rosterDetails(member).join(' · ')}`
          ),
        ]
      : []),
    '',
    `${checkIn ? 'Open pass and download QR' : message.action}: ${trackUrl}`,
    ...(slot ? ['', 'Hackathon check-in', ...CHECK_IN_STEPS.map((item) => `- ${item}`)] : []),
    '',
    `${EVENT_BRAND} Organizing Desk`,
    ACADEMY_NAME,
    ...(replyToEmail ? [`Email: ${replyToEmail}`] : []),
  ].join('\n');

  return { subject, html, text };
}

export async function sendTeamConfirmationEmail(params: TeamConfirmationEmailParams): Promise<EmailSendResult> {
  if (!isSmtpConfigured()) {
    return {
      sent: false,
      mode: 'unconfigured',
      error: 'SMTP credentials are not configured in environment variables.',
    };
  }

  const appUrl = resolveAppUrl();
  const attachments: Attachment[] = [];

  try {
    const checkIn = await createCheckInQr(params, appUrl);
    if (checkIn) {
      attachments.push({
        filename: 'techhack-team-check-in.png',
        content: checkIn.png,
        contentType: 'image/png',
        cid: CHECK_IN_QR_CID,
      });
    }
    const { subject, html, text } = buildTeamConfirmationEmail(params, appUrl, checkIn?.contents);
    const transporter = createTransporter();
    const replyTo = (process.env.SMTP_REPLY_TO || '').trim() || undefined;
    const info = await transporter.sendMail({
      from: resolveSmtpFrom(),
      ...(replyTo ? { replyTo } : {}),
      headers: {
        'Auto-Submitted': 'auto-generated',
        'X-Auto-Response-Suppress': 'All',
        Precedence: 'bulk',
      },
      to: params.toEmail,
      subject,
      html,
      text,
      attachments,
    });
    return {
      sent: true,
      mode: 'smtp',
      messageId: info.messageId,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'SMTP delivery failed';
    return {
      sent: false,
      mode: 'smtp',
      error: message,
    };
  }
}

export interface SmtpCheckResult {
  ok: boolean;
  mode: 'smtp' | 'unconfigured';
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  from?: string;
  messageId?: string;
  error?: string;
}

export async function verifySmtpConnection(testRecipient?: string): Promise<SmtpCheckResult> {
  if (!isSmtpConfigured()) {
    return {
      ok: false,
      mode: 'unconfigured',
      error: 'SMTP_HOST, SMTP_USER, and SMTP_PASS must be configured with real credentials.',
    };
  }

  const cfg = smtpSettings();
  const from = resolveSmtpFrom(cfg.user);
  const transporter = buildTransporter(cfg, false);

  try {
    await transporter.verify();
    let messageId: string | undefined;
    const recipient = testRecipient?.trim();
    if (recipient) {
      const replyTo = (process.env.SMTP_REPLY_TO || '').trim() || undefined;
      const info = await transporter.sendMail({
        from,
        ...(replyTo ? { replyTo } : {}),
        to: recipient,
        subject: `${EVENT_BRAND} — SMTP Connection Test`,
        text: `SMTP connection verified from ${cfg.host}:${cfg.port} (${from}).\nApp URL: ${resolveAppUrl()}`,
      });
      messageId = info.messageId;
    }
    return { ok: true, mode: 'smtp', host: cfg.host, port: cfg.port, secure: cfg.secure, user: cfg.user, from, messageId };
  } catch (err) {
    return {
      ok: false,
      mode: 'smtp',
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      user: cfg.user,
      from,
      error: err instanceof Error ? err.message : 'SMTP verification failed',
    };
  } finally {
    transporter.close();
  }
}
