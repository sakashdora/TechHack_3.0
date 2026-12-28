import { validateParticipantProfiles } from '../src/lib/participantProfile.js';
import { validateRegistrationDetails } from '../src/lib/registrationDetails.js';
import 'dotenv/config';
import path from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { filterAdminRegistrations, type AdminFilters } from '../src/lib/adminFilters.js';
import type { MemberInput } from '../src/lib/hackathonRules.js';
import { exportAdminPdf, exportAdminWorkbook } from './adminExports.js';
import { isCheckInSetupError, mountCheckInRoutes, signInVolunteer } from './checkIn.js';
import { createCheckInQr, isSmtpConfigured, resolveAppUrl, sendTeamConfirmationEmail } from './email.js';
import { ClientInputError, RegistrationFullError, clientErrorMessage } from './errors.js';
import { registrationEmailParams, scheduleConfirmation } from './notifications.js';
import { publicEvent } from './problemStatements.js';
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
  trackRegistration,
  updateEventConfig,
  verifyAdminToken,
} from './store.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const cur = rateLimitMap.get(key);
    if (!cur || now > cur.resetAt) {
      if (rateLimitMap.size > 5000) {
        for (const [entryKey, entry] of rateLimitMap) if (now > entry.resetAt) rateLimitMap.delete(entryKey);
      }
      rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (cur.count >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    cur.count += 1;
    return next();
  };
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

export function createApiApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.VERCEL ? true : 'loopback, linklocal, uniquelocal');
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
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      timestamp: new Date().toISOString(),
      storage: isPostgresConfigured() ? 'postgres' : isSupabaseConfigured() ? 'supabase' : 'local',
    });
  });

  app.get('/api/events', async (_req, res) => {
    try {
      const events = await listPublicEvents();
      res.setHeader('Cache-Control', 'no-store');
      res.json({ events: events.map((event) => publicEvent(event)) });
    } catch {
      res.status(500).json({ error: 'Failed to load tracks' });
    }
  });

  app.get('/api/events/:slug', async (req, res) => {
    try {
      const event = await getEventBySlug(req.params.slug);
      if (!event) return res.status(404).json({ error: 'Track not found.' });
      res.setHeader('Cache-Control', 'no-store');
      return res.json({ event: publicEvent(event) });
    } catch {
      return res.status(500).json({ error: 'Failed to load track' });
    }
  });

  // The PDF is kept out of the public folder so it cannot be opened before the statements are released.
  app.get('/docs/srusti-techhack-3-problem-statements.pdf', (_req, res) => {
    if (!statementsReleased()) return res.redirect(302, '/#tracks');
    return res.sendFile(path.resolve('server/files/srusti-techhack-3-problem-statements.pdf'), { cacheControl: false });
  });

  app.get('/api/public/qr/:fileName', async (req, res) => {
    const file = await getLocalQrFile(req.params.fileName);
    if (!file) return res.status(404).send('QR not found');
    res.setHeader('Content-Type', file.mime);
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.send(file.buffer);
  });

  app.post('/api/registrations', rateLimit(20, 60_000), upload.single('screenshot'), async (req, res) => {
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
        event: publicEvent(bundle.event),
        members: bundle.members,
        emailDispatched: false,
        emailDelivery: 'background',
        emailNote: isSmtpConfigured()
          ? 'Registration saved. Email delivery is in progress; keep your Team Registration ID safe.'
          : 'Registration saved. Keep your Team Registration ID safe and use Track Status for updates.',
      });
    } catch (err) {
      const message = clientErrorMessage(err, 'Registration submission failed.');
      return res.status(err instanceof RegistrationFullError ? 409 : 400).json({ error: message });
    }
  });

  app.post('/api/registrations/track', rateLimit(30, 60_000), async (req, res) => {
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

  app.post('/api/registrations/reupload', rateLimit(15, 60_000), upload.single('screenshot'), async (req, res) => {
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

  app.post('/api/registrations/check-in-pass', rateLimit(15, 60_000), async (req, res) => {
    try {
      const { teamCode, leaderPhone } = req.body ?? {};
      const bundle =
        typeof teamCode === 'string' && typeof leaderPhone === 'string'
          ? await trackRegistration(teamCode, leaderPhone)
          : null;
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

  app.post('/api/admin/login', rateLimit(30, 60_000), async (req, res) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      const password = String(req.body.password || '');

      const volunteer = await signInVolunteer(email, password);
      if (volunteer) {
        if (!volunteer.token) return res.status(401).json({ error: 'Invalid credentials.' });
        return res.json({ token: volunteer.token, email, role: 'volunteer' });
      }

      if (!isSupabaseConfigured()) {
        if (process.env.VERCEL && !isPostgresConfigured()) return res.status(503).json({ error: 'Administrator login is not configured.' });
        const expected = getLocalAdminPasscode();
        if (!expected) return res.status(503).json({ error: 'Administrator login is not configured.' });
        if (password !== expected) return res.status(401).json({ error: 'Invalid credentials.' });
        const adminEmail = email || 'admin@samt.local';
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
    for (const key of ['search', 'event', 'status', 'lunch', 'from', 'to', 'sort'] as const) {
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

      scheduleConfirmation(bundle);

      return res.json({
        ok: true,
        registration: bundle.registration,
        proofs: bundle.proofs,
        emailSent: false,
        emailDelivery: 'background',
        emailNote: isSmtpConfigured()
          ? 'Decision saved. Email delivery is in progress.'
          : 'Decision saved. No email was sent because SMTP is not set up.',
      });
    } catch (err) {
      return res.status(400).json({ error: clientErrorMessage(err, 'Decision update failed.') });
    }
  });

  app.post('/api/admin/registrations/:id/resend-email', requireAdmin, async (req: AdminRequest, res) => {
    try {
      const bundle = await getRegistrationBundleById(req.params.id);
      if (!bundle) return res.status(404).json({ error: 'Registration not found.' });

      const emailRes = await sendTeamConfirmationEmail(registrationEmailParams(bundle));

      await recordEmailAudit(
        bundle.registration.id,
        emailRes.sent,
        emailRes.sent
          ? `Manual resend by ${req.admin!.email} to ${bundle.registration.leaderEmail}`
          : 'Manual resend failed',
        bundle.registration.status
      );

      return res.json({ ok: emailRes.sent, error: emailRes.error });
    } catch {
      return res.status(500).json({ error: 'Resend failed.' });
    }
  });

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
