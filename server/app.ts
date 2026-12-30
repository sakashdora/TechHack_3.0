import { validateParticipantProfiles } from '../src/lib/participantProfile.js';
import { validateRegistrationDetails } from '../src/lib/registrationDetails.js';
import 'dotenv/config';
import { timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { waitUntil } from '@vercel/functions';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { filterAdminRegistrations, type AdminFilters } from '../src/lib/adminFilters.js';
import { registrationDeadlinePassed, type CampusEvent } from '../src/lib/defaultEvents.js';
import { isValidEmail, type MemberInput } from '../src/lib/hackathonRules.js';
import { exportAdminPdf, exportAdminWorkbook } from './adminExports.js';
import { isCheckInSetupError, mountCheckInRoutes, signInVolunteer } from './checkIn.js';
import { createCheckInQr, isSmtpConfigured, previewAnnouncementEmail, resolveAppUrl, sendAnnouncementEmail, sendTeamConfirmationEmail } from './email.js';
import { ClientInputError, RegistrationFullError, clientErrorMessage } from './errors.js';
import { registrationEmailParams, scheduleConfirmation } from './notifications.js';
import {
  createAnnouncement,
  getStatementMode,
  listAnnouncements,
  listDeliveries,
  listPublicAnnouncements,
  notifyStatementRelease,
  parseAnnouncement,
  recipientsFor,
  sendAnnouncementBatch,
  setAnnouncementVisible,
  setStatementMode,
  systemReport,
} from './operations.js';
import { publicEvent } from './problemStatements.js';
import { rateLimit, removeExpiredRateLimits } from './rateLimit.js';
import { statementsReleased } from '../src/lib/statementRelease.js';
import {
  createExtensibleEvent,
  createRegistrationWithProof,
  decideRegistrationPayment,
  deleteRegistrations,
  getEventBySlug,
  getLocalAdminPasscode,
  getLocalQrFile,
  getProofFile,
  getRegistrationBundleById,
  getSupabaseAnonClient,
  getSupabaseServiceClient,
  isPostgresConfigured,
  isSupabaseConfigured,
  issueLocalAdminToken,
  listAdminDashboardData,
  listPublicEvents,
  lookupRegistrationStatus,
  recordEmailAudit,
  resubmitPaymentProof,
  saveOfficialQrImage,
  setWhatsappJoined,
  trackRegistration,
  updateEventConfig,
  verifyAdminToken,
} from './store.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 6, parts: 8, fieldSize: 128 * 1024 },
});

/** Visitors see a track as closed once its deadline day is over, whatever the manual switch says. */
function closeAfterDeadline(event: CampusEvent): CampusEvent {
  return event.isOpen && registrationDeadlinePassed(event) ? { ...event, isOpen: false } : event;
}

interface AdminRequest extends Request {
  admin?: { email: string; userId: string | null };
}

async function requireAdmin(req: AdminRequest, res: Response, next: NextFunction) {
  const headerToken = req.headers.authorization;
  const auth = await verifyAdminToken(headerToken).catch(() => ({ ok: false, email: '', userId: null }));
  if (!auth.ok) {
    return res.status(401).json({ error: 'Unauthorized. Valid Admin session required.' });
  }
  req.admin = { email: auth.email, userId: auth.userId };
  return next();
}

/**
 * Lets Vercel's edge answer public reads (?cdn=1) for a few seconds, so visitors do not wait for a function or the database.
 * Browsers still store nothing, and requests without the flag always reach the server.
 */
function allowEdgeCache(req: Request, res: Response) {
  if (req.query.cdn === '1') res.setHeader('Vercel-CDN-Cache-Control', 'max-age=15, stale-while-revalidate=60');
}

