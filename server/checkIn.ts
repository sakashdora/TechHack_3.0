import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Express, Request, RequestHandler, Response } from 'express';
import { EVENT_BRAND } from '../src/lib/academy.js';
import {
  createVolunteer,
  deleteVolunteer,
  getCheckInTeam,
  getLocalAdminPasscode,
  getVolunteerCredentials,
  isCheckInSetupError,
  isSupabaseConfigured,
  listAttendance,
  listVolunteers,
  markParticipantPresent,
  markTeamPresent,
  updateVolunteer,
  verifyAdminToken,
} from './store.js';

export { isCheckInSetupError };

const passwordKey = promisify(scrypt);
const loginIdPattern = /^[a-z0-9][a-z0-9._-]{2,31}$/;
const teamCodePattern = /^[A-Z0-9]{1,16}-\d{3,10}$/;
const memberIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function hashesMatch(expected: string, supplied: string): boolean {
  const left = Buffer.from(expected);
  const right = Buffer.from(supplied);
  return left.length === right.length && timingSafeEqual(left, right);
}

async function hashPassword(password: string, salt = randomBytes(16).toString('hex')): Promise<string> {
  const key = (await passwordKey(password, salt, 64)) as Buffer;
  return `${salt}:${key.toString('hex')}`;
}

function volunteerSecret(): string | undefined {
  if (isSupabaseConfigured()) return process.env.SUPABASE_SERVICE_ROLE_KEY;
  return getLocalAdminPasscode();
}

function volunteerSignature(
  secret: string,
  id: string,
  expiry: string,
  credentials: { passwordHash: string; sessionVersion?: string | null }
) {
  const signature = createHmac('sha256', secret).update(`volunteer:${id}:${expiry}:${credentials.passwordHash}`);
  if (credentials.sessionVersion) signature.update(`:${credentials.sessionVersion}`);
  return signature.digest('base64url');
}

export async function signInVolunteer(loginId: string, password: string) {
  const secret = volunteerSecret();
  if (!secret || !loginIdPattern.test(loginId)) return null;
  const volunteer = await getVolunteerCredentials(loginId);
  if (!volunteer) return null;
  if (password.length < 8 || password.length > 128) return { token: '' };
  const [salt] = volunteer.passwordHash.split(':');
  if (!hashesMatch(volunteer.passwordHash, await hashPassword(password, salt))) return { token: '' };
  const expiry = String(Date.now() + 10 * 60 * 60 * 1_000);
  const signature = volunteerSignature(secret, loginId, expiry, volunteer);
  return { token: `volunteer:${loginId}:${expiry}:${signature}` };
}

async function staffActor(header?: string): Promise<string | null> {
  if (!header?.startsWith('Bearer volunteer:')) {
    const admin = await verifyAdminToken(header);
    return admin.ok ? admin.email : null;
  }
  const secret = volunteerSecret();
  const [, id, expiry, signature, extra] = header.slice(7).split(':');
  if (
    !secret ||
    extra !== undefined ||
    !loginIdPattern.test(id || '') ||
    !/^\d{13}$/.test(expiry || '') ||
    Number(expiry) <= Date.now() ||
    !signature
  ) {
    return null;
  }
  const volunteer = await getVolunteerCredentials(id);
  return volunteer && hashesMatch(volunteerSignature(secret, id, expiry, volunteer), signature) ? id : null;
}

export function readCheckInCode(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length > 8_000) return '';
  const value = raw.replace(/\r\n?/g, '\n').trim();
  let candidate = value;
  if (value.startsWith(`${EVENT_BRAND} | Team check-in\n`)) {
    const lines = value.split('\n');
    candidate =
      lines[1]?.match(/^Team code: ([\w-]+)$/)?.[1] ||
      lines[1]?.match(/^Team: .+ \(([\w-]+)\)$/)?.[1] ||
      '';
  } else if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      candidate = url.pathname.replace(/\/+$/, '') === '/track' ? url.searchParams.get('code') || '' : '';
    } catch {
      return '';
    }
  } else {
    candidate = candidate.replace(/\s*-\s*/, '-');
  }
  candidate = candidate.toUpperCase();
  return teamCodePattern.test(candidate) ? candidate : '';
}

function checkInFailure(res: Response, error: unknown, admin = false) {
  const code = (error as { code?: string })?.code;
  console.error('[check-in] request failed', code || 'internal');
  if (isCheckInSetupError(error)) {
    return res.status(503).json({
      error: admin
        ? 'Volunteer check-in database setup is incomplete. Run supabase/check-in.sql in this project’s Supabase SQL Editor, then retry.'
        : 'Volunteer check-in is unavailable. Ask the event administrator to finish setup.',
    });
  }
  return res.status(500).json({ error: 'Check-in is temporarily unavailable. Please try again.' });
}

