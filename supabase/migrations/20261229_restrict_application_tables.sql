-- The server uses the service role for application data and Supabase Auth for sign-in.
begin;

revoke all on public.events, public.admin_users, public.registrations, public.team_members,
  public.payment_proofs, public.payment_audit_logs from public, anon, authenticated;
grant select, insert, update, delete on public.events, public.admin_users, public.registrations, public.team_members,
  public.payment_proofs, public.payment_audit_logs to service_role;
drop policy if exists "Public can view open events" on public.events;

notify pgrst, 'reload schema';
commit;
