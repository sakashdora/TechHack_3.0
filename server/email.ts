import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import nodemailer from 'nodemailer';
import type { Attachment } from 'nodemailer/lib/mailer/index.js';
import { renderBrandedQr } from './qrPass.js';
import { ACADEMY_MAP_URL, ACADEMY_NAME, DEFAULT_VENUE, EVENT_BRAND } from '../src/lib/academy.js';
import { confirmedSeat, isWaitlistSlot } from '../src/lib/checkIn.js';
import type { Announcement } from '../src/lib/announcements.js';
import { CONTACT_EMAIL, WHATSAPP_GROUP_URL } from '../src/lib/eventInfo.js';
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
  teamCopyEmails?: string[];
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
  whatsappJoined?: boolean;
}

const WHATSAPP_NOTE = 'All official updates are shared there. After joining, open Track Status and confirm it to complete your registration.';
const CHECK_IN_QR_CID = 'techhack-team-check-in';
const QR_LOGO_FILENAME = 'techhack-logo.png';
const EMAIL_HERO = { filename: 'odisha-temples.jpg', cid: 'techhack-email-hero', contentType: 'image/jpeg' };
const EMAIL_WHEEL = { filename: 'konark-wheel.png', cid: 'techhack-email-wheel', contentType: 'image/png' };
const EMAIL_WHEEL_MOTION = { ...EMAIL_WHEEL, filename: 'konark-wheel-motion.gif', contentType: 'image/gif' };
const WHATSAPP_ICON = { filename: 'whatsapp.png', cid: 'techhack-whatsapp', contentType: 'image/png' };
const LINK_QR_CID = 'techhack-email-link-qr';
type CheckInQrContents = 'roster' | 'status';
type EmailPassContents = CheckInQrContents | 'arrival';

function readEmailImage(filename: string): Promise<Buffer> {
  return readFile(resolve('public/email', filename)).catch(() => readFile(resolve('dist/email', filename)));
}

