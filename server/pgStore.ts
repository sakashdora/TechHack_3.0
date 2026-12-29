/**
 * Neon / PostgreSQL implementation of the registration store.
 * store.ts dispatches here whenever DATABASE_URL is set; row shapes match the Supabase mappers.
 */
import crypto from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { CHECK_IN_PAGE_SIZE, confirmedSeat, type AttendanceEntry, type AttendanceMark, type CheckInTeam, type VolunteerAccount } from '../src/lib/checkIn.js';
import { DEFAULT_EVENTS, currentSchedule, hasRegistrationCapacityLimit, type CampusEvent } from '../src/lib/defaultEvents.js';
import { formatTeamCode, type MemberInput, type RegistrationStatus } from '../src/lib/hackathonRules.js';
import type { RegistrationDetails } from '../src/lib/registrationDetails.js';
import { ClientInputError, RegistrationFullError } from './errors.js';
import { ensureDatabaseReady, getPool } from './pg.js';
import {
  chooseApprovalSlot,
  mapSupabaseAudit,
  mapSupabaseEvent,
  mapSupabaseMember,
  mapSupabaseProof,
  mapSupabaseRegistration,
  sortByRole,
  type AdminRegistrationBundle,
  type AdminTeamMember,
  type RegistrationBundle,
  type StoredRegistration,
  type StoredTeamMember,
} from './store.js';

type Row = Record<string, unknown>;
type Db = Pool | PoolClient;

const RELEASED = '~released~';
const UUID = /^[0-9a-f-]{36}$/i;

async function db(): Promise<Pool> {
  await ensureDatabaseReady();
  return getPool();
}

