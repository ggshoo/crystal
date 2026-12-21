-- 045: phone notifications (2026-12-21).
-- Each phone that allows notifications saves its Expo push token here.
-- The hourly send-reminders job sends a phone notification instead of an
-- email to anyone with a token. Safe to run twice.

create table if not exists public.push_tokens (
  token      text primary key check (token ~ '^Expo(nent)?PushToken\[[^\]]{10,200}\]$'),
  user_id    uuid not null references auth.users(id) on delete cascade,
  platform   text check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user on public.push_tokens (user_id);

-- Only the server functions below and the service role touch this table.
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;

-- Save this phone's token for the signed-in person. A phone that switched
-- accounts moves its token to the new person.
create or replace function public.save_push_token(p_token text, p_platform text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  insert into public.push_tokens (token, user_id, platform, updated_at)
  values (p_token, auth.uid(), p_platform, now())
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
  return true;
end;
$$;
revoke all on function public.save_push_token(text, text) from public, anon;
grant execute on function public.save_push_token(text, text) to authenticated;

-- Forget this phone's token (sign out).
create or replace function public.forget_push_token(p_token text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
  return found;
end;
$$;
revoke all on function public.forget_push_token(text) from public, anon;
grant execute on function public.forget_push_token(text) to authenticated;

-- Guests have no email, so reminder_candidates() leaves them out. Guests who
-- allowed phone notifications get phone reminders too (the reminders switch
-- still turns them off).
create or replace function public.push_guest_candidates()
returns table (id uuid, display_name text, tz text, reminder_sent_on date, reminder_ignored int)
language sql security definer set search_path = public, auth as $$
  select p.id, p.display_name, coalesce(p.tz, 'America/New_York'), p.reminder_sent_on, p.reminder_ignored
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.email_reminders
    and (coalesce(u.is_anonymous, false) or coalesce(u.email, '') = '')
    and exists (select 1 from public.push_tokens t where t.user_id = p.id)
$$;
revoke all on function public.push_guest_candidates() from public, anon, authenticated;