export async function loadRegistrationEmailBranding(animateWheel = false): Promise<Attachment[]> {
  try {
    const attach = async (image: typeof EMAIL_WHEEL) => ({
      ...image,
      content: await readEmailImage(image.filename),
    });
    return await Promise.all([
      attach(EMAIL_HERO),
      animateWheel ? attach(EMAIL_WHEEL_MOTION).catch(() => attach(EMAIL_WHEEL)) : attach(EMAIL_WHEEL),
    ]);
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
    member.wantsLunch ? (member.dietType === 'VEG' ? 'Veg lunch' : 'Non-veg lunch') : '',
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
    `Roster (name | Role | Student ID | College | Program${params.members.some((member) => member.wantsLunch) ? ' | Lunch' : ''})`,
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

function checkInInstructions(contents: EmailPassContents): string {
  if (contents === 'arrival') return 'Show this QR to an admin or volunteer at the campus check-in desk. Your team can check in once it has a confirmed slot.';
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

function renderLinkQr(url: string, label: string) {
  return `<tr><td class="mail-pad" style="padding:0 24px 22px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #d7e4f2;border-radius:8px;">
      <tr><td align="center" bgcolor="#ffffff" style="padding:12px;color:#103668;">
        <a href="${escapeHtml(url)}"><img src="cid:${LINK_QR_CID}" width="144" height="144" alt="" style="display:block;margin:0 auto;"></a>
        <a href="${escapeHtml(url)}" style="color:#103668;font-size:13px;line-height:1.5;font-weight:bold;">${escapeHtml(label)}</a>
      </td></tr>
    </table>
  </td></tr>`;
}

async function linkQrAttachment(url: string): Promise<Attachment> {
  return { filename: 'techhack-link-qr.png', cid: LINK_QR_CID, contentType: 'image/png', content: await renderBrandedQr(url, 'H') };
}

async function loadWhatsAppIcon(): Promise<Attachment | null> {
  const content = await readEmailImage(WHATSAPP_ICON.filename).catch(() => null);
  return content ? { ...WHATSAPP_ICON, content } : null;
}

function renderWhatsAppCard(note: string, includeIcon: boolean, registration = false) {
  const groupUrl = escapeHtml(WHATSAPP_GROUP_URL);
  const colors = registration
    ? { panel: '#104b35', border: '#104b35', heading: '#ffffff', body: '#e1f4e9', button: '#dff9e8', buttonText: '#104b35' }
    : { panel: '#eef8f2', border: '#cbe5d5', heading: '#154f35', body: '#355547', button: '#146342', buttonText: '#ffffff' };
  const iconSize = registration ? 72 : 60;
  return `
    <tr><td class="mail-pad" style="padding:0 24px 22px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${colors.panel}" style="background-color:${colors.panel};border:1px solid ${colors.border};border-radius:12px;">
        <tr><td align="center" style="padding:${registration ? '24px 20px' : '18px 16px 20px'};">
          ${includeIcon ? `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 12px;">
            <tr><td align="center" style="${registration ? 'padding:6px;border:2px solid #a4dfbb;border-radius:50%;' : ''}">
              <a href="${groupUrl}" aria-label="Join WhatsApp group"><img src="cid:${WHATSAPP_ICON.cid}" alt="WhatsApp" width="${iconSize}" height="${iconSize}" style="display:block;"></a>
            </td></tr>
          </table>` : ''}
          <h2 style="clear:both;margin:0 0 6px;font-size:${registration ? 23 : 18}px;line-height:1.3;color:${colors.heading};">${registration ? 'Official WhatsApp group' : 'Stay in the loop on WhatsApp'}</h2>
          <p style="margin:0 0 15px;font-size:14px;line-height:1.55;color:${colors.body};">${escapeHtml(note)}</p>
          <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0">
            <tr><td bgcolor="${colors.button}" style="background-color:${colors.button};border-radius:8px;">
              <a href="${groupUrl}" style="display:inline-block;padding:13px 22px;color:${colors.buttonText};font-size:${registration ? 16 : 14}px;line-height:1.4;font-weight:bold;text-decoration:none;">Join WhatsApp group</a>
            </td></tr>
          </table>
        </td></tr>
      </table>
    </td></tr>`;
}

export function createArrivalPassQr(teamCode: string) {
  return renderBrandedQr(teamCode, 'H');
}

function renderCheckInPass(contents: EmailPassContents, trackUrl: string, teamCode: string) {
  const arrival = contents === 'arrival';
  return `
    <tr><td class="mail-pad" style="padding:0 24px 22px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${MAIL.border};border-radius:12px;">
        <tr><td align="center" bgcolor="#ffffff" style="padding:16px 12px 18px;">
          ${arrival ? '<p style="margin:0 0 6px;color:#20568c;font-size:12px;line-height:1.4;font-weight:bold;letter-spacing:0.07em;text-transform:uppercase;">Volunteer scan on arrival</p>' : ''}
          <h2 style="margin:0 0 4px;font-size:18px;line-height:1.3;color:#102f59;">${arrival ? 'Campus check-in pass' : 'Team check-in pass'}</h2>
          ${arrival ? `<p style="margin:0;font-family:Consolas,'Courier New',monospace;font-size:14px;font-weight:bold;color:#20568c;">${escapeHtml(teamCode)}</p>` : ''}
          <img src="cid:${CHECK_IN_QR_CID}" width="${arrival ? 240 : 288}" alt="Check-in QR for ${escapeHtml(teamCode)}" style="display:block;max-width:100%;height:auto;margin:0 auto;color:${MAIL.ink};">
          <p style="margin:8px 0 12px;font-size:13px;line-height:1.5;color:${MAIL.muted};">${checkInInstructions(contents)}</p>
          ${renderEmailButton(trackUrl, arrival ? 'Check team status' : 'Open pass & download QR')}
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

/** Header, footer and page frame shared by every TechHack email. */
function renderEmailShell(
  preheader: string, body: string, includeBranding: boolean,
  { registration = false, arrivalPass = false } = {}
) {
  const replyToEmail = (process.env.SMTP_REPLY_TO || '').trim() || CONTACT_EMAIL;
  return `<!doctype html>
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
  <div style="display:none;max-height:0;max-width:0;overflow:hidden;mso-hide:all;">${preheader}</div>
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
${body}        <tr><td class="mail-pad" bgcolor="#102f59" style="padding:19px 24px;background-color:#102f59;border-top:3px solid #367bd2;color:#dceaff;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td valign="middle" style="font-size:13px;line-height:1.55;color:#dceaff;">
              <p style="margin:0 0 4px;color:#ffffff;font-size:15px;"><strong>TechHack Organizing Desk</strong></p>
              <p style="margin:0;">Department of MCA<br>${ACADEMY_NAME}</p>
              ${arrivalPass ? '<p style="margin:8px 0 0;color:#eef5ff;"><strong>On arrival</strong><br>Have your team QR ready and bring your original college photo IDs.</p>' : ''}
              <p style="margin:8px 0 0;"><a href="mailto:${escapeHtml(replyToEmail)}" style="color:#d5e8ff;">Email the organisers</a>
                &nbsp;·&nbsp; <a href="${ACADEMY_MAP_URL}" style="color:#d5e8ff;">Campus directions</a></p>
            </td>
            ${includeBranding && !registration ? `<td width="45" valign="middle" align="right"><img src="cid:${EMAIL_WHEEL.cid}" width="36" alt="" style="display:block;width:36px;height:auto;"></td>` : ''}
          </tr></table>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function buildTeamConfirmationEmail(
  params: TeamConfirmationEmailParams,
  appUrl: string,
  qrContents?: CheckInQrContents,
  includeBranding = true,
  includeWhatsAppIcon = includeBranding
) {
  const slot = confirmedSeat(params);
  const checkIn = confirmationPassContents(params, qrContents);
  const message = registrationMessage(params, slot);
  const subject = `${EVENT_BRAND} — ${message.title} — ${params.teamCode}`;
  const trackUrl = statusUrl(params, appUrl);
  const replyToEmail = (process.env.SMTP_REPLY_TO || '').trim() || CONTACT_EMAIL;
  const directionsUrl = (!params.venueLabel || params.venueLabel === DEFAULT_VENUE) ? ACADEMY_MAP_URL : undefined;
  const mealSummary = `${params.lunchCount} (${params.vegCount} veg · ${params.nonVegCount} non-veg)`;
  const free = isFreeTeam(params);
  const askToJoin = !params.whatsappJoined && (params.status === 'pending' || params.status === 'verified');
  const logistics = eventDetails(params, Boolean(slot));
  const greeting = `Hello, ${params.teamName}!`;
  const registrationDetails: [string, string][] = free
    ? [['Registration fee', 'Free']]
    : [
        ['Submitted fee', `₹${params.totalFee.toLocaleString('en-IN')}`],
        ['UPI reference (UTR)', params.utrNumber || '—'],
      ];
  if (params.lunchCount > 0) registrationDetails.push(['Optional meals', mealSummary]);

  const html = renderEmailShell(
    `${message.title}${checkIn ? ' · Your campus check-in QR is inside.' : ' · Check your registration details.'}`,
    `        <tr><td class="mail-pad" style="padding:26px 24px 17px;">
          <p style="margin:0 0 6px;color:${message.accent};font-size:12px;font-weight:bold;line-height:1.4;letter-spacing:0.07em;text-transform:uppercase;">${message.status}</p>
          <h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.16;color:${MAIL.ink};">${message.title}</h1>
          <p style="margin:0 0 4px;font-size:15px;line-height:1.55;color:${MAIL.ink};font-weight:bold;overflow-wrap:anywhere;">${escapeHtml(greeting)}</p>
          <p style="margin:0;font-size:15px;line-height:1.6;color:${MAIL.muted};">${message.message}</p>
          ${message.reason ? `<p style="margin:14px 0 0;padding:10px 12px;background-color:#fef2f2;border-left:3px solid ${message.accent};font-size:14px;line-height:1.5;"><strong>Review note</strong><br>${escapeHtml(message.reason)}</p>` : ''}
        </td></tr>
        <tr><td class="mail-pad" style="padding:0 24px 22px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${MAIL.paper}" style="background-color:${MAIL.paper};border:1px solid ${MAIL.border};border-left:4px solid ${MAIL.action};border-radius:8px;">
            <tr>
              <td valign="middle" style="padding:15px 14px;">
                <p style="margin:0 0 4px;font-size:12px;color:${MAIL.muted};">Team registration ID</p>
                <p style="margin:0;font-family:Consolas,'Courier New',monospace;font-weight:bold;font-size:22px;line-height:1.2;color:${MAIL.ink};overflow-wrap:anywhere;">${escapeHtml(params.teamCode)}</p>
                ${slot ? `<p style="margin:8px 0 0;font-size:14px;font-weight:bold;color:${message.accent};">${escapeHtml(slot)}</p>` : ''}
              </td>
              ${includeBranding ? `<td width="64" valign="middle" style="padding:8px 12px 8px 0;"><img src="cid:${EMAIL_WHEEL.cid}" width="58" height="58" alt="" style="display:block;width:58px;height:58px;"></td>` : ''}
            </tr>
          </table>
        </td></tr>
        ${askToJoin ? renderWhatsAppCard('Team leader, join for official updates, then confirm in Track Status.', includeWhatsAppIcon, true) : ''}
        ${!checkIn || checkIn === 'arrival' ? `<tr><td class="mail-pad" style="padding:0 24px 22px;">${renderEmailButton(trackUrl, message.action)}
          <p style="margin:8px 0 0;font-size:13px;line-height:1.5;color:${MAIL.muted};">Use this Team ID and your team leader’s registered mobile number.</p>
        </td></tr>` : ''}
        ${renderEmailDetails('Event details', logistics, directionsUrl)}
        ${!slot ? renderEmailDetails(free ? 'Registration details' : 'Payment details', registrationDetails) : ''}
        ${checkIn ? renderCheckInPass(checkIn, trackUrl, params.teamCode) : renderLinkQr(trackUrl, 'Scan to open Track Status')}
`,
    includeBranding,
    { registration: true, arrivalPass: checkIn === 'arrival' }
  );

  const text = [
    'Srusti Academy × eSSPL',
    EVENT_BRAND,
    '',
    greeting,
    message.title,
    message.message,
    ...(message.reason ? [`Review note: ${message.reason}`] : []),
    '',
    `Team registration ID: ${params.teamCode}`,
    ...(slot ? [slot] : []),
    '',
    ...(askToJoin ? [`Team leader: join the official WhatsApp group: ${WHATSAPP_GROUP_URL}`, WHATSAPP_NOTE, ''] : []),
    ...(!checkIn || checkIn === 'arrival' ? [`${message.action}: ${trackUrl}`, 'Use this Team ID and your team leader’s registered mobile number.', ''] : []),
    'Event details',
    ...logistics.map(([label, value]) => `${label}: ${value}`),
    ...(directionsUrl ? [`Get campus directions: ${directionsUrl}`] : []),
    ...(checkIn ? ['', checkInInstructions(checkIn)] : []),
    ...(checkIn === 'arrival' ? ['Bring your original college photo IDs.'] : []),
    '',
    ...(checkIn && checkIn !== 'arrival' ? [`Open pass and download QR: ${trackUrl}`] : []),
    ...(!slot ? ['', ...registrationDetails.map(([label, value]) => `${label}: ${value}`)] : []),
    '',
    `${EVENT_BRAND} Organizing Desk`,
    ACADEMY_NAME,
    ...(replyToEmail ? [`Email: ${replyToEmail}`] : []),
  ].join('\n');

  return { subject, html, text };
}

function confirmationPassContents(
  params: TeamConfirmationEmailParams, qrContents?: CheckInQrContents
): EmailPassContents | undefined {
  if (qrContents && confirmedSeat(params) && params.members?.length) return qrContents;
  if (params.status === 'pending' || params.status === 'verified') return 'arrival';
}

export function buildAnnouncementEmail(
  announcement: Pick<Announcement, 'title' | 'message'>,
  appUrl: string,
  teamCode: string,
  includeBranding = true
) {
  const trackUrl = `${appUrl}/track?code=${encodeURIComponent(teamCode)}`;
  const paragraphs = announcement.message
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:${MAIL.ink};overflow-wrap:anywhere;">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
  const html = renderEmailShell(
    escapeHtml(announcement.title),
    `<tr><td class="mail-pad" style="padding:20px 24px 8px;">
          <p style="margin:0 0 6px;font-size:13px;font-weight:bold;color:${MAIL.action};">Announcement for team ${escapeHtml(teamCode)}</p>
          <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;color:${MAIL.ink};overflow-wrap:anywhere;">${escapeHtml(announcement.title)}</h1>
          ${paragraphs}
        </td></tr>
        <tr><td class="mail-pad" style="padding:0 24px 22px;">${renderEmailButton(trackUrl, 'Open Track Status')}</td></tr>
        ${renderLinkQr(trackUrl, 'Scan to open Track Status')}
`,
    includeBranding
  );
  const text = [EVENT_BRAND, '', announcement.title, '', announcement.message, '', `Team: ${teamCode}`, `Track Status: ${trackUrl}`, '', 'TechHack Organizing Desk', ACADEMY_NAME].join('\n');
  return { subject: `${EVENT_BRAND}: ${announcement.title}`, html, text };
}

const statementPdfUrl = (appUrl: string) => `${appUrl}/docs/srusti-techhack-3-problem-statements.pdf`;

export function buildStatementReleaseEmail(
  appUrl: string, teamCode: string, includeBranding = true, includeWhatsAppIcon = includeBranding
) {
  const url = statementPdfUrl(appUrl);
  const title = 'The problem statements are live';
  const detail = 'Read the full GenBridge and HeritagePulse briefs for the challenge requirements, judging criteria, and what to bring to your live demo.';
  return {
    subject: `${EVENT_BRAND} — ${title}`,
    html: renderEmailShell(title, `
      <tr><td class="mail-pad" style="padding:26px 24px 22px;">
        <p style="margin:0 0 6px;color:#20568c;font-size:12px;letter-spacing:0.07em;text-transform:uppercase;font-weight:bold;">Problem statement reveal</p>
        <h1 style="margin:0 0 12px;color:#102f59;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.16;">${title}</h1>
        <p style="margin:0 0 16px;color:${MAIL.muted};font-size:15px;line-height:1.6;">${detail}</p>
        ${renderEmailButton(url, 'Open the full briefs (PDF)')}
        <p style="margin:14px 0 0;font-size:14px;line-height:1.5;">
          <a href="${escapeHtml(appUrl)}/events/genbridge" style="color:#20568c;">GenBridge</a>
          &nbsp;·&nbsp; <a href="${escapeHtml(appUrl)}/events/heritagepulse" style="color:#20568c;">HeritagePulse</a>
        </p>
      </td></tr>
      ${renderCheckInPass('arrival', `${appUrl}/track?code=${encodeURIComponent(teamCode)}`, teamCode)}
      ${renderWhatsAppCard('Get official event updates and workshop reminders in the TechHack group.', includeWhatsAppIcon)}
    `, includeBranding, { arrivalPass: true }),
    text: [EVENT_BRAND, title, '', detail, '', `Open the full briefs (PDF): ${url}`,
      `GenBridge: ${appUrl}/events/genbridge`, `HeritagePulse: ${appUrl}/events/heritagepulse`,
      '', `Campus check-in pass for ${teamCode}`, checkInInstructions('arrival'), 'Bring your original college photo IDs.',
      `Check team status: ${appUrl}/track?code=${encodeURIComponent(teamCode)}`,
      `Join WhatsApp group: ${WHATSAPP_GROUP_URL}`,
      '', 'TechHack Organizing Desk', ACADEMY_NAME, CONTACT_EMAIL].join('\n'),
  };
}

/** The preview is shown in a browser, where the attached images are read from the website instead. */
export async function previewAnnouncementEmail(announcement: Pick<Announcement, 'title' | 'message'>, teamCode: string) {
  const appUrl = resolveAppUrl();
  const { subject, html } = buildAnnouncementEmail(announcement, appUrl, teamCode);
  const qr = await linkQrAttachment(`${appUrl}/track?code=${encodeURIComponent(teamCode)}`);
  return {
    subject,
    from: resolveSmtpFrom(),
    html: [EMAIL_HERO, EMAIL_WHEEL].reduce((h, img) => h.replaceAll(`cid:${img.cid}`, `/email/${img.filename}`), html)
      .replace(`cid:${LINK_QR_CID}`, `data:image/png;base64,${(qr.content as Buffer).toString('base64')}`),
  };
}

export async function sendAnnouncementEmail(
  announcement: Pick<Announcement, 'title' | 'message'>,
  to: { email: string; teamCode: string }
): Promise<{ sent: boolean; error?: string }> {
  if (!isSmtpConfigured()) return { sent: false, error: 'SMTP is not configured.' };
  try {
    const appUrl = resolveAppUrl();
    const attachments = await loadRegistrationEmailBranding(true);
    const { subject, html, text } = buildAnnouncementEmail(announcement, appUrl, to.teamCode, attachments.length > 0);
    attachments.push(await linkQrAttachment(`${appUrl}/track?code=${encodeURIComponent(to.teamCode)}`));
    const replyTo = (process.env.SMTP_REPLY_TO || '').trim() || undefined;
    await createTransporter().sendMail({
      from: resolveSmtpFrom(),
      ...(replyTo ? { replyTo } : {}),
      headers: { 'Auto-Submitted': 'auto-generated', 'X-Auto-Response-Suppress': 'All', Precedence: 'bulk' },
      to: { name: '', address: to.email }, subject, html, text, attachments,
    });
    return { sent: true };
  } catch (err) {
    return { sent: false, error: err instanceof Error ? err.message : 'SMTP delivery failed' };
  }
}

export async function sendStatementReleaseToTeam(teamCode: string, emails: string[]): Promise<Set<string>> {
  if (!isSmtpConfigured()) return new Set();
  const appUrl = resolveAppUrl();
  const [attachments, whatsappIcon] = await Promise.all([loadRegistrationEmailBranding(true), loadWhatsAppIcon()]);
  const { subject, html, text } = buildStatementReleaseEmail(appUrl, teamCode, attachments.length > 0, Boolean(whatsappIcon));
  if (whatsappIcon) attachments.push(whatsappIcon);
  attachments.push(await arrivalPassAttachment(teamCode));
  const info = await createTransporter().sendMail({
    from: resolveSmtpFrom(),
    replyTo: (process.env.SMTP_REPLY_TO || '').trim() || CONTACT_EMAIL,
    to: 'undisclosed-recipients:;',
    bcc: emails.map((address) => ({ name: '', address })),
    headers: { 'Auto-Submitted': 'auto-generated', 'X-Auto-Response-Suppress': 'All', Precedence: 'bulk' },
    subject, html, text, attachments,
  });
  const accepted: string[] = info.accepted;
  return new Set(accepted.map((address) => address.toLowerCase()));
}

async function arrivalPassAttachment(teamCode: string): Promise<Attachment> {
  return { filename: `${teamCode}-check-in.png`, content: await createArrivalPassQr(teamCode), contentType: 'image/png', cid: CHECK_IN_QR_CID };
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
    const hasArrivalPass = confirmationPassContents(params) === 'arrival';
    const [attachments, whatsappIcon] = await Promise.all([loadRegistrationEmailBranding(true), loadWhatsAppIcon()]);
    const { subject, html, text } = buildTeamConfirmationEmail(params, appUrl, undefined, attachments.length > 0, Boolean(whatsappIcon));
    if (html.includes(`cid:${WHATSAPP_ICON.cid}`) && whatsappIcon) attachments.push(whatsappIcon);
    attachments.push(await (hasArrivalPass ? arrivalPassAttachment(params.teamCode) : linkQrAttachment(statusUrl(params, appUrl))));
    const transporter = createTransporter();
    const replyTo = (process.env.SMTP_REPLY_TO || '').trim() || CONTACT_EMAIL;
    const info = await transporter.sendMail({
      from: resolveSmtpFrom(),
      ...(replyTo ? { replyTo } : {}),
      headers: {
        'Auto-Submitted': 'auto-generated',
        'X-Auto-Response-Suppress': 'All',
        Precedence: 'bulk',
      },
      to: { name: '', address: params.toEmail },
      bcc: params.teamCopyEmails?.map((address) => ({ name: '', address })),
      subject,
      html,
      text,
      attachments,
    });
    if (info.rejected?.length) {
      return { sent: false, mode: 'smtp', error: 'The mail server rejected one or more team recipients.' };
    }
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
