/** Organiser controls: problem statement release, announcements and the live system check. */
import crypto from 'node:crypto';
import {
  AUDIENCES, MAX_ANNOUNCEMENT_MESSAGE, MAX_ANNOUNCEMENT_TITLE, announcementRecipients,
  type Announcement, type AnnouncementInput, type DeliveryCounts, type DeliveryRow, type PublicAnnouncement,
  type SystemCheck, type SystemReport,
} from '../src/lib/announcements.js';
import { GENBRIDGE_SLUG, HERITAGEPULSE_SLUG, registrationDeadlinePassed } from '../src/lib/defaultEvents.js';
import { STATEMENT_MODES, statementsReleased, type StatementMode } from '../src/lib/statementRelease.js';
import { createCheckInQr, isSmtpConfigured, resolveAppUrl, sendAnnouncementEmail, sendStatementReleaseToTeam, verifySmtpConnection, type SmtpCheckResult } from './email.js';
import { ClientInputError } from './errors.js';
import { ensureDatabaseReady, getPool, isPostgresConfigured } from './pg.js';
import { publicEvent } from './problemStatements.js';
import { isSupabaseConfigured, listAdminDashboardData, listVolunteers, readLocalStore, writeLocalStore } from './store.js';

const UUID = /^[0-9a-f-]{36}$/i;
/** Small enough to finish well inside the serverless time limit. */
const BATCH = 6;
const STATEMENT_BATCH = 30;
const STATEMENT_NOTICE_ID = 'f8c8b3d6-476e-4cb9-97ef-5b63d2602572';
const STATEMENT_NOTICE: AnnouncementInput = {
  title: 'The problem statements are live',
  message: 'The full GenBridge and HeritagePulse briefs are available on the TechHack website.',
  audience: 'active',
  track: 'all',
  recipients: 'members',
  sendEmail: true,
  showOnSite: false,
};

async function pool() {
  await ensureDatabaseReady();
  return getPool();
}

function requireStorage() {
  if (isSupabaseConfigured()) throw new ClientInputError('This needs the PostgreSQL database. Set DATABASE_URL on the server.');
}

// ---------------------------------------------------------------- settings

async function readSetting(key: string): Promise<unknown> {
  if (isPostgresConfigured()) {
    const { rows } = await (await pool()).query('select value from app_settings where key = $1', [key]);
    return rows[0]?.value;
  }
  return isSupabaseConfigured() ? undefined : readLocalStore().settings?.[key];
}

async function writeSetting(key: string, value: unknown): Promise<void> {
  requireStorage();
  if (isPostgresConfigured()) {
    await (await pool()).query(
      `insert into app_settings (key, value) values ($1, $2::jsonb)
       on conflict (key) do update set value = excluded.value, updated_at = now()`,
      [key, JSON.stringify(value)]
    );
    return;
  }
  const store = readLocalStore();
  store.settings = { ...store.settings, [key]: value };
  writeLocalStore(store);
}

export async function getStatementMode(): Promise<StatementMode> {
  const value = await readSetting('statement_mode');
  return STATEMENT_MODES.includes(value as StatementMode) ? (value as StatementMode) : 'auto';
}

export async function setStatementMode(mode: unknown): Promise<StatementMode> {
  if (!STATEMENT_MODES.includes(mode as StatementMode)) throw new ClientInputError('Choose a valid release option.');
  await writeSetting('statement_mode', mode);
  return getStatementMode();
}

// ---------------------------------------------------------------- announcements

export function parseAnnouncement(raw: unknown): AnnouncementInput {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const title = typeof r.title === 'string' ? r.title.replace(/\s+/g, ' ').trim() : '';
  const message = typeof r.message === 'string' ? r.message.replace(/\r\n/g, '\n').trim() : '';
  if (!title || title.length > MAX_ANNOUNCEMENT_TITLE) throw new ClientInputError(`Enter a title of up to ${MAX_ANNOUNCEMENT_TITLE} characters.`);
  if (!message || message.length > MAX_ANNOUNCEMENT_MESSAGE) throw new ClientInputError(`Enter a message of up to ${MAX_ANNOUNCEMENT_MESSAGE} characters.`);
  const audience = AUDIENCES.find((a) => a.key === r.audience)?.key;
  if (!audience) throw new ClientInputError('Choose which teams should receive this.');
  return {
    title, message, audience,
    track: typeof r.track === 'string' && r.track ? r.track.slice(0, 100) : 'all',
    recipients: r.recipients === 'members' ? 'members' : 'leaders',
    sendEmail: r.sendEmail === true,
    showOnSite: r.showOnSite === true,
  };
}