async function withTx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await (await db()).connect();
  try {
    await client.query('begin');
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

function constraintOf(err: unknown): { code?: string; constraint?: string } {
  return (err ?? {}) as { code?: string; constraint?: string };
}

/** Maps a unique-index violation to a participant-facing message; rethrows anything else. */
function translateConflict(err: unknown, ctx: { teamName?: string; eventTitle?: string }): never {
  const { code, constraint } = constraintOf(err);
  if (code === '23505') {
    if (constraint === 'idx_registrations_event_team_name') {
      throw new ClientInputError(`Team name "${ctx.teamName}" is already registered for ${ctx.eventTitle}.`);
    }
    if (constraint === 'idx_team_members_event_participant_id') {
      throw new ClientInputError('One of these Student IDs is already registered in another team for this track.');
    }
    if (constraint === 'idx_payment_proofs_utr_unique' || constraint === 'idx_payment_proofs_sha256_unique') {
      throw new ClientInputError('This UTR or payment screenshot has already been submitted.');
    }
  }
  throw err;
}

// ---------------------------------------------------------------- bundles

async function loadBundle(conn: Db, regRow: Row): Promise<RegistrationBundle> {
  const registration = mapSupabaseRegistration(regRow);
  // Sequential: a transaction client cannot run overlapping queries.
  const evt = await conn.query('select * from events where id = $1', [registration.eventId]);
  const mem = await conn.query('select * from team_members where registration_id = $1', [registration.id]);
  const proofs = await conn.query('select * from payment_proofs where registration_id = $1 order by created_at desc', [registration.id]);
  const audit = await conn.query('select * from payment_audit_logs where registration_id = $1 order by created_at desc', [registration.id]);
  return {
    registration,
    event: evt.rows[0] ? mapSupabaseEvent(evt.rows[0]) : DEFAULT_EVENTS[0],
    members: sortByRole(mem.rows.map(mapSupabaseMember)),
    proofs: proofs.rows.map(mapSupabaseProof),
    auditLogs: audit.rows.map(mapSupabaseAudit),
  };
}

export async function getBundleById(registrationId: string): Promise<RegistrationBundle | null> {
  if (!UUID.test(registrationId)) return null;
  const pool = await db();
  const { rows } = await pool.query('select * from registrations where id = $1', [registrationId]);
  return rows[0] ? loadBundle(pool, rows[0]) : null;
}

export async function trackBundle(teamCode: string, leaderPhone: string): Promise<RegistrationBundle | null> {
  const pool = await db();
  const { rows } = await pool.query('select * from registrations where team_code = $1 and leader_phone = $2', [
    teamCode,
    leaderPhone,
  ]);
  return rows[0] ? loadBundle(pool, rows[0]) : null;
}

/** Keeps the first confirmation time. `joined: false` clears it (organiser correction). */
export async function setWhatsappJoined(registrationId: string, joined: boolean): Promise<StoredRegistration | null> {
  if (!UUID.test(registrationId)) return null;
  const pool = await db();
  const { rows } = await pool.query(
    joined
      ? `update registrations set updated_at = now(),
           registration_details = jsonb_build_object('whatsappJoinedAt', $2::text) || registration_details
         where id = $1 returning *`
      : `update registrations set updated_at = now(), registration_details = registration_details - 'whatsappJoinedAt'
         where id = $1 returning *`,
    joined ? [registrationId, new Date().toISOString()] : [registrationId]
  );
  return rows[0] ? mapSupabaseRegistration(rows[0]) : null;
}

// ---------------------------------------------------------------- events

export async function listEvents(): Promise<CampusEvent[]> {
  const pool = await db();
  const [events, counts] = await Promise.all([
    pool.query('select * from events order by created_at asc'),
    pool.query("select event_id, count(*) as n from registrations where status <> 'rejected' group by event_id"),
  ]);
  const active = new Map<string, number>(counts.rows.map((r) => [String(r.event_id), Number(r.n)]));
  return events.rows.map((row) => {
    const event = mapSupabaseEvent(row);
    if (hasRegistrationCapacityLimit(event.slug)) event.registrationFull = (active.get(event.id) ?? 0) >= event.maxTeams;
    return event;
  });
}

export async function getEventRowBySlug(slug: string): Promise<CampusEvent | null> {
  const pool = await db();
  const { rows } = await pool.query('select * from events where slug = $1', [slug]);
  return rows[0] ? mapSupabaseEvent(rows[0]) : null;
}

const EVENT_COLUMNS: Record<string, string> = {
  title: 'title',
  subtitle: 'subtitle',
  maxTeams: 'max_teams',
  baseFee: 'base_fee',
  lunchFee: 'lunch_fee',
  upiVpa: 'upi_vpa',
  upiPayeeName: 'upi_payee_name',
  eventDateLabel: 'event_date_label',
  registrationDeadline: 'registration_deadline',
  venueLabel: 'venue_label',
  isOpen: 'is_open',
  qrImageUrl: 'qr_image_url',
};

export async function updateEvent(eventId: string, patch: Record<string, unknown>): Promise<CampusEvent> {
  if (!UUID.test(eventId)) throw new ClientInputError('Event not found.');
  const sets: string[] = ['updated_at = now()'];
  const values: unknown[] = [eventId];
  for (const [key, column] of Object.entries(EVENT_COLUMNS)) {
    if (patch[key] === undefined) continue;
    values.push(key === 'upiVpa' ? patch[key] || null : patch[key]);
    sets.push(`${column} = $${values.length}`);
  }
  const pool = await db();
  const { rows } = await pool.query(`update events set ${sets.join(', ')} where id = $1 returning *`, values);
  if (!rows[0]) throw new ClientInputError('Event not found.');
  return mapSupabaseEvent(rows[0]);
}

export async function insertEvent(evt: CampusEvent): Promise<CampusEvent> {
  const pool = await db();
  const { rows } = await pool.query(
    `insert into events (id,slug,title,subtitle,track_title,event_type,max_teams,base_fee,lunch_fee,prize_pool_total,
       prize_breakdown,qr_image_url,upi_vpa,upi_payee_name,event_date_label,registration_deadline,venue_label,rules_json,is_open)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) returning *`,
    [
      evt.id, evt.slug, evt.title, evt.subtitle, evt.trackTitle, evt.eventType, evt.maxTeams, evt.baseFee, evt.lunchFee,
      evt.prizePoolTotal, JSON.stringify(evt.prizeBreakdown), evt.qrImageUrl, evt.upiVpa || null, evt.upiPayeeName,
      evt.eventDateLabel, evt.registrationDeadline, evt.venueLabel, JSON.stringify(evt.rulesJson), evt.isOpen,
    ]
  );
  return mapSupabaseEvent(rows[0]);
}

export async function saveQr(eventId: string, buffer: Buffer, mime: string, ext: string): Promise<string> {
  if (!UUID.test(eventId)) throw new ClientInputError('Event not found.');
  const pool = await db();
  const name = `qr-${eventId}-${Date.now()}.${ext}`;
  await pool.query('insert into event_assets (name, mime, data) values ($1,$2,$3)', [name, mime, buffer]);
  const url = `/api/public/qr/${name}`;
  try {
    await updateEvent(eventId, { qrImageUrl: url });
  } catch (err) {
    await pool.query('delete from event_assets where name = $1', [name]);
    throw err;
  }
  return url;
}

export async function getQrFile(name: string): Promise<{ buffer: Buffer; mime: string } | null> {
  const pool = await db();
  const { rows } = await pool.query('select mime, data from event_assets where name = $1', [name]);
  return rows[0] ? { buffer: rows[0].data as Buffer, mime: String(rows[0].mime) } : null;
}

// ---------------------------------------------------------------- registration

export interface PgRegistrationInput {
  event: CampusEvent;
  hasHardCapacity: boolean;
  free: boolean;
  members: Array<Omit<MemberInput, 'otherAcademicLevel'>>;
  fees: { lunchCount: number; vegCount: number; nonVegCount: number; baseFee: number; lunchTotal: number; totalFee: number };
  teamName: string;
  projectTitle: string;
  details?: RegistrationDetails;
  collegeName: string;
  leaderPhone: string;
  leaderEmail: string;
  eligibilityConfirmed: boolean;
  rulesConfirmed: boolean;
  consentConfirmed: boolean;
  utrNumber: string;
  upiApp: string;
  mime: string;
  fileSha256: string;
  storageName: string;
  fileBuffer?: Buffer;
  codePrefix: string;
}

export async function insertRegistration(p: PgRegistrationInput): Promise<RegistrationBundle> {
  const { event } = p;
  try {
    return await withTx(async (c) => {
      // Serialise registrations per track so capacity and uniqueness checks are race-free.
      const evt = await c.query('select max_teams, is_open from events where id = $1 for update', [event.id]);
      if (!evt.rows[0]) throw new ClientInputError('Selected track or event was not found.');
      if (!evt.rows[0].is_open) throw new ClientInputError('Registrations for this track are currently closed.');
      const maxTeams = Number(evt.rows[0].max_teams);

      const active = await c.query("select count(*) as n from registrations where event_id = $1 and status <> 'rejected'", [event.id]);
      const waitlisted = Number(active.rows[0].n) >= maxTeams;
      if (p.hasHardCapacity && waitlisted) throw new RegistrationFullError(event.trackTitle);

      const dupName = await c.query(
        "select 1 from registrations where event_id = $1 and status <> 'rejected' and lower(team_name) = lower($2) limit 1",
        [event.id, p.teamName]
      );
      if (dupName.rowCount) throw new ClientInputError(`Team name "${p.teamName}" is already registered for ${event.title}.`);

      const ids = p.members.map((m) => m.participantId.trim().toLowerCase());
      const dupIds = await c.query(
        'select participant_id from team_members where event_id = $1 and lower(participant_id) = any($2::text[]) limit 1',
        [event.id, ids]
      );
      if (dupIds.rows[0]) {
        throw new ClientInputError(
          `Student ID "${String(dupIds.rows[0].participant_id).split(RELEASED)[0]}" is already registered in another team for ${event.title}.`
        );
      }

      if (!p.free) {
        const dupUtr = await c.query("select 1 from payment_proofs where upper(utr_number) = $1 and review_status <> 'rejected' limit 1", [p.utrNumber.toUpperCase()]);
        if (dupUtr.rowCount) throw new ClientInputError(`UTR / Reference "${p.utrNumber}" has already been submitted.`);
        const dupHash = await c.query("select 1 from payment_proofs where file_sha256 = $1 and review_status <> 'rejected' limit 1", [p.fileSha256]);
        if (dupHash.rowCount) throw new ClientInputError('This exact payment screenshot file has already been submitted.');
      }

      // Team codes share a prefix across tracks; lock the prefix while we pick the next number.
      await c.query('select pg_advisory_xact_lock(hashtext($1))', [`team-code:${p.codePrefix}`]);
      const seq = await c.query(
        "select coalesce(max(substring(team_code from '-(\\d+)$')::bigint), 0) as n from registrations where team_code like $1",
        [`${p.codePrefix}-%`]
      );
      const teamCode = formatTeamCode(p.codePrefix, Number(seq.rows[0].n) + 1);

      const reg = await c.query(
        `insert into registrations (team_code,event_id,team_name,project_title,registration_details,college_name,leader_phone,
           leader_email,member_count,lunch_count,veg_count,non_veg_count,base_fee,lunch_total,total_fee,status,last_email_status,
           eligibility_confirmed,rules_confirmed,consent_confirmed)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'pending_send',$17,$18,$19) returning *`,
        [
          teamCode, event.id, p.teamName, p.projectTitle, JSON.stringify(p.details ?? {}), p.collegeName, p.leaderPhone,
          p.leaderEmail, p.members.length, p.fees.lunchCount, p.fees.vegCount, p.fees.nonVegCount, p.fees.baseFee,
          p.fees.lunchTotal, p.fees.totalFee, waitlisted ? 'waitlisted' : 'pending', p.eligibilityConfirmed,
          p.rulesConfirmed, p.consentConfirmed,
        ]
      );
      const regId = String(reg.rows[0].id);

      for (const m of p.members) {
        await c.query(
          `insert into team_members (registration_id,event_id,slot_role,full_name,member_role,participant_id,academic_level,
             college_override,participant_profile,wants_lunch,diet_type)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            regId, event.id, m.slotRole, m.fullName.trim(), m.memberRole.trim(), m.participantId.trim(), m.academicLevel,
            m.collegeOverride || null, JSON.stringify(m.profile ?? {}), m.wantsLunch, m.wantsLunch ? m.dietType : 'NONE',
          ]
        );
      }

      if (!p.free && p.fileBuffer) {
        const proof = await c.query(
          `insert into payment_proofs (registration_id,utr_number,upi_app,paid_amount,screenshot_path,file_sha256,review_status)
           values ($1,$2,$3,$4,$5,$6,'pending') returning id`,
          [regId, p.utrNumber, p.upiApp.trim() || 'UPI', p.fees.totalFee, p.storageName, p.fileSha256]
        );
        await c.query('insert into proof_files (proof_id, mime, data) values ($1,$2,$3)', [proof.rows[0].id, p.mime, p.fileBuffer]);
      }

      await c.query(
        "insert into payment_audit_logs (registration_id, actor_label, action, notes) values ($1,$2,'SUBMIT',$3)",
        [
          regId,
          `LEADER (${p.leaderPhone})`,
          p.free
            ? `Submitted team (${p.members.length} members, free registration).`
            : `Submitted team (${p.members.length} members, Rs. ${p.fees.totalFee}, UTR ${p.utrNumber}).`,
        ]
      );

      return loadBundle(c, reg.rows[0]);
    });
  } catch (err) {
    return translateConflict(err, { teamName: p.teamName, eventTitle: event.title });
  }
}

export async function recordEmail(registrationId: string, sent: boolean, notes: string, expectedStatus?: RegistrationStatus): Promise<void> {
  await withTx(async (c) => {
    const params: unknown[] = [sent ? 'sent' : 'failed_or_unconfigured', registrationId];
    let sql = 'update registrations set last_email_status = $1, last_email_at = now(), updated_at = now() where id = $2';
    if (expectedStatus) {
      params.push(expectedStatus);
      sql += ' and status = $3';
    }
    await c.query(sql, params);
    await c.query('insert into payment_audit_logs (registration_id, actor_label, action, notes) values ($1,$2,$3,$4)', [
      registrationId,
      'EMAIL_SERVICE',
      sent ? 'EMAIL_SENT' : 'EMAIL_FAIL',
      notes,
    ]);
  });
}

export async function statusLookup(code: string, phone: string) {
  const pool = await db();
  const where: string[] = [];
  const values: unknown[] = [];
  if (code) {
    values.push(code);
    where.push(`r.team_code = $${values.length}`);
  }
  if (phone) {
    values.push(phone);
    where.push(`r.leader_phone = $${values.length}`);
  }
  const { rows } = await pool.query(
    `select r.team_name, r.status, r.slot_number, r.group_name, e.slug, e.title, e.venue_label, e.event_date_label
       from registrations r join events e on e.id = r.event_id
      where ${where.join(' and ')} order by r.created_at desc`,
    values
  );
  return rows.map((row) => ({
    teamName: row.team_name,
    status: row.status,
    slotNumber: row.slot_number,
    groupName: row.group_name,
    eventTitle: row.title || '',
    ...currentSchedule(row.slug, row.venue_label || '', row.event_date_label || ''),
  }));
}

// ---------------------------------------------------------------- team id release / reactivation

async function reactivateRejected(c: PoolClient, reg: StoredRegistration): Promise<void> {
  const dup = await c.query(
    "select 1 from registrations where event_id = $1 and id <> $2 and status <> 'rejected' and lower(team_name) = lower($3) limit 1",
    [reg.eventId, reg.id, reg.teamName]
  );
  if (dup.rowCount) throw new ClientInputError(`Team name "${reg.teamName}" has since been registered by another team.`);
  try {
    await c.query(
      `update team_members set participant_id = split_part(participant_id, '${RELEASED}', 1)
        where registration_id = $1 and participant_id like '%${RELEASED}%'`,
      [reg.id]
    );
  } catch (err) {
    if (constraintOf(err).code === '23505') {
      throw new ClientInputError('A member from this team has since been registered in another team.');
    }
    throw err;
  }
}

async function releaseIds(c: PoolClient, registrationId: string): Promise<void> {
  await c.query(
    `update team_members set participant_id = participant_id || '${RELEASED}' || left(registration_id::text, 8)
      where registration_id = $1 and participant_id not like '%${RELEASED}%'`,
    [registrationId]
  );
}

// ---------------------------------------------------------------- re-upload

export async function reuploadProof(
  bundle: RegistrationBundle,
  p: { normalizedUtr: string; upiApp: string; fileBuffer: Buffer; fileSha256: string; mime: string; storageName: string }
): Promise<RegistrationBundle> {
  const reg = bundle.registration;
  try {
    return await withTx(async (c) => {
      const locked = await c.query('select * from registrations where id = $1 for update', [reg.id]);
      if (!locked.rows[0]) throw new ClientInputError('Registration not found.');
      const current = mapSupabaseRegistration(locked.rows[0]);
      if (current.status !== 'reupload_required' && current.status !== 'rejected') {
        throw new ClientInputError('Re-upload is only permitted when payment proof is flagged or rejected.');
      }

      const dupUtr = await c.query(
        "select 1 from payment_proofs where upper(utr_number) = $1 and review_status <> 'rejected' and registration_id <> $2 limit 1",
        [p.normalizedUtr.toUpperCase(), reg.id]
      );
      if (dupUtr.rowCount) throw new ClientInputError(`UTR "${p.normalizedUtr}" is already used by another submission.`);

      if (current.status === 'rejected') await reactivateRejected(c, current);

      await c.query("update payment_proofs set review_status = 'rejected' where registration_id = $1 and review_status = 'reupload_required'", [reg.id]);
      const dupHash = await c.query("select 1 from payment_proofs where file_sha256 = $1 and review_status <> 'rejected' limit 1", [p.fileSha256]);
      if (dupHash.rowCount) throw new ClientInputError('This exact screenshot file has already been uploaded.');

      const proof = await c.query(
        `insert into payment_proofs (registration_id,utr_number,upi_app,paid_amount,screenshot_path,file_sha256,review_status)
         values ($1,$2,$3,$4,$5,$6,'pending') returning id`,
        [reg.id, p.normalizedUtr, p.upiApp.trim() || 'UPI', reg.totalFee, p.storageName, p.fileSha256]
      );
      await c.query('insert into proof_files (proof_id, mime, data) values ($1,$2,$3)', [proof.rows[0].id, p.mime, p.fileBuffer]);
      const updated = await c.query(
        "update registrations set status = 'pending', rejection_reason = null, updated_at = now() where id = $1 returning *",
        [reg.id]
      );
      await c.query("insert into payment_audit_logs (registration_id, actor_label, action, notes) values ($1,$2,'REUPLOAD',$3)", [
        reg.id,
        `LEADER (${reg.leaderPhone})`,
        `Re-uploaded proof with UTR ${p.normalizedUtr}.`,
      ]);
      return loadBundle(c, updated.rows[0]);
    });
  } catch (err) {
    return translateConflict(err, { teamName: reg.teamName, eventTitle: bundle.event.title });
  }
}

// ---------------------------------------------------------------- admin

export async function adminDashboard(): Promise<{ events: CampusEvent[]; bundles: AdminRegistrationBundle[] }> {
  const pool = await db();
  const [events, regs, mems, proofs, att] = await Promise.all([
    listEvents(),
    pool.query('select * from registrations order by created_at desc'),
    pool.query('select * from team_members'),
    pool.query('select * from payment_proofs order by created_at desc'),
    pool.query('select member_id, checked_in_at, checked_in_by from check_in_attendance'),
  ]);
  const attendance = new Map<string, AttendanceMark>(
    att.rows.map((r) => [String(r.member_id), { memberId: String(r.member_id), checkedInAt: String(r.checked_in_at), checkedInBy: String(r.checked_in_by) }])
  );
  const eventMap = new Map(events.map((e) => [e.id, e]));
  const membersByReg = new Map<string, AdminTeamMember[]>();
  for (const row of mems.rows) {
    const m = mapSupabaseMember(row);
    const list = membersByReg.get(m.registrationId) ?? [];
    list.push({ ...m, attendance: attendance.get(m.id) ?? null });
    membersByReg.set(m.registrationId, list);
  }
  const proofsByReg = new Map<string, ReturnType<typeof mapSupabaseProof>[]>();
  for (const row of proofs.rows) {
    const p = mapSupabaseProof(row);
    const list = proofsByReg.get(p.registrationId) ?? [];
    list.push(p);
    proofsByReg.set(p.registrationId, list);
  }
  const bundles: AdminRegistrationBundle[] = regs.rows.map((row) => {
    const registration = mapSupabaseRegistration(row);
    const regProofs = proofsByReg.get(registration.id) ?? [];
    return {
      registration,
      event: eventMap.get(registration.eventId) ?? DEFAULT_EVENTS[0],
      members: sortByRole(membersByReg.get(registration.id) ?? []) as AdminTeamMember[],
      proofs: regProofs,
      latestProofUrl: regProofs[0] ? `/api/admin/proof-image/${regProofs[0].id}` : null,
    };
  });
  return { events, bundles };
}

export async function getProofImage(proofId: string): Promise<{ buffer: Buffer; mime: string } | null> {
  if (!UUID.test(proofId)) return null;
  const pool = await db();
  const { rows } = await pool.query('select mime, data from proof_files where proof_id = $1', [proofId]);
  return rows[0] ? { buffer: rows[0].data as Buffer, mime: String(rows[0].mime) } : null;
}

export async function decide(input: {
  registrationId: string;
  decision: 'approve' | 'reject' | 'reupload_required';
  reason?: string;
  actorEmail: string;
}): Promise<RegistrationBundle> {
  if (!UUID.test(input.registrationId)) throw new ClientInputError('Registration not found.');
  return withTx(async (c) => {
    const found = await c.query('select event_id from registrations where id = $1', [input.registrationId]);
    if (!found.rows[0]) throw new ClientInputError('Registration not found.');
    // Lock the track first so concurrent approvals never hand out the same slot.
    const evtRes = await c.query('select * from events where id = $1 for update', [found.rows[0].event_id]);
    const regRes = await c.query('select * from registrations where id = $1 for update', [input.registrationId]);
    const reg = mapSupabaseRegistration(regRes.rows[0]);
    const event = mapSupabaseEvent(evtRes.rows[0]);
    const proofRes = await c.query('select * from payment_proofs where registration_id = $1 order by created_at desc limit 1', [reg.id]);
    const latest = proofRes.rows[0] ? mapSupabaseProof(proofRes.rows[0]) : null;

    const approve = input.decision === 'approve';
    if (reg.status === 'rejected' && input.decision !== 'reject') await reactivateRejected(c, reg);

    const reasonText =
      input.reason?.trim().slice(0, 500) ||
      (input.decision === 'reupload_required'
        ? 'Screenshot unclear or UTR could not be matched. Please re-upload a clear receipt.'
        : 'Payment verification failed or invalid transaction.');
    const nextStatus = approve ? 'verified' : input.decision === 'reupload_required' ? 'reupload_required' : 'rejected';

    let slot: { slotNumber: string; groupName: string } | null = null;
    if (approve) {
      const taken = await c.query("select slot_number from registrations where event_id = $1 and status = 'verified' and id <> $2", [reg.eventId, reg.id]);
      slot = chooseApprovalSlot(reg, taken.rows.map((r) => (r.slot_number ? String(r.slot_number) : null)), event.maxTeams);
    }

    const updated = approve
      ? await c.query(
          `update registrations set status = 'verified', slot_number = $2, group_name = $3, rejection_reason = null,
             updated_at = now(), last_email_status = 'none', last_email_at = null where id = $1 returning *`,
          [reg.id, slot!.slotNumber, slot!.groupName]
        )
      : await c.query(
          `update registrations set status = $2, rejection_reason = $3, slot_number = null, group_name = null,
             updated_at = now(), last_email_status = 'none', last_email_at = null where id = $1 returning *`,
          [reg.id, nextStatus, reasonText]
        );

    if (latest) {
      await c.query(
        'update payment_proofs set review_status = $2, rejection_reason = $3, verified_by = $4, verified_at = now() where id = $1',
        [latest.id, approve ? 'approved' : nextStatus, approve ? null : reasonText, input.actorEmail]
      );
    }
    await c.query('insert into payment_audit_logs (registration_id, actor_label, action, notes) values ($1,$2,$3,$4)', [
      reg.id,
      input.actorEmail,
      approve ? 'APPROVE' : input.decision === 'reupload_required' ? 'REQUEST_REUPLOAD' : 'REJECT',
      approve
        ? `${latest ? `Verified UTR ${latest.utrNumber}.` : 'Approved team (free registration).'} Assigned ${slot!.groupName} · ${slot!.slotNumber}.`
        : reasonText,
    ]);

    if (nextStatus === 'rejected') await releaseIds(c, reg.id);
    return loadBundle(c, updated.rows[0]);
  });
}

export async function deleteRegs(ids: string[]): Promise<number> {
  const valid = ids.filter((id) => UUID.test(id));
  if (valid.length === 0) throw new ClientInputError('Those records no longer exist.');
  const pool = await db();
  const { rowCount } = await pool.query('delete from registrations where id = any($1::uuid[])', [valid]);
  return rowCount ?? 0;
}

// ---------------------------------------------------------------- volunteers & check-in

export async function volunteerCredentials(loginId: string) {
  const pool = await db();
  const { rows } = await pool.query('select login_id, password_hash, session_version from check_in_volunteers where login_id = $1', [loginId]);
  return rows[0] ? { loginId: String(rows[0].login_id), passwordHash: String(rows[0].password_hash), sessionVersion: (rows[0].session_version as string | null) ?? null } : null;
}

export async function volunteers(): Promise<VolunteerAccount[]> {
  const pool = await db();
  const { rows } = await pool.query('select login_id from check_in_volunteers order by login_id');
  return rows.map((r) => ({ loginId: String(r.login_id) }));
}

export async function addVolunteer(loginId: string, passwordHash: string): Promise<'saved' | 'duplicate'> {
  const pool = await db();
  try {
    await pool.query('insert into check_in_volunteers (login_id, password_hash) values ($1,$2)', [loginId, passwordHash]);
    return 'saved';
  } catch (err) {
    if (constraintOf(err).code === '23505') return 'duplicate';
    throw err;
  }
}

export async function editVolunteer(currentId: string, loginId: string, passwordHash?: string): Promise<'saved' | 'missing' | 'duplicate'> {
  const sets: string[] = [];
  const values: unknown[] = [currentId];
  if (loginId !== currentId) {
    values.push(loginId);
    sets.push(`login_id = $${values.length}`);
    values.push(crypto.randomUUID());
    sets.push(`session_version = $${values.length}`);
  }
  if (passwordHash !== undefined) {
    values.push(passwordHash);
    sets.push(`password_hash = $${values.length}`);
  }
  const pool = await db();
  if (sets.length === 0) {
    const { rowCount } = await pool.query('select 1 from check_in_volunteers where login_id = $1', [currentId]);
    return rowCount ? 'saved' : 'missing';
  }
  try {
    const { rowCount } = await pool.query(`update check_in_volunteers set ${sets.join(', ')} where login_id = $1`, values);
    return rowCount ? 'saved' : 'missing';
  } catch (err) {
    if (constraintOf(err).code === '23505') return 'duplicate';
    throw err;
  }
}

export async function removeVolunteer(loginId: string): Promise<boolean> {
  const pool = await db();
  const { rowCount } = await pool.query('delete from check_in_volunteers where login_id = $1', [loginId]);
  return (rowCount ?? 0) > 0;
}

export async function checkInTeam(teamCode: string): Promise<CheckInTeam | null> {
  const pool = await db();
  const reg = await pool.query('select * from registrations where team_code = $1', [teamCode]);
  if (!reg.rows[0]) return null;
  const registration = mapSupabaseRegistration(reg.rows[0]);
  if (!confirmedSeat(registration)) return null;
  const [evt, mems, marks] = await Promise.all([
    pool.query('select * from events where id = $1', [registration.eventId]),
    pool.query('select * from team_members where registration_id = $1', [registration.id]),
    pool.query(
      `select a.member_id, a.checked_in_at, a.checked_in_by from check_in_attendance a
         join team_members m on m.id = a.member_id where m.registration_id = $1`,
      [registration.id]
    ),
  ]);
  const event = mapSupabaseEvent(evt.rows[0]);
  const attendance = new Map<string, AttendanceMark>(
    marks.rows.map((r) => [String(r.member_id), { memberId: String(r.member_id), checkedInAt: String(r.checked_in_at), checkedInBy: String(r.checked_in_by) }])
  );
  const members: StoredTeamMember[] = sortByRole(mems.rows.map(mapSupabaseMember));
  return {
    teamCode: registration.teamCode,
    teamName: registration.teamName,
    eventTitle: event.title,
    eventDate: event.eventDateLabel,
    venue: event.venueLabel,
    seat: confirmedSeat(registration),
    members: members.map((member) => ({
      id: member.id,
      fullName: member.fullName,
      slotRole: member.slotRole,
      memberRole: member.memberRole,
      participantId: member.participantId,
      college: member.collegeOverride || registration.collegeName,
      academicLevel: member.academicLevel,
      wantsLunch: member.wantsLunch,
      dietType: member.dietType,
      attendance: attendance.get(member.id) ?? null,
    })),
  };
}

export async function markPresent(teamCode: string, memberId: string, actor: string): Promise<AttendanceMark | null> {
  if (!UUID.test(memberId)) return null;
  return withTx(async (c) => {
    const reg = await c.query(
      `select r.* from registrations r join team_members m on m.registration_id = r.id
        where r.team_code = $1 and m.id = $2 for share of r`,
      [teamCode, memberId]
    );
    if (!reg.rows[0] || !confirmedSeat(mapSupabaseRegistration(reg.rows[0]))) return null;
    await c.query('insert into check_in_attendance (member_id, checked_in_by) values ($1,$2) on conflict (member_id) do nothing', [memberId, actor]);
    const mark = await c.query('select member_id, checked_in_at, checked_in_by from check_in_attendance where member_id = $1', [memberId]);
    const r = mark.rows[0];
    return { memberId: String(r.member_id), checkedInAt: String(r.checked_in_at), checkedInBy: String(r.checked_in_by) };
  });
}

export async function attendanceList(page: number): Promise<{ entries: AttendanceEntry[]; hasMore: boolean }> {
  const start = (page - 1) * CHECK_IN_PAGE_SIZE;
  const pool = await db();
  const { rows } = await pool.query(
    `select a.member_id, a.checked_in_at, a.checked_in_by, m.full_name, r.team_name, r.team_code
       from check_in_attendance a
       join team_members m on m.id = a.member_id
       join registrations r on r.id = m.registration_id
      order by a.checked_in_at desc, a.member_id
      limit $1 offset $2`,
    [CHECK_IN_PAGE_SIZE + 1, start]
  );
  return {
    entries: rows.slice(0, CHECK_IN_PAGE_SIZE).map((row) => ({
      memberId: String(row.member_id),
      checkedInAt: String(row.checked_in_at),
      checkedInBy: String(row.checked_in_by),
      fullName: String(row.full_name),
      teamName: String(row.team_name),
      teamCode: String(row.team_code),
    })),
    hasMore: rows.length > CHECK_IN_PAGE_SIZE,
  };
}
