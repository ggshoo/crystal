-- 019: give a daily sticker to a friend (2026-12-16)
-- A gift moves the sticker: it leaves the giver's collection and lands in the
-- friend's. Only daily stickers (the one you pick after checking in) can be
-- given, each one once. Safe to run more than once.

create table if not exists public.sticker_gifts (
  id          uuid primary key default gen_random_uuid(),
  from_user   uuid not null references auth.users(id) on delete cascade,
  to_user     uuid not null references auth.users(id) on delete cascade,
  sticker     text not null check (sticker ~ '^daily:\d{4}-\d{2}-\d{2}(:\d{1,2})?$'),
  created_at  timestamptz not null default now(),
  opened_at   timestamptz,
  emailed_at  timestamptz,
  unique (from_user, sticker),
  check (from_user <> to_user)
);
create index if not exists sticker_gifts_to_user on public.sticker_gifts (to_user);
alter table public.sticker_gifts enable row level security;

-- The giver must have checked in around that day (the sticker is theirs).
create or replace function public.owns_daily(uid uuid, sticker text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.daily_checkins c
    where c.user_id = uid
      and c.occurred_at >= (substring(sticker from 7 for 10))::date - interval '1 day'
      and c.occurred_at <  (substring(sticker from 7 for 10))::date + interval '2 days'
  );
$$;
revoke all on function public.owns_daily(uuid, text) from public, anon;
grant execute on function public.owns_daily(uuid, text) to authenticated;

drop policy if exists "gifts_read_mine" on public.sticker_gifts;
create policy "gifts_read_mine" on public.sticker_gifts for select
  using (auth.uid() in (from_user, to_user));

drop policy if exists "gifts_give_to_friend" on public.sticker_gifts;
create policy "gifts_give_to_friend" on public.sticker_gifts for insert
  with check (
    auth.uid() = from_user
    and public.is_real_user()
    and public.are_friends(from_user, to_user)
    and public.owns_daily(from_user, sticker)
    and opened_at is null and emailed_at is null
  );

-- The friend who got it can only mark it opened.
revoke update on public.sticker_gifts from anon, authenticated;
grant update (opened_at) on public.sticker_gifts to authenticated;
drop policy if exists "gifts_open_mine" on public.sticker_gifts;
create policy "gifts_open_mine" on public.sticker_gifts for update
  using (auth.uid() = to_user) with check (auth.uid() = to_user);
