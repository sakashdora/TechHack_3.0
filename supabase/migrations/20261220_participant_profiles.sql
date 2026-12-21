alter table public.team_members
  add column if not exists participant_profile jsonb not null default '{}'::jsonb;
