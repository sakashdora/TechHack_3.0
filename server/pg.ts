import { createHash } from 'node:crypto';
import pg from 'pg';
import { FULL_EVENTS } from './problemStatements.js';

const { Pool, types } = pg;

// Return timestamps as ISO strings and bigint (count) as numbers so rows map like the Supabase ones.
types.setTypeParser(1184, (value: string) => new Date(value).toISOString());
types.setTypeParser(1114, (value: string) => new Date(`${value}Z`).toISOString());
types.setTypeParser(20, (value: string) => Number(value));

export function isPostgresConfigured(): boolean {
  return /^postgres(ql)?:\/\//i.test(process.env.DATABASE_URL || '');
}

/** node-postgres does not implement channel_binding; the TLS session is still verified. */
function connectionString(): string {
  const url = new URL(process.env.DATABASE_URL!);
  url.searchParams.delete('channel_binding');
  url.searchParams.delete('sslmode');
  return url.toString();
}

let pool: pg.Pool | null = null;

export function getPool(): pg.Pool {
  if (!isPostgresConfigured()) throw new Error('DATABASE_URL is not configured.');
  if (!pool) {
    pool = new Pool({
      connectionString: connectionString(),
      ssl: { rejectUnauthorized: true },
      max: process.env.VERCEL ? 3 : 10,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 15_000,
    });
    pool.on('error', (err) => console.error('Postgres pool error:', err.message));
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) await pool.end();
  pool = null;
  readyPromise = null;
}

export const SCHEMA_SQL = `
create table if not exists api_rate_limits (
  bucket text primary key,
  hits integer not null,
  expires_at timestamptz not null
);
create index if not exists api_rate_limits_expiry on api_rate_limits (expires_at);

create extension if not exists pgcrypto;

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  subtitle text not null default '',
  track_title text not null,
  event_type text not null default 'hackathon_team',
  max_teams integer not null default 30 check (max_teams > 0),
  base_fee integer not null default 299 check (base_fee >= 0),
  lunch_fee integer not null default 100 check (lunch_fee >= 0),
  prize_pool_total integer not null default 15000 check (prize_pool_total >= 0),
  prize_breakdown jsonb not null default '[]'::jsonb,
  qr_image_url text not null default '',
  upi_vpa text,
  upi_payee_name text default 'Srusti Academy of Management and Technology',
  event_date_label text not null default 'Dates to be announced',
  registration_deadline text not null default 'Open until slots fill',
  venue_label text not null default 'Srusti Academy of Management and Technology Campus',
  rules_json jsonb not null default '{}'::jsonb,
  is_open boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists registrations (
  id uuid primary key default gen_random_uuid(),
  team_code text not null unique,
  event_id uuid not null references events(id) on delete restrict,
  team_name text not null,
  project_title text not null default '',
  registration_details jsonb not null default '{}'::jsonb,
  college_name text not null,
  leader_phone text not null,
  leader_email text not null,
  member_count integer not null default 3 check (member_count >= 2 and member_count <= 5),
  lunch_count integer not null default 0 check (lunch_count >= 0 and lunch_count <= 5),
  veg_count integer not null default 0 check (veg_count >= 0 and veg_count <= 5),
  non_veg_count integer not null default 0 check (non_veg_count >= 0 and non_veg_count <= 5),
  base_fee integer not null default 299,
  lunch_total integer not null default 0,
  total_fee integer not null check (total_fee >= 0),
  status text not null default 'pending' check (status in ('pending','verified','rejected','reupload_required','waitlisted')),
  slot_number text,
  group_name text,
  eligibility_confirmed boolean not null default false,
  rules_confirmed boolean not null default false,
  consent_confirmed boolean not null default false,
  rejection_reason text,
  last_email_status text default 'none',
  last_email_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists idx_registrations_event_team_name
  on registrations (event_id, lower(team_name)) where status <> 'rejected';
create index if not exists idx_registrations_event on registrations (event_id, status);
create index if not exists idx_registrations_leader_phone on registrations (leader_phone);

create table if not exists team_members (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references registrations(id) on delete cascade,
  event_id uuid not null references events(id) on delete cascade,
  slot_role text not null check (slot_role in ('LEAD','M2','M3','M4','M5')),
  full_name text not null,
  member_role text not null,
  participant_id text not null,
  academic_level text not null default 'MCA',
  college_override text,
  participant_profile jsonb not null default '{}'::jsonb,
  wants_lunch boolean not null default false,
  diet_type text not null default 'NONE' check (diet_type in ('VEG','NON_VEG','NONE')),
  created_at timestamptz not null default now()
);
create unique index if not exists idx_team_members_event_participant_id
  on team_members (event_id, lower(participant_id));
create index if not exists idx_team_members_registration on team_members (registration_id);

create table if not exists payment_proofs (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references registrations(id) on delete cascade,
  utr_number text not null,
  upi_app text not null default 'UPI',
  paid_amount integer not null check (paid_amount >= 0),
  screenshot_path text not null,
  file_sha256 text not null,
  review_status text not null default 'pending' check (review_status in ('pending','approved','rejected','reupload_required')),
  rejection_reason text,
  verified_by text,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists idx_payment_proofs_utr_unique
  on payment_proofs (upper(utr_number)) where review_status <> 'rejected';
create unique index if not exists idx_payment_proofs_sha256_unique
  on payment_proofs (file_sha256) where review_status <> 'rejected';
create index if not exists idx_payment_proofs_registration on payment_proofs (registration_id, created_at desc);

-- Payment screenshots live in the database (no object storage needed).
create table if not exists proof_files (
  proof_id uuid primary key references payment_proofs(id) on delete cascade,
  mime text not null,
  data bytea not null
);

-- Uploaded QR images for tracks.
create table if not exists event_assets (
  name text primary key,
  mime text not null,
  data bytea not null,
  created_at timestamptz not null default now()
);

create table if not exists payment_audit_logs (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references registrations(id) on delete cascade,
  actor_label text not null default 'SYSTEM',
  action text not null check (action in ('SUBMIT','REUPLOAD','APPROVE','REJECT','REQUEST_REUPLOAD','EMAIL_SENT','EMAIL_FAIL','REFUNDED')),
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_registration on payment_audit_logs (registration_id, created_at desc);

create table if not exists check_in_volunteers (
  login_id text primary key check (login_id ~ '^[a-z0-9][a-z0-9._-]{2,31}$'),
  password_hash text not null,
  session_version uuid
);

create table if not exists check_in_attendance (
  member_id uuid primary key references team_members(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  checked_in_by text not null
);
create index if not exists idx_check_in_attendance_time on check_in_attendance (checked_in_at desc, member_id);

create table if not exists app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists announcements (
  id uuid primary key,
  title text not null,
  message text not null,
  audience text not null,
  track text not null default 'all',
  recipients text not null default 'leaders',
  send_email boolean not null default false,
  show_on_site boolean not null default false,
  created_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists announcement_deliveries (
  id bigint generated always as identity primary key,
  announcement_id uuid not null references announcements(id) on delete cascade,
  email text not null,
  team_code text not null,
  status text not null default 'pending' check (status in ('pending','sending','sent','failed')),
  error text not null default '',
  updated_at timestamptz not null default now()
);
create unique index if not exists announcement_deliveries_per_team
  on announcement_deliveries (announcement_id, email, team_code);
alter table announcement_deliveries
  drop constraint if exists announcement_deliveries_announcement_id_email_key;
`;

