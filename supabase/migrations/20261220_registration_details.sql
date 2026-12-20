-- Preserve existing registrations while adding the expanded form and rules acknowledgement.
alter table public.registrations
  add column if not exists registration_details jsonb not null default '{}'::jsonb;
