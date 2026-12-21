import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import nodemailer from 'nodemailer';
import type { Attachment } from 'nodemailer/lib/mailer/index.js';
import { renderBrandedQr } from './qrPass.js';
import { ACADEMY_MAP_URL, ACADEMY_NAME, DEFAULT_VENUE, EVENT_BRAND } from '../src/lib/academy.js';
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
const QR_LOGO_FILENAME = 'techhack-logo.png';
const EMAIL_HERO = { filename: 'odisha-temples.jpg', cid: 'techhack-email-hero', contentType: 'image/jpeg' };
const EMAIL_WHEEL = { filename: 'konark-wheel.png', cid: 'techhack-email-wheel', contentType: 'image/png' };
type CheckInQrContents = 'roster' | 'status';

function readEmailImage(filename: string): Promise<Buffer> {
  return readFile(resolve('public/email', filename)).catch(() => readFile(resolve('dist/email', filename)));
}

export async function loadRegistrationEmailBranding(): Promise<Attachment[]> {
  try {
    return await Promise.all([EMAIL_HERO, EMAIL_WHEEL].map(async (image) => ({
      ...image,
      content: await readEmailImage(image.filename),
    })));
  } catch {
    return [];
  }
}

const MEMBER_ROLES: Record<TeamRole, string> = {
  LEAD: 'Team leader',
  M2: 'Member 2',
  M3: 'Member 3',
  M4: 'Member 4',
  M5: 'Member 5',
};

function eventDetails(params: TeamConfirmationEmailParams, compact = false): [string, string][] {
  let event = params.eventTitle;
  if (compact) event = event.split(/\s+[—–-]\s+/, 1)[0] || params.trackTitle;
  else if (!event.toLowerCase().includes(params.trackTitle.toLowerCase())) event = `${event} · ${params.trackTitle}`;
  const details: [string, string][] = [
    ['Track', event],
    ['Schedule', params.eventDateLabel || 'Dates to be announced'],
    ['Venue', params.venueLabel || DEFAULT_VENUE],
  ];
  if (!compact && params.projectTitle?.trim()) {
    details.splice(1, 0, ['Project title', params.projectTitle.trim()]);
  }
  return details;
}