export function createApiApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback, linklocal, uniquelocal');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use((req, res, next) => {
    const started = performance.now();
    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      const duration = Math.round(performance.now() - started);
      res.setHeader('Server-Timing', 'api;dur=' + duration);
      if (req.method === 'POST') {
        console.info(
          JSON.stringify({
            operation: req.route?.path || 'request',
            durationMs: duration,
            status: res.statusCode,
          })
        );
      }
      return originalJson(body);
    }) as typeof res.json;
    next();
  });
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      timestamp: new Date().toISOString(),
      storage: isPostgresConfigured() ? 'postgres' : isSupabaseConfigured() ? 'supabase' : 'local',
    });
  });

  app.get('/api/cron/statement-release', async (req, res) => {
    const secret = process.env.CRON_SECRET;
    if (!secret) return res.sendStatus(503);
    const expected = Buffer.from('Bearer ' + secret);
    const supplied = Buffer.from(req.get('authorization') || '');
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return res.sendStatus(401);
    try {
      await removeExpiredRateLimits();
      return res.json({ ok: true, deliveries: await notifyStatementRelease(32_000) });
    } catch {
      console.error('[statement-release] Scheduled delivery failed.');
      return res.status(500).json({ error: 'Scheduled delivery failed.' });
    }
  });

  app.get('/api/events', async (req, res) => {
    try {
      const [events, mode] = await Promise.all([listPublicEvents(), getStatementMode()]);
      res.setHeader('Cache-Control', 'no-store');
      allowEdgeCache(req, res);
      res.json({ events: events.map((event) => closeAfterDeadline(publicEvent(event, Date.now(), mode))) });
    } catch (err) {
      const { code, message } = (err ?? {}) as { code?: string; message?: string };
      console.error('[events] could not load tracks:', code || '', message || 'unknown error');
      res.status(500).json({ error: 'Failed to load tracks' });
    }
  });

  app.get('/api/events/:slug', async (req, res) => {
    try {
      const [event, mode] = await Promise.all([getEventBySlug(req.params.slug), getStatementMode()]);
      if (!event) return res.status(404).json({ error: 'Track not found.' });
      res.setHeader('Cache-Control', 'no-store');
      return res.json({ event: closeAfterDeadline(publicEvent(event, Date.now(), mode)) });
    } catch {
      return res.status(500).json({ error: 'Failed to load track' });
    }
  });

  // The PDF is kept out of the public folder so it cannot be opened before the statements are released.
  app.get('/docs/srusti-techhack-3-problem-statements.pdf', async (_req, res) => {
    const released = await getStatementMode().then((mode) => statementsReleased(Date.now(), mode), () => false);
    if (!released) return res.redirect(302, '/#tracks');
    return res.sendFile(path.resolve('server/files/srusti-techhack-3-problem-statements.pdf'), { cacheControl: false });
  });

  app.get('/api/announcements', async (req, res) => {
    try {
      const announcements = await listPublicAnnouncements();
      allowEdgeCache(req, res);
      return res.json({ announcements });
    } catch {
      return res.status(500).json({ error: 'Announcements are unavailable right now.' });
    }
  });

  app.get('/api/public/qr/:fileName', async (req, res, next) => {
    try {
      const file = await getLocalQrFile(req.params.fileName);
      if (!file) return res.status(404).send('QR not found');
      res.setHeader('Content-Type', file.mime);
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.send(file.buffer);
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/registrations', rateLimit(20, 60_000, true), upload.single('screenshot'), async (req, res) => {
    try {
      // The screenshot is required only for paid tracks; createRegistrationWithProof enforces that.
      let rawPayload;
      try {
        rawPayload = typeof req.body.payload === 'string' ? JSON.parse(req.body.payload) : req.body;
      } catch {
        return res.status(400).json({ error: 'Invalid registration details.' });
      }
      if (!rawPayload || typeof rawPayload !== 'object') {
        return res.status(400).json({ error: 'Invalid registration details.' });
      }

      const detailErrors = {
        ...validateRegistrationDetails(rawPayload.details, true),
        ...validateParticipantProfiles(rawPayload.members),
      };
      if (Object.keys(detailErrors).length) return res.status(400).json({ error: Object.values(detailErrors)[0], errors: detailErrors });
      const members = (rawPayload.members || []) as MemberInput[];
      const bundle = await createRegistrationWithProof({
        eventSlug: String(rawPayload.eventSlug || ''),
        teamName: String(rawPayload.teamName || ''),
        projectTitle: typeof rawPayload.projectTitle === 'string' ? rawPayload.projectTitle : '',
        details: rawPayload.details,
        collegeName: String(rawPayload.collegeName || ''),
        leaderPhone: String(rawPayload.leaderPhone || ''),
        leaderEmail: String(rawPayload.leaderEmail || ''),
        members,
        eligibilityConfirmed: Boolean(rawPayload.eligibilityConfirmed),
        rulesConfirmed: rawPayload.rulesConfirmed === true,
        consentConfirmed: Boolean(rawPayload.consentConfirmed),
        utrNumber: String(rawPayload.utrNumber || ''),
        upiApp: String(rawPayload.upiApp || 'UPI'),
        fileBuffer: req.file?.buffer,
      });

      scheduleConfirmation(bundle);

      return res.status(201).json({
        registration: bundle.registration,
        event: publicEvent(bundle.event, Date.now(), await getStatementMode().catch(() => 'locked' as const)),
        members: bundle.members,
        emailDispatched: false,
        emailDelivery: 'background',
        emailNote: isSmtpConfigured()
          ? 'Registration saved. The confirmation email is on its way to your team. Keep your Team Registration ID safe.'
          : 'Registration saved. Keep your Team Registration ID safe and use Track Status for updates.',
      });
    } catch (err) {
      const message = clientErrorMessage(err, 'Registration submission failed.');
      return res.status(err instanceof RegistrationFullError ? 409 : 400).json({ error: message });
    }
  });

  app.post('/api/registrations/track', rateLimit(30, 60_000, true), async (req, res) => {
    try {
      const teamCode = String(req.body.teamCode || '').trim();
      const leaderPhone = String(req.body.leaderPhone || '').trim();
      if (!teamCode || !leaderPhone) {
        const matches = await lookupRegistrationStatus(teamCode, leaderPhone);
        if (!matches.length) {
          return res.status(404).json({ error: 'No matching registration found. Check the identifier and try again.' });
        }
        return res.json({ matches, detailsVerified: false });
      }
      const bundle = await trackRegistration(teamCode, leaderPhone);
      if (!bundle) {
        return res.status(404).json({
          error: 'No matching registration found. Verify your Team ID and 10-digit Team Leader Phone.',
        });
      }
      const latestProof = bundle.proofs[0];
      return res.json({
        detailsVerified: true,
        registration: bundle.registration,
        event: {
          title: bundle.event.title,
          trackTitle: bundle.event.trackTitle,
          slug: bundle.event.slug,
          venueLabel: bundle.event.venueLabel,
          eventDateLabel: bundle.event.eventDateLabel,
          qrImageUrl: bundle.event.qrImageUrl,
          upiVpa: bundle.event.upiVpa,
          upiPayeeName: bundle.event.upiPayeeName,
        },
        members: bundle.members.map((m) => ({
          slotRole: m.slotRole,
          fullName: m.fullName,
          memberRole: m.memberRole,
          participantId: m.participantId,
          academicLevel: m.academicLevel,
          collegeOverride: m.collegeOverride,
          wantsLunch: m.wantsLunch,
          dietType: m.dietType,
        })),
        latestProof: latestProof
          ? {
              utrNumber: latestProof.utrNumber,
              upiApp: latestProof.upiApp,
              paidAmount: latestProof.paidAmount,
              reviewStatus: latestProof.reviewStatus,
              rejectionReason: latestProof.rejectionReason,
              createdAt: latestProof.createdAt,
            }
          : null,
      });
    } catch (err) {
      const message = clientErrorMessage(err, 'Lookup failed. Please try again.');
      return res.status(err instanceof ClientInputError ? 400 : 500).json({ error: message });
    }
  });

  // WhatsApp has no API to verify group members, so the leader confirms here and organisers can correct it.
  app.post('/api/registrations/whatsapp-joined', rateLimit(15, 60_000, true), async (req, res) => {
    try {
      const { teamCode, leaderPhone } = req.body ?? {};
      const bundle =
        typeof teamCode === 'string' && typeof leaderPhone === 'string'
          ? await trackRegistration(teamCode, leaderPhone)
          : null;
      const registration = bundle && (await setWhatsappJoined(bundle.registration.id, true));
      if (!registration) return res.status(404).json({ error: 'No matching registration found.' });
      return res.json({ ok: true, whatsappJoinedAt: registration.details?.whatsappJoinedAt });
    } catch {
      return res.status(500).json({ error: 'Could not save your confirmation. Please try again.' });
    }
  });

  app.post('/api/registrations/reupload', rateLimit(15, 60_000, true), upload.single('screenshot'), async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'New payment screenshot is required.' });
      const bundle = await resubmitPaymentProof({
        teamCode: String(req.body.teamCode || ''),
        leaderPhone: String(req.body.leaderPhone || ''),
        utrNumber: String(req.body.utrNumber || ''),
        upiApp: String(req.body.upiApp || 'UPI'),
        fileBuffer: req.file.buffer,
      });
      return res.json({ ok: true, registration: bundle.registration });
    } catch (err) {
      const message = clientErrorMessage(err, 'Re-upload failed.');
      return res.status(400).json({ error: message });
    }
  });

  app.post('/api/registrations/check-in-pass', rateLimit(15, 60_000, true), async (req, res) => {
    try {
      const { teamCode, leaderPhone } = req.body ?? {};
      const bundle =
        typeof teamCode === 'string' && typeof leaderPhone === 'string'
          ? await trackRegistration(teamCode, leaderPhone)
          : null;
      if (bundle && !bundle.registration.details?.whatsappJoinedAt) {
        return res.status(403).json({ error: 'Join the official WhatsApp group and confirm it to open your check-in pass.' });
      }
      const qr = bundle && (await createCheckInQr(registrationEmailParams(bundle), resolveAppUrl()));
      if (!qr) {
        return res.status(404).json({
          error: 'No confirmed check-in pass found. Verify your Team ID and team leader phone number.',
        });
      }
      return res.attachment(`${bundle.registration.teamCode}-check-in.png`).type('png').send(qr.png);
    } catch {
      return res.status(500).json({ error: 'Unable to prepare the check-in QR. Please try again.' });
    }
  });

  app.post('/api/admin/login', rateLimit(20, 60_000, true), async (req, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (email.length > 254 || !password || password.length > 256) {
        return res.status(401).json({ error: 'Invalid credentials.' });
      }

      const volunteer = await signInVolunteer(email, password);
      if (volunteer) {
        if (!volunteer.token) return res.status(401).json({ error: 'Invalid credentials.' });
        return res.json({ token: volunteer.token, email, role: 'volunteer' });
      }

      if (!isSupabaseConfigured()) {
        if (process.env.VERCEL && !isPostgresConfigured()) return res.status(503).json({ error: 'Administrator login is not configured.' });
        const expected = getLocalAdminPasscode();
        if (!expected) return res.status(503).json({ error: 'Administrator login is not configured.' });
        const adminId = process.env.ADMIN_LOGIN_ID?.trim().toLowerCase();
        const supplied = Buffer.from(password);
        const expectedBytes = Buffer.from(expected);
        if ((adminId && email !== adminId) || supplied.length !== expectedBytes.length || !timingSafeEqual(supplied, expectedBytes)) {
          return res.status(401).json({ error: 'Invalid credentials.' });
        }
        const adminEmail = adminId || email || 'admin@samt.local';
        return res.json({ token: issueLocalAdminToken(adminEmail), email: adminEmail, role: 'admin' });
      }

      const anon = getSupabaseAnonClient();
      const svc = getSupabaseServiceClient();
      if (!anon || !svc) {
        return res.status(503).json({ error: 'Sign-in is temporarily unavailable. Please try again.' });
      }
      const { data, error } = await anon.auth.signInWithPassword({ email, password });
      if (error || !data.session || !data.user) {
        return res.status(401).json({ error: 'Invalid credentials.' });
      }
      const { data: allowRow } = await svc
        .from('admin_users')
        .select('email, role')
        .eq('user_id', data.user.id)
        .maybeSingle();

      if (!allowRow) return res.status(403).json({ error: 'This account is not an administrator.' });

      return res.json({ token: data.session.access_token, email: String(allowRow.email), role: 'admin' });
    } catch (err) {
      if (isCheckInSetupError(err)) {
        return res.status(503).json({
          error: 'Volunteer sign-in is unavailable. Ask the event administrator to finish check-in setup.',
        });
      }
      return res.status(500).json({ error: 'Login failed.' });
    }
  });

  mountCheckInRoutes(app, requireAdmin, rateLimit(30, 60_000));

  app.get('/api/admin/overview', requireAdmin, async (_req: AdminRequest, res) => {
    try {
      const data = await listAdminDashboardData();
      res.json({ ...data, smtpConfigured: isSmtpConfigured() });
    } catch {
      res.status(500).json({ error: 'Failed to load admin overview.' });
    }
  });

  app.post('/api/admin/export/:format', requireAdmin, rateLimit(10, 60_000), async (req, res) => {
    if (!['xlsx', 'pdf'].includes(req.params.format)) return res.status(400).json({ error: 'Choose Excel or PDF.' });
    const filters: AdminFilters = {};
    for (const key of ['search', 'event', 'status', 'lunch', 'whatsapp', 'from', 'to', 'sort'] as const) {
      if (typeof req.body?.[key] === 'string') filters[key] = req.body[key].slice(0, 200);
    }
    if (filters.from && filters.to && filters.from > filters.to) {
      return res.status(400).json({ error: 'Start date must be before end date.' });
    }
    try {
      const data = await listAdminDashboardData();
      const bundles = filterAdminRegistrations(data.bundles, filters);
      const format = req.params.format;
      const bytes = format === 'xlsx' ? await exportAdminWorkbook(bundles) : await exportAdminPdf(bundles);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Disposition', `attachment; filename="techhack-registrations.${format}"`);
      res.type(
        format === 'xlsx'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : 'application/pdf'
      );
      return res.send(bytes);
    } catch {
      return res.status(500).json({ error: 'Export failed. Please try again.' });
    }
  });

  app.get('/api/admin/proof-image/:proofId', requireAdmin, async (req, res) => {
    const file = await getProofFile(req.params.proofId).catch(() => null);
    if (!file) return res.status(404).send('Screenshot not found');
    res.setHeader('Content-Type', file.mime);
    res.setHeader('Cache-Control', 'private, max-age=3600, immutable');
    return res.send(file.buffer);
  });

  app.post('/api/admin/registrations/delete', requireAdmin, rateLimit(20, 60_000), async (req: AdminRequest, res) => {
    try {
      const result = await deleteRegistrations(req.body?.ids);
      console.info(JSON.stringify({ operation: 'admin-delete', deleted: result.deleted }));
      return res.json({ ok: true, deleted: result.deleted });
    } catch (err) {
      return res.status(400).json({ error: clientErrorMessage(err, 'Delete failed.') });
    }
  });

  app.post('/api/admin/registrations/:id/decision', requireAdmin, async (req: AdminRequest, res) => {
    try {
      const decision = req.body.decision as 'approve' | 'reject' | 'reupload_required';
      if (!['approve', 'reject', 'reupload_required'].includes(decision)) {
        return res.status(400).json({ error: 'Invalid decision type.' });
      }
      const bundle = await decideRegistrationPayment({
        registrationId: req.params.id,
        decision,
        reason: typeof req.body.reason === 'string' ? req.body.reason : undefined,
        actorEmail: req.admin!.email,
        actorId: req.admin!.userId,
      });

      return res.json({
        ok: true,
        registration: bundle.registration,
        proofs: bundle.proofs,
        emailSent: false,
        emailNote: 'Decision saved. The team can see the update in Track Status.',
      });
    } catch (err) {
      return res.status(400).json({ error: clientErrorMessage(err, 'Decision update failed.') });
    }
  });

  app.post('/api/admin/registrations/:id/whatsapp', requireAdmin, async (req, res) => {
    if (typeof req.body?.joined !== 'boolean') return res.status(400).json({ error: 'Choose joined or not joined.' });
    try {
      const registration = await setWhatsappJoined(req.params.id, req.body.joined);
      if (!registration) return res.status(404).json({ error: 'Registration not found.' });
      return res.json({ ok: true, registration });
    } catch {
      return res.status(500).json({ error: 'WhatsApp status was not saved. Please try again.' });
    }
  });

  app.post('/api/admin/registrations/:id/resend-email', requireAdmin, rateLimit(10, 60_000, true), async (req: AdminRequest, res) => {
    try {
      const bundle = await getRegistrationBundleById(req.params.id);
      if (!bundle) return res.status(404).json({ error: 'Registration not found.' });

      const emailRes = await sendTeamConfirmationEmail(registrationEmailParams(bundle));

      await recordEmailAudit(
        bundle.registration.id,
        emailRes.sent,
        emailRes.sent
          ? `Manual ${bundle.registration.status} notification resend by ${req.admin!.email}`
          : 'Manual resend failed',
        bundle.registration.status
      );

      return res.json({ ok: emailRes.sent, error: emailRes.sent ? undefined : 'The mail server could not send this message.' });
    } catch {
      return res.status(500).json({ error: 'Resend failed.' });
    }
  });

  /** Shared error handling for the organiser control routes. */
  const control =
    (fallback: string, handler: (req: AdminRequest) => Promise<unknown>) => async (req: AdminRequest, res: Response) => {
      try {
        return res.json(await handler(req));
      } catch (err) {
        if (!(err instanceof ClientInputError)) console.error('[admin]', fallback, err instanceof Error ? err.message : err);
        return res.status(err instanceof ClientInputError ? 400 : 500).json({ error: clientErrorMessage(err, fallback) });
      }
    };

  app.get('/api/admin/system-check', requireAdmin, rateLimit(40, 60_000), control('The system check could not run.', (req) =>
    systemReport(req.query.fresh === '1')
  ));
  app.post('/api/admin/statements', requireAdmin, control('The release setting was not saved.', async (req) => {
    const mode = await setStatementMode(req.body?.mode);
    const released = statementsReleased(Date.now(), mode);
    if (released) {
      waitUntil(notifyStatementRelease().catch(() => console.error('[statement-release] Background delivery failed.')));
    }
    return { mode, released };
  }));
  app.get('/api/admin/statements', requireAdmin, control('The release setting could not be read.', async () => {
    const mode = await getStatementMode();
    return { mode, released: statementsReleased(Date.now(), mode) };
  }));
  app.get('/api/admin/announcements', requireAdmin, control('Announcements could not be loaded.', async () => ({
    announcements: await listAnnouncements(),
  })));
  app.post('/api/admin/announcements/preview', requireAdmin, control('The preview could not be prepared.', async (req) => {
    const input = parseAnnouncement(req.body);
    const recipients = await recipientsFor(input);
    return { ...await previewAnnouncementEmail(input, recipients[0]?.teamCode || 'THGB-001'), recipients };
  }));
  app.post('/api/admin/announcements/test', requireAdmin, rateLimit(5, 60_000), control('The test email was not sent.', async (req) => {
    const email = String(req.body?.email || '').trim();
    if (!isValidEmail(email)) throw new ClientInputError('Enter a valid email address for the test.');
    const result = await sendAnnouncementEmail(parseAnnouncement(req.body), { email, teamCode: 'TEST-001' });
    if (!result.sent) throw new ClientInputError('The mail server could not send the test email.');
    return { ok: true };
  }));
  app.post('/api/admin/announcements', requireAdmin, rateLimit(10, 60_000), control('The announcement was not published.', async (req) => ({
    announcement: await createAnnouncement(parseAnnouncement(req.body), req.admin!.email),
  })));
  app.get('/api/admin/announcements/:id/deliveries', requireAdmin, control('Delivery details could not be loaded.', async (req) => ({
    deliveries: await listDeliveries(req.params.id),
  })));
  app.post('/api/admin/announcements/:id/send', requireAdmin, control('Sending stopped. Use Continue sending.', async (req) => ({
    announcement: await sendAnnouncementBatch(req.params.id, req.body?.retryFailed === true),
  })));
  app.patch('/api/admin/announcements/:id', requireAdmin, control('The announcement was not updated.', async (req) => {
    if (typeof req.body?.showOnSite !== 'boolean') throw new ClientInputError('Choose shown or hidden.');
    return { announcement: await setAnnouncementVisible(req.params.id, req.body.showOnSite) };
  }));

  app.post('/api/admin/events', requireAdmin, async (req, res) => {
    try {
      const evt = await createExtensibleEvent(req.body);
      res.status(201).json({ event: evt });
    } catch (err) {
      res.status(400).json({ error: clientErrorMessage(err, 'Failed to create track.') });
    }
  });

  app.patch('/api/admin/events/:id', requireAdmin, async (req, res) => {
    try {
      const evt = await updateEventConfig(req.params.id, req.body);
      res.json({ event: evt });
    } catch (err) {
      res.status(400).json({ error: clientErrorMessage(err, 'Failed to update track.') });
    }
  });

  app.post('/api/admin/events/:id/qr', requireAdmin, upload.single('qr'), async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'QR image file is required.' });
      const qrImageUrl = await saveOfficialQrImage(req.params.id, req.file.buffer);
      return res.json({ qrImageUrl });
    } catch (err) {
      return res.status(400).json({ error: clientErrorMessage(err, 'QR upload failed.') });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: `Upload error: ${err.message} (max 5 MB)` });
    }
    const invalidBody =
      err instanceof SyntaxError ||
      (typeof err === 'object' && err !== null && 'status' in err && [400, 413].includes(Number(err.status)));
    return res
      .status(invalidBody ? 400 : 500)
      .json({ error: invalidBody ? 'Invalid request body.' : 'Unable to complete the request. Please try again.' });
  });

  return app;
}
