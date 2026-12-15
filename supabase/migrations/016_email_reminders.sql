-- 016: email reminders (2026-12-15)
-- A short email in the afternoon, only when it matters: a streak that would
-- end today, or a milestone one check-in away. Never on a day you've already
-- checked in. On for signed-in accounts (not guests); one click turns it off.

alter table public.profiles
  add column if not exists email_reminders  boolean not null default true,
  add column if not exists tz               text,
  add column if not exists reminder_sent_on date,
  add column if not exists reminder_ignored int not null default 0,
  add column if not exists unsub_token      uuid not null default gen_random_uuid();

-- The app may set these two for its own row (RLS already limits rows).
grant update (email_reminders, tz) on public.profiles to authenticated;

-- For the reminder job only (it runs with the service role).
create or replace function public.reminder_candidates()
returns table (id uuid, email text, display_name text, tz text, reminder_sent_on date, reminder_ignored int, unsub_token uuid)
language sql security definer set search_path = public, auth as $$
  select p.id, u.email, p.display_name, coalesce(p.tz, 'America/New_York'),
         p.reminder_sent_on, p.reminder_ignored, p.unsub_token
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.email_reminders
    and coalesce(u.email, '') <> ''
    and not coalesce(u.is_anonymous, false)
$$;
revoke all on function public.reminder_candidates() from public, anon, authenticated;

-- One-click unsubscribe from the link in each email.
create or replace function public.unsubscribe_reminders(token uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email_reminders = false where unsub_token = token;
  return found;
end;
$$;
revoke all on function public.unsubscribe_reminders(uuid) from public, anon, authenticated;

-- The hourly job's password, made here and kept in Supabase Vault so nobody
-- has to copy it around. The cron job and the reminder function both read it.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'crystal_cron_secret') then
    perform vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'crystal_cron_secret');
  end if;
end $$;

create or replace function public.reminder_cron_secret()
returns text language sql security definer set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'crystal_cron_secret' limit 1
$$;
revoke all on function public.reminder_cron_secret() from public, anon, authenticated;