export async function recipientsFor(input: AnnouncementInput) {
  return announcementRecipients((await listAdminDashboardData()).bundles, input);
}

export interface StoredAnnouncement extends Omit<Announcement, 'counts'> {}
export interface StoredDelivery extends DeliveryRow { id: string; announcementId: string; claimedAt?: number }

const noCounts = (): DeliveryCounts => ({ pending: 0, sending: 0, sent: 0, failed: 0 });

function mapRow(row: Record<string, unknown>): StoredAnnouncement {
  return {
    id: String(row.id), title: String(row.title), message: String(row.message),
    audience: row.audience as StoredAnnouncement['audience'], track: String(row.track),
    recipients: row.recipients as StoredAnnouncement['recipients'],
    sendEmail: Boolean(row.send_email), showOnSite: Boolean(row.show_on_site),
    createdBy: String(row.created_by), createdAt: String(row.created_at),
  };
}

export async function createAnnouncement(input: AnnouncementInput, actor: string): Promise<Announcement> {
  requireStorage();
  if (!input.sendEmail && !input.showOnSite) throw new ClientInputError('Choose email, website or both.');
  if (input.sendEmail && !isSmtpConfigured()) throw new ClientInputError('Email is not set up on the server, so nothing was published. Turn off email or add the SMTP settings.');
  const recipients = input.sendEmail ? await recipientsFor(input) : [];
  if (input.sendEmail && !recipients.length) throw new ClientInputError('No team matches this audience, so nothing was published.');

  const id = crypto.randomUUID();
  await saveAnnouncement(id, input, actor, recipients);
  return (await listAnnouncements(id))[0]!;
}