let readyPromise: Promise<void> | null = null;
const schemaRevision = createHash('sha256').update(SCHEMA_SQL).update(JSON.stringify(FULL_EVENTS)).digest('hex');
const schemaRevisionKey = `schema_revision:${schemaRevision}`;

/** Ensures this schema revision is applied before the process serves database requests. */
export function ensureDatabaseReady(): Promise<void> {
  if (!readyPromise) {
    readyPromise = migrate().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

async function migrate(): Promise<void> {
  const client = await getPool().connect();
  try {
    await client.query('begin');
    await client.query("set local lock_timeout = '8s'");
    await client.query("set local statement_timeout = '20s'");
    // Transaction poolers preserve the connection until commit. Use the two-key
    // namespace so stale session locks from previous deployments cannot block it.
    await client.query('select pg_advisory_xact_lock(727001, 1)');
    const settings = await client.query("select to_regclass('app_settings') is not null as present");
    const applied = settings.rows[0].present
      ? await client.query('select 1 from app_settings where key = $1', [schemaRevisionKey])
      : null;
    if (!applied?.rowCount) {
      await client.query(SCHEMA_SQL);
      for (const evt of FULL_EVENTS) {
        await client.query(
          `insert into events (slug,title,subtitle,track_title,event_type,max_teams,base_fee,lunch_fee,prize_pool_total,
             prize_breakdown,qr_image_url,upi_vpa,upi_payee_name,event_date_label,registration_deadline,venue_label,rules_json,is_open)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
           on conflict (slug) do nothing`,
          [
            evt.slug, evt.title, evt.subtitle, evt.trackTitle, evt.eventType, evt.maxTeams, evt.baseFee, evt.lunchFee,
            evt.prizePoolTotal, JSON.stringify(evt.prizeBreakdown), evt.qrImageUrl, evt.upiVpa || null,
            evt.upiPayeeName, evt.eventDateLabel, evt.registrationDeadline, evt.venueLabel,
            JSON.stringify(evt.rulesJson), evt.isOpen,
          ]
        );
      }
      await client.query("insert into app_settings (key, value) values ($1, 'true'::jsonb)", [schemaRevisionKey]);
    }
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
