# Srusti TechHack 3.0 Platform

React + Vite frontend with an Express API for **Srusti TechHack 3.0** (*Virasat Hack — Code the Past. Protect the Future.*), organized by the MCA Department, Srusti Academy of Management and Technology (Autonomous), Bhubaneswar.

## Pre-configured Problem Statements

1. **GenBridge — Knowledge That Must Not Disappear** (`genbridge`)
2. **HeritagePulse — Protect What Makes Us Unique** (`heritagepulse`)

Admins can configure UPI details, upload an official payment QR, adjust fees/capacity, open/close registration, or add additional tracks from `/admin`.

## Local Development Setup

Use Node.js 22 or newer:

```bash
npm install
```

Copy `.env.example` to `.env` and set at least `ADMIN_DEMO_PASSCODE` for local preview mode (JSON persistence in `.data/`):

```bash
npm run dev
```

Open `http://127.0.0.1:3000`.

### Available Routes

- `/` — Problem statement tracks & overview
- `/events/:slug` — Full track details, requirements, and deliverables
- `/register/:slug` — 4-step team registration (2–5 members, lunch add-on, UPI payment proof)
- `/track` — Registration status lookup, proof re-upload, and check-in QR pass download
- `/admin` — Staff verification desk, Excel/PDF/CSV exports, track & UPI QR config, volunteer management, and check-in
- `/volunteer` — Dedicated volunteer QR check-in portal

## Supabase Production Setup

When deploying with Supabase:

1. Create a Supabase project and configure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
2. Run [supabase/schema.sql](supabase/schema.sql) in the Supabase SQL Editor.
3. Run [supabase/hackathon-capacity.sql](supabase/hackathon-capacity.sql) to enforce concurrent track capacity limits.
4. Run [supabase/check-in.sql](supabase/check-in.sql) to create volunteer accounts and check-in attendance tables/RPC.
5. Add your administrator UID to `public.admin_users`.

Existing Supabase installations must apply [the application table permissions migration](supabase/migrations/20261229_restrict_application_tables.sql). The Express API serves events and enforces the problem statement release setting.

## Verification Commands

```bash
npm run lint
npm test
npm run build
npm run check:api
```

## Database (Neon PostgreSQL)

Set `DATABASE_URL` (Neon connection string) in `.env` — or in the Vercel project's environment variables for production.
Storage priority is **Neon/Postgres → Supabase → local JSON file (`.data/`)**.

- `npm run db:migrate` — creates all tables and seeds the default tracks (also runs automatically on first request).
- `npm run test:e2e` — runs the full registration → payment proof → admin review → check-in flow against the configured database and deletes everything it created. Emails are disabled for the run.
- Payment screenshots and track QR images are stored in Postgres (`proof_files`, `event_assets`); no object storage is required.
- Admin sign-in uses `ADMIN_DEMO_PASSCODE`; check-in volunteers are managed from the admin dashboard.