async function saveAnnouncement(
  id: string, input: AnnouncementInput, actor: string, recipients: Awaited<ReturnType<typeof recipientsFor>>
) {
  if (isPostgresConfigured()) {
    const client = await (await pool()).connect();
    try {
      await client.query('begin');
      await client.query(
        `insert into announcements (id, title, message, audience, track, recipients, send_email, show_on_site, created_by)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict (id) do nothing`,
        [id, input.title, input.message, input.audience, input.track, input.recipients, input.sendEmail, input.showOnSite, actor]
      );
      await client.query(
        `insert into announcement_deliveries (announcement_id, email, team_code)
         select $1, email, team_code from unnest($2::text[], $3::text[]) as t(email, team_code)
         on conflict (announcement_id, email, team_code) do nothing`,
        [id, recipients.map((r) => r.email), recipients.map((r) => r.teamCode)]
      );
      await client.query('commit');
    } catch (err) {
      await client.query('rollback').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  } else {
    const store = readLocalStore();
    const items = store.announcements ??= [];
    if (!items.some((item) => item.id === id)) items.push({ ...input, id, createdBy: actor, createdAt: new Date().toISOString() });
    const recipientKey = ({ email, teamCode }: { email: string; teamCode: string }) => JSON.stringify([email, teamCode]);
    const existing = new Set((store.deliveries ?? []).filter((d) => d.announcementId === id).map(recipientKey));
    (store.deliveries ??= []).push(
      ...recipients.filter((r) => !existing.has(recipientKey(r)))
        .map((r) => ({ ...r, id: crypto.randomUUID(), announcementId: id, status: 'pending' as const, error: '' }))
    );
    writeLocalStore(store);
  }
}

export async function listAnnouncements(id?: string): Promise<Announcement[]> {
  if (isPostgresConfigured()) {
    const db = await pool();
    const [items, counts] = await Promise.all([
      db.query(id ? 'select * from announcements where id = $1' : 'select * from announcements order by created_at desc limit 100', id ? [id] : []),
      db.query(id
        ? 'select announcement_id, status, count(*) as n from announcement_deliveries where announcement_id = $1 group by announcement_id, status'
        : 'select announcement_id, status, count(*) as n from announcement_deliveries group by announcement_id, status', id ? [id] : []),
    ]);
    const byId = new Map<string, DeliveryCounts>();
    for (const row of counts.rows) {
      const c = byId.get(String(row.announcement_id)) ?? noCounts();
      c[row.status as keyof DeliveryCounts] = Number(row.n);
      byId.set(String(row.announcement_id), c);
    }
    return items.rows.map((row) => ({ ...mapRow(row), counts: byId.get(String(row.id)) ?? noCounts() }));
  }
  if (isSupabaseConfigured()) return [];
  const store = readLocalStore();
  return [...(store.announcements ?? [])].reverse().filter((a) => !id || a.id === id).map((a) => {
    const counts = noCounts();
    for (const d of store.deliveries ?? []) if (d.announcementId === a.id) counts[d.status] += 1;
    return { ...a, counts };
  });
}

export async function listDeliveries(announcementId: string): Promise<DeliveryRow[]> {
  if (!UUID.test(announcementId)) return [];
  if (isPostgresConfigured()) {
    const { rows } = await (await pool()).query(
      'select email, team_code, status, error from announcement_deliveries where announcement_id = $1 order by team_code, email', [announcementId]
    );
    return rows.map((r) => ({ email: String(r.email), teamCode: String(r.team_code), status: r.status, error: String(r.error) }));
  }
  if (isSupabaseConfigured()) return [];
  return (readLocalStore().deliveries ?? [])
    .filter((d) => d.announcementId === announcementId)
    .map(({ email, teamCode, status, error }) => ({ email, teamCode, status, error }));
}

export async function listPublicAnnouncements(): Promise<PublicAnnouncement[]> {
  if (isPostgresConfigured()) {
    const { rows } = await (await pool()).query(
      'select id, title, message, created_at from announcements where show_on_site order by created_at desc limit 5'
    );
    return rows.map((r) => ({ id: String(r.id), title: String(r.title), message: String(r.message), createdAt: String(r.created_at) }));
  }
  return (await listAnnouncements())
    .filter((a) => a.showOnSite)
    .slice(0, 5)
    .map(({ id, title, message, createdAt }) => ({ id, title, message, createdAt }));
}

export async function setAnnouncementVisible(id: string, visible: boolean): Promise<Announcement> {
  requireStorage();
  if (!UUID.test(id)) throw new ClientInputError('Announcement not found.');
  if (id === STATEMENT_NOTICE_ID) throw new ClientInputError('Use the problem statement release setting for this announcement.');
  if (isPostgresConfigured()) {
    await (await pool()).query('update announcements set show_on_site = $2 where id = $1', [id, visible]);
  } else {
    const store = readLocalStore();
    const item = store.announcements?.find((a) => a.id === id);
    if (item) item.showOnSite = visible;
    writeLocalStore(store);
  }
  const updated = (await listAnnouncements()).find((a) => a.id === id);
  if (!updated) throw new ClientInputError('Announcement not found.');
  return updated;
}

/** Marks rows as "sending" before any mail leaves, so two open admin tabs never email the same address twice. */
async function claim(id: string, retryFailed: boolean, limit: number): Promise<StoredDelivery[]> {
  if (isPostgresConfigured()) {
    const db = await pool();
    if (retryFailed) {
      // A row left in "sending" for minutes belongs to a request that was cut off.
      await db.query(
        `update announcement_deliveries set status = 'pending', error = '' where announcement_id = $1
           and (status = 'failed' or (status = 'sending' and updated_at < now() - interval '3 minutes'))`,
        [id]
      );
    }
    const { rows } = await db.query(
      `update announcement_deliveries set status = 'sending', updated_at = now()
        where id in (select id from announcement_deliveries where announcement_id = $1 and status = 'pending'
                     order by id limit $2 for update skip locked) returning id, email, team_code`,
      [id, limit]
    );
    return rows.map((r) => ({ id: String(r.id), announcementId: id, email: String(r.email), teamCode: String(r.team_code), status: 'sending', error: '' }));
  }
  const store = readLocalStore();
  const mine = (store.deliveries ?? []).filter((d) => d.announcementId === id);
  const now = Date.now();
  if (retryFailed) {
    for (const d of mine) {
      if (d.status === 'failed' || (d.status === 'sending' && now - (d.claimedAt ?? 0) > 180_000)) {
        d.status = 'pending';
        d.error = '';
      }
    }
  }
  const batch = mine.filter((d) => d.status === 'pending').slice(0, limit);
  for (const d of batch) Object.assign(d, { status: 'sending', claimedAt: now });
  writeLocalStore(store);
  return batch;
}

async function finish(delivery: StoredDelivery, sent: boolean, error: string): Promise<void> {
  const status = sent ? 'sent' : 'failed';
  if (isPostgresConfigured()) {
    await (await pool()).query('update announcement_deliveries set status = $2, error = $3, updated_at = now() where id = $1', [delivery.id, status, error]);
    return;
  }
  const store = readLocalStore();
  const row = store.deliveries?.find((d) => d.id === delivery.id);
  if (row) Object.assign(row, { status, error });
  writeLocalStore(store);
}

/** Sends the next few emails. The admin page calls this until nothing is pending. */
export async function sendAnnouncementBatch(id: string, retryFailed: boolean): Promise<Announcement> {
  requireStorage();
  if (!UUID.test(id)) throw new ClientInputError('Announcement not found.');
  const [announcement] = await listAnnouncements(id);
  if (!announcement) throw new ClientInputError('Announcement not found.');
  const statementRelease = id === STATEMENT_NOTICE_ID;
  if (statementRelease && !statementsReleased(Date.now(), await getStatementMode())) return announcement;
  if (!announcement.sendEmail) return announcement;
  const batch = await claim(id, retryFailed, statementRelease ? STATEMENT_BATCH : BATCH);
  if (statementRelease) {
    const byTeam = new Map<string, StoredDelivery[]>();
    for (const delivery of batch) {
      const team = byTeam.get(delivery.teamCode);
      if (team) team.push(delivery);
      else byTeam.set(delivery.teamCode, [delivery]);
    }
    await Promise.all([...byTeam].map(async ([teamCode, deliveries]) => {
      const accepted = await sendStatementReleaseToTeam(teamCode, deliveries.map((delivery) => delivery.email))
        .catch(() => new Set<string>());
      await Promise.all(deliveries.map((delivery) => {
        const sent = accepted.has(delivery.email);
        return finish(delivery, sent, sent ? '' : 'The mail server did not accept this recipient.');
      }));
    }));
  } else {
    await Promise.all(batch.map(async (delivery) => {
      const result = await sendAnnouncementEmail(announcement, delivery);
      await finish(delivery, result.sent, (result.error || '').slice(0, 300));
    }));
  }
  return (await listAnnouncements(id))[0]!;
}

/** The same stored campaign is reconciled on unlock and on scheduled runs. */
export async function notifyStatementRelease(budgetMs = 18_000) {
  const deadline = Date.now() + budgetMs;
  if ((process.env.VERCEL && !isPostgresConfigured()) || isSupabaseConfigured() || !isSmtpConfigured()) return;
  if (!statementsReleased(Date.now(), await getStatementMode())) return;

  const { bundles } = await listAdminDashboardData();
  const recipients = bundles
    .filter(({ event }) => event.slug === GENBRIDGE_SLUG || event.slug === HERITAGEPULSE_SLUG)
    .flatMap((bundle) => announcementRecipients([bundle], STATEMENT_NOTICE));
  if (!recipients.length) return;
  await saveAnnouncement(STATEMENT_NOTICE_ID, STATEMENT_NOTICE, 'Scheduled release', recipients);

  let result = await sendAnnouncementBatch(STATEMENT_NOTICE_ID, true);
  while (result.counts.pending && Date.now() < deadline) {
    const previous = result.counts.pending;
    result = await sendAnnouncementBatch(STATEMENT_NOTICE_ID, false);
    if (result.counts.pending >= previous) break;
  }
  return result.counts;
}

// ---------------------------------------------------------------- system check

let smtpCache: { at: number; result: SmtpCheckResult } | null = null;
async function smtpStatus(fresh: boolean): Promise<SmtpCheckResult> {
  if (!fresh && smtpCache && Date.now() - smtpCache.at < 5 * 60_000) return smtpCache.result;
  const result = await verifySmtpConnection();
  smtpCache = { at: Date.now(), result };
  return result;
}

async function run(id: string, label: string, check: () => Promise<Pick<SystemCheck, 'status' | 'detail'>>): Promise<SystemCheck> {
  try {
    return { id, label, ...(await check()) };
  } catch (err) {
    console.error(`[system-check] ${id}:`, err instanceof Error ? err.message : err);
    const code = (err as { code?: string })?.code;
    return { id, label, status: 'fail', detail: `Not working${code ? ` (${code})` : ''}. See the server log for the cause.` };
  }
}

export async function systemReport(fresh: boolean): Promise<SystemReport> {
  let mode: StatementMode = 'auto';
  const storage = isPostgresConfigured() ? 'postgres' : isSupabaseConfigured() ? 'supabase' : 'local';

  const database = await run('database', 'Database', async () => {
    const started = performance.now();
    if (storage === 'supabase') {
      await listAdminDashboardData();
      return { status: 'warn', detail: 'Connected to Supabase. Announcements and statement unlock need DATABASE_URL.' };
    }
    const probe = crypto.randomUUID();
    await writeSetting('health_probe', probe);
    if ((await readSetting('health_probe')) !== probe) throw new Error('Read-back did not match');
    const ms = Math.round(performance.now() - started);
    return storage === 'local'
      ? { status: 'warn', detail: `Saving to a file on this computer (${ms} ms). The live site needs DATABASE_URL.` }
      : { status: 'ok', detail: `Saved and read back a test value in ${ms} ms.` };
  });
  if (database.status === 'fail') {
    return { checkedAt: new Date().toISOString(), storage, statementMode: mode, statementsReleased: false, checks: [database] };
  }

  mode = await getStatementMode();
  const released = statementsReleased(Date.now(), mode);
  const rest = await Promise.all([
    run('tracks', 'Registration', async () => {
      const { events } = await listAdminDashboardData();
      if (!events.length) return { status: 'fail', detail: 'No tracks were found.' };
      const state = events.map((e) => {
        const why = !e.isOpen ? 'closed manually' : registrationDeadlinePassed(e) ? 'closed by deadline' : e.registrationFull ? 'full' : 'open';
        return `${e.trackTitle}: ${why}`;
      });
      return { status: 'ok', detail: state.join(' · ') };
    }),
    run('statements', 'Problem statements', async () => {
      const { events } = await listAdminDashboardData();
      const shown = events.map((e) => publicEvent(e, Date.now(), mode)).filter((e) => e.slug === 'genbridge' || e.slug === 'heritagepulse');
      const wrong = shown.some((e) => Boolean(e.statementLocked) === released || (!released && e.rulesJson.functionalRequirements.length > 0));
      if (wrong) return { status: 'fail', detail: 'What visitors get does not match the release setting.' };
      return { status: 'ok', detail: released ? 'Unlocked. Visitors can read the full statements.' : 'Locked. Visitors see only the short teaser.' };
    }),
    run('email', 'Email login', async () => {
      const smtp = await smtpStatus(fresh);
      if (smtp.ok) return { status: 'ok', detail: `Signed in to ${smtp.host} as ${smtp.user}. No email was sent.` };
      return smtp.mode === 'unconfigured'
        ? { status: 'warn', detail: 'SMTP is not set up, so teams receive no emails.' }
        : { status: 'fail', detail: `The mail server refused the connection: ${smtp.error}` };
    }),
    run('team-email', 'Team emails', async () => {
      const { bundles } = await listAdminDashboardData();
      const failed = bundles.filter((b) => b.registration.lastEmailStatus === 'failed_or_unconfigured').length;
      return failed
        ? { status: 'warn', detail: `The last status email did not reach ${failed} team(s). Open the team and use Resend Email.` }
        : { status: 'ok', detail: 'No failed status emails.' };
    }),
    run('announcements', 'Announcement emails', async () => {
      const total = (await listAnnouncements()).reduce(
        (sum, a) => ({ failed: sum.failed + a.counts.failed, waiting: sum.waiting + a.counts.pending + a.counts.sending }), { failed: 0, waiting: 0 }
      );
      return total.failed || total.waiting
        ? { status: 'warn', detail: `${total.failed} failed, ${total.waiting} not finished. Open Announcements to continue sending.` }
        : { status: 'ok', detail: 'Nothing is waiting or failed.' };
    }),
    run('qr', 'Check-in QR pass', async () => {
      const qr = await createCheckInQr({
        toEmail: 'check@example.test', teamCode: 'CHECK-001', teamName: 'System check', eventTitle: 'System check', trackTitle: 'Check',
        status: 'verified', totalFee: 0, lunchCount: 0, vegCount: 0, nonVegCount: 0, utrNumber: '', slotNumber: 'A1', groupName: 'Batch A',
        members: [{ slotRole: 'LEAD', fullName: 'Check', memberRole: 'Check', participantId: 'CHECK', academicLevel: 'MCA', wantsLunch: false, dietType: 'NONE' }],
      }, resolveAppUrl());
      return qr?.png.length ? { status: 'ok', detail: 'A sample pass was generated.' } : { status: 'fail', detail: 'The sample pass could not be generated.' };
    }),
    run('volunteers', 'Check-in volunteers', async () => {
      const count = (await listVolunteers()).length;
      return count ? { status: 'ok', detail: `${count} volunteer account(s) ready.` } : { status: 'warn', detail: 'No volunteer accounts yet. Add them before 4 February.' };
    }),
    run('links', 'Links in emails', async () => {
      const url = resolveAppUrl();
      return /localhost|127\.0\.0\.1/.test(url)
        ? { status: 'warn', detail: `Emails link to ${url}, which only opens on this computer. Set APP_URL on the live site.` }
        : { status: 'ok', detail: `Emails link to ${url}.` };
    }),
  ]);
  return { checkedAt: new Date().toISOString(), storage, statementMode: mode, statementsReleased: released, checks: [database, ...rest] };
}