function rosterDetails(member: CheckInMember): string[] {
  return [
    member.memberRole,
    member.participantId,
    member.collegeOverride || '—',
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
      `${MEMBER_ROLES[member.slotRole]}: ${oneLine(member.fullName)} | ${rosterDetails(member).map(oneLine).join(' | ')}`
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
  const logo = await readEmailImage(QR_LOGO_FILENAME).catch(() => undefined);
  const png = await renderBrandedQr(encoded, contents === 'roster' ? 'M' : 'H', logo);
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
        status: slot ? 'Registration confirmed' : 'Verified',
        message: slot
          ? 'Your team is confirmed for Srusti TechHack 3.0. We look forward to seeing you on campus!'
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
    ? 'Show this QR at check-in and bring your original college photo IDs.'
    : 'Scan this QR to open the private roster in Track Status for check-in.';
}

const MAIL = {
  canvas: '#f4eee4',
  paper: '#fffaf1',
  ink: '#120e3d',
  hero: '#0d122d',
  gold: '#ffe1a2',
  muted: '#5a505e',
  border: '#e8ddcd',
  action: '#ac360c',
};

function renderEmailButton(href: string, label: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0">
    <tr><td align="center" bgcolor="${MAIL.action}" style="background-color:${MAIL.action};border-radius:8px;">
      <a href="${escapeHtml(href)}" style="display:inline-block;padding:13px 18px;color:#ffffff;font-size:14px;line-height:1.4;font-weight:bold;text-decoration:none;">${escapeHtml(label)}</a>
    </td></tr>
  </table>`;
}

function renderCheckInPass(params: TeamConfirmationEmailParams, slot: string, contents: CheckInQrContents, trackUrl: string) {
  return `
    <tr><td class="mail-pad" style="padding:0 24px 22px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${MAIL.border};border-radius:12px;">
        <tr><td align="center" bgcolor="#ffffff" style="padding:16px 12px 18px;">
          <h2 style="margin:0 0 4px;font-size:18px;line-height:1.3;">Team check-in pass</h2>
          <p style="margin:0 0 9px;font-size:14px;line-height:1.5;color:${MAIL.muted};"><strong style="color:${MAIL.ink};">${escapeHtml(params.teamCode)}</strong> · ${escapeHtml(slot)}</p>
          <img src="cid:${CHECK_IN_QR_CID}" width="288" alt="Team check-in QR code" style="display:block;width:288px;max-width:100%;height:auto;margin:0 auto;color:${MAIL.ink};">
          <p style="margin:8px 0 12px;font-size:13px;line-height:1.5;color:${MAIL.muted};">${checkInInstructions(contents)}</p>
          ${renderEmailButton(trackUrl, 'Open pass & download QR')}
        </td></tr>
      </table>
    </td></tr>`;
}

function renderEmailDetails(title: string, details: readonly (readonly [string, string])[], directionsUrl?: string) {
  const rows = details.map(([label, value]) => `
    <tr>
      <th scope="row" align="left" valign="top" width="34%" style="padding:10px 12px;border-bottom:1px solid ${MAIL.border};font-size:13px;line-height:1.45;color:${MAIL.muted};font-weight:normal;">${label}</th>
      <td valign="top" style="padding:10px 12px;border-bottom:1px solid ${MAIL.border};font-size:14px;line-height:1.45;color:${MAIL.ink};font-weight:bold;overflow-wrap:anywhere;">${escapeHtml(value)}</td>
    </tr>`).join('');

  return `
    <tr><td class="mail-pad" style="padding:0 24px 22px;">
      <h2 style="margin:0 0 8px;font-size:17px;color:${MAIL.ink};">${title}</h2>
      <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${MAIL.paper}" style="background-color:${MAIL.paper};border:1px solid ${MAIL.border};">${rows}</table>
      ${directionsUrl ? `<p style="margin:9px 0 0;font-size:14px;"><a href="${escapeHtml(directionsUrl)}" style="color:${MAIL.action};font-weight:bold;">Get campus directions</a></p>` : ''}
    </td></tr>`;
}

export function buildTeamConfirmationEmail(
  params: TeamConfirmationEmailParams,
  appUrl: string,
  qrContents?: CheckInQrContents,
  includeBranding = true
) {
  const slot = confirmedSeat(params);
  const checkIn = slot && params.members?.length ? qrContents : undefined;
  const message = registrationMessage(params, slot);
  const subject = `${EVENT_BRAND} — ${message.title} — ${params.teamCode}`;
  const trackUrl = statusUrl(params, appUrl);
  const replyToEmail = (process.env.SMTP_REPLY_TO || '').trim();
  const directionsUrl = (!params.venueLabel || params.venueLabel === DEFAULT_VENUE) ? ACADEMY_MAP_URL : undefined;
  const mealSummary =
    params.lunchCount > 0 ? `${params.lunchCount} (${params.vegCount} veg · ${params.nonVegCount} non-veg)` : 'None selected';
  const free = isFreeTeam(params);
  const logistics = eventDetails(params, Boolean(slot));
  const greeting = `Hello, ${params.teamName}!`;
  const registrationDetails: [string, string][] = free
    ? [['Registration fee', 'Free']]
    : [
        ['Submitted fee', `₹${params.totalFee.toLocaleString('en-IN')}`],
        ['UPI reference (UTR)', params.utrNumber || '—'],
      ];
  registrationDetails.push(['Optional meals', mealSummary]);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${EVENT_BRAND}</title>
  <style>
    @media only screen and (max-width:480px) {
      .mail-pad { padding-left:14px !important; padding-right:14px !important; }
      .mail-tagline { font-size:18px !important; }
    }
  </style>
</head>
<body bgcolor="${MAIL.canvas}" style="margin:0;padding:0;background-color:${MAIL.canvas};font-family:Arial,Helvetica,sans-serif;color:${MAIL.ink};">
  <div style="display:none;max-height:0;max-width:0;overflow:hidden;mso-hide:all;">${message.title}${checkIn ? ' · Your QR check-in pass is inside.' : ' · Check your registration details.'}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${MAIL.canvas}" style="background-color:${MAIL.canvas};">
    <tr><td align="center" style="padding:20px 8px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:540px;background-color:#ffffff;border:1px solid ${MAIL.border};">
        <tr><td align="center" bgcolor="${MAIL.hero}" style="background-color:${MAIL.hero};color:${MAIL.paper};">
          ${includeBranding
            ? `<img src="cid:${EMAIL_HERO.cid}" width="538" alt="Srusti Academy and eSSPL present TechHack 3.0 · ବିରାସତ. Puri Jagannath Temple and Konark Sun Temple at dusk." style="display:block;width:538px;max-width:100%;height:auto;color:${MAIL.paper};font-size:15px;line-height:1.4;">`
            : `<p style="margin:0;padding:18px 16px 4px;font-size:13px;color:${MAIL.gold};">Srusti Academy &times; eSSPL</p><p style="margin:0;font-size:24px;font-weight:bold;">${EVENT_BRAND}</p><p lang="or" style="margin:4px 0;color:${MAIL.gold};font-size:18px;">ବିରାସତ</p>`}
        </td></tr>
        <tr><td class="mail-tagline" align="center" bgcolor="${MAIL.hero}" style="padding:0 16px 15px;background-color:${MAIL.hero};color:${MAIL.paper};font-family:Georgia,'Times New Roman',serif;font-size:20px;line-height:1.35;font-weight:bold;">
          Code the past. <em style="color:${MAIL.gold};white-space:nowrap;">Protect the future.</em>
        </td></tr>
        <tr><td class="mail-pad" style="padding:20px 24px 17px;">
          <h1 style="margin:0 0 8px;font-size:26px;line-height:1.2;color:${MAIL.ink};overflow-wrap:anywhere;">${escapeHtml(greeting)}</h1>
          ${!slot ? `<p style="margin:0 0 6px;color:${message.accent};font-size:14px;font-weight:bold;line-height:1.45;">${message.title}</p>` : ''}
          <p style="margin:0;font-size:15px;line-height:1.55;color:${MAIL.muted};">${message.message}</p>
          ${message.reason ? `<p style="margin:14px 0 0;padding:10px 12px;background-color:#fef2f2;border-left:3px solid ${message.accent};font-size:14px;line-height:1.5;"><strong>Review note</strong><br>${escapeHtml(message.reason)}</p>` : ''}
        </td></tr>
        ${renderEmailDetails('Event details', logistics, directionsUrl)}
        ${
          checkIn
            ? renderCheckInPass(params, slot, checkIn, trackUrl)
            : `<tr><td class="mail-pad" style="padding:0 24px 22px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${MAIL.paper}" style="background-color:${MAIL.paper};border:1px solid ${MAIL.border};border-left:4px solid ${MAIL.action};">
            <tr><td style="padding:12px 14px;">
              <p style="margin:0 0 4px;font-size:12px;color:${MAIL.muted};">Team registration ID</p>
              <p style="margin:0;font-family:Consolas,'Courier New',monospace;font-weight:bold;font-size:22px;line-height:1.2;color:${MAIL.ink};overflow-wrap:anywhere;">${escapeHtml(params.teamCode)}</p>
              ${slot ? `<p style="margin:8px 0 0;font-size:14px;font-weight:bold;color:${message.accent};">${escapeHtml(slot)}</p>` : ''}
            </td></tr>
          </table>
        </td></tr>`
        }
        ${!checkIn ? `<tr><td class="mail-pad" style="padding:0 24px 22px;">${renderEmailButton(trackUrl, message.action)}</td></tr>` : ''}
        ${!slot ? renderEmailDetails(free ? 'Registration details' : 'Payment and meal details', registrationDetails) : ''}
        <tr><td class="mail-pad" bgcolor="${MAIL.paper}" style="padding:13px 24px;background-color:${MAIL.paper};border-top:1px solid ${MAIL.border};font-size:12px;line-height:1.5;color:${MAIL.muted};">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td valign="middle" style="font-size:12px;line-height:1.5;color:${MAIL.muted};">
              <p style="margin:0;"><strong style="color:${MAIL.ink};">TechHack Organizing Desk</strong><br>${ACADEMY_NAME}</p>
              ${replyToEmail ? `<p style="margin:4px 0 0;"><a href="mailto:${escapeHtml(replyToEmail)}" style="color:${MAIL.action};">${escapeHtml(replyToEmail)}</a></p>` : ''}
            </td>
            ${includeBranding ? `<td width="45" valign="middle" align="right"><img src="cid:${EMAIL_WHEEL.cid}" width="36" alt="" style="display:block;width:36px;height:auto;"></td>` : ''}
          </tr></table>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    'Srusti Academy × eSSPL',
    EVENT_BRAND,
    '',
    greeting,
    ...(!slot ? [message.title] : []),
    message.message,
    ...(message.reason ? [`Review note: ${message.reason}`] : []),
    '',
    `Team registration ID: ${params.teamCode}`,
    ...(slot ? [slot] : []),
    '',
    'Event details',
    ...logistics.map(([label, value]) => `${label}: ${value}`),
    ...(directionsUrl ? [`Get campus directions: ${directionsUrl}`] : []),
    ...(checkIn ? ['', checkInInstructions(checkIn)] : []),
    '',
    `${checkIn ? 'Open pass and download QR' : message.action}: ${trackUrl}`,
    ...(!slot ? ['', ...registrationDetails.map(([label, value]) => `${label}: ${value}`)] : []),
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

  try {
    const [checkIn, attachments] = await Promise.all([
      createCheckInQr(params, appUrl),
      loadRegistrationEmailBranding(),
    ]);
    const { subject, html, text } = buildTeamConfirmationEmail(params, appUrl, checkIn?.contents, attachments.length > 0);
    if (checkIn) {
      attachments.push({
        filename: 'techhack-team-check-in.png',
        content: checkIn.png,
        contentType: 'image/png',
        cid: CHECK_IN_QR_CID,
      });
    }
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