function normalizeLoginId(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function saveVolunteerHandler(action: 'create' | 'edit' | 'password'): RequestHandler {
  return async (req, res) => {
    const editing = action !== 'create';
    const currentId = normalizeLoginId(req.params.loginId);
    const loginId =
      action === 'password' || (action === 'edit' && req.body?.loginId === undefined)
        ? currentId
        : normalizeLoginId(req.body?.loginId);
    const password: unknown = req.body?.password;
    if (editing && !loginIdPattern.test(currentId)) {
      return res.status(400).json({ error: 'Choose a volunteer account to edit.' });
    }
    if (!loginIdPattern.test(loginId)) {
      return res.status(400).json({
        error: 'Use 3–32 letters, numbers, periods, underscores or hyphens for the volunteer ID. Start with a letter or number.',
      });
    }
    const changingPassword = action !== 'edit' || password !== undefined;
    if (changingPassword && (typeof password !== 'string' || password.length < 8 || password.length > 128 || !password.trim())) {
      return res.status(400).json({ error: 'Enter a password with 8–128 characters.' });
    }
    if (!changingPassword && loginId === currentId) {
      return res.status(400).json({ error: 'Enter a new volunteer ID or password.' });
    }
    try {
      const outcome =
        action === 'create'
          ? await createVolunteer({ loginId, passwordHash: await hashPassword(password as string) })
          : await updateVolunteer(currentId, {
              loginId,
              passwordHash: typeof password === 'string' ? await hashPassword(password) : undefined,
            });
      if (outcome === 'duplicate') return res.status(409).json({ error: 'That volunteer ID is already in use.' });
      if (outcome === 'missing') return res.status(404).json({ error: 'Volunteer account not found.' });
      return res.status(editing ? 200 : 201).json({ loginId });
    } catch (error) {
      return checkInFailure(res, error, true);
    }
  };
}

type StaffHandler = (req: Request, res: Response, actor: string) => Promise<unknown>;

function requireCheckInStaff(handler: StaffHandler): RequestHandler {
  return async (req, res) => {
    try {
      const actor = await staffActor(req.headers.authorization);
      if (!actor) return res.status(401).json({ error: 'Sign in again to access check-in.' });
      await handler(req, res, actor);
    } catch (error) {
      checkInFailure(res, error);
    }
  };
}

export function mountCheckInRoutes(app: Express, requireAdmin: RequestHandler, limitCredentials: RequestHandler) {
  app.get('/api/admin/volunteers', requireAdmin, async (_req, res) => {
    try {
      res.json({ volunteers: await listVolunteers() });
    } catch (error) {
      checkInFailure(res, error, true);
    }
  });
  app.post('/api/admin/volunteers', requireAdmin, limitCredentials, saveVolunteerHandler('create'));
  app.patch('/api/admin/volunteers/:loginId/password', requireAdmin, limitCredentials, saveVolunteerHandler('password'));
  app.patch('/api/admin/volunteers/:loginId', requireAdmin, limitCredentials, saveVolunteerHandler('edit'));
  app.delete('/api/admin/volunteers/:loginId', requireAdmin, limitCredentials, async (req, res) => {
    const loginId = normalizeLoginId(req.params.loginId);
    if (!loginIdPattern.test(loginId)) return res.status(400).json({ error: 'Choose a volunteer account to remove.' });
    try {
      if (!(await deleteVolunteer(loginId))) return res.status(404).json({ error: 'Volunteer account not found.' });
      return res.json({ ok: true, loginId });
    } catch (error) {
      return checkInFailure(res, error, true);
    }
  });

  app.post(
    '/api/check-in/lookup',
    requireCheckInStaff(async (req, res) => {
      const code = readCheckInCode(req.body?.code);
      if (!code) return res.status(400).json({ error: 'Scan a team pass or enter its Team ID.' });
      const team = await getCheckInTeam(code);
      if (!team) return res.status(404).json({ error: 'No confirmed team found for that pass.' });
      return res.json({ team });
    })
  );

  app.post(
    '/api/check-in/:teamCode/present',
    requireCheckInStaff(async (req, res, actor) => {
      const code = req.params.teamCode.toUpperCase();
      const memberId: unknown = req.body?.memberId;
      if (!teamCodePattern.test(code) || typeof memberId !== 'string' || !memberIdPattern.test(memberId)) {
        return res.status(400).json({ error: 'Select a participant from a verified team pass.' });
      }
      const mark = await markParticipantPresent(code, memberId, actor);
      if (!mark) return res.status(404).json({ error: 'The participant or confirmed slot is no longer available.' });
      return res.json({ mark });
    })
  );

  app.post(
    '/api/check-in/:teamCode/present-all',
    requireCheckInStaff(async (req, res, actor) => {
      const code = req.params.teamCode.toUpperCase();
      if (!teamCodePattern.test(code)) {
        return res.status(400).json({ error: 'Scan a team pass or enter its Team ID.' });
      }
      const marks = await markTeamPresent(code, actor);
      if (!marks) return res.status(404).json({ error: 'No confirmed team found for that pass.' });
      return res.json({ marks });
    })
  );

  app.get(
    '/api/check-in/attendance',
    requireCheckInStaff(async (req, res) => {
      const page = Number(req.query.page ?? '1');
      if (!Number.isSafeInteger(page) || page < 1 || page > 100_000) {
        return res.status(400).json({ error: 'Choose a valid attendance page.' });
      }
      return res.json(await listAttendance(page));
    })
  );
}
