-- 027: Varwick Soup Kitchen donations, made safe (2026-12-17).
--
-- Migration 024 was never run on the live database (checked 2026-12-17 with
-- to_regprocedure: none of its functions or tables existed). Run 024 first,
-- then this file, in the same SQL Editor run. This file replaces 024's
-- donation and soup functions and fixes:
--   * owns_daily compared d.sticker = sticker, which Postgres reads as the
--     column compared to itself, so one donated sticker made every other
--     sticker look not owned. It now uses $1/$2.
--   * A daily sticker id is 'daily:YYYY-MM-DD' or 'daily:YYYY-MM-DD:N' when a
--     different design was picked (lib/book.ts dailyFor). 024 keyed donations
--     on the full id, so one day could be donated several times under
--     ':0', ':1', ... It now keys on the day.
--   * Donations could race (two taps at once) and the points rule was only
--     checked, not enforced. Both now take a lock and have unique indexes.
--   * A sticker already given to a friend or wrapped for Secret Santa could
--     still be donated.
--   * Friends could read each other's donations, which show check-in dates.
--     Donations are now visible to their owner only; the total comes from
--     party_community_donations.
--   * The soup card sticker (party_earn 'soup') could be claimed without
--     making a soup bowl.
--   * The soup bowl day was the UTC date. It is now the market day in the
--     guest's own time zone (profiles.tz), or New York time if unknown.
--
-- Rules kept from the app: one points donation per guest per party (50
-- points to $5); any number of sticker donations, each day's sticker once
-- ($1); one soup bowl a market day, after any donation.
--
-- Error messages are short codes the app turns into plain words
-- (lib/party.ts donationError). Safe to run more than once.

-- ─── Sticker ids ────────────────────────────────────────────────────────────
-- The day a daily sticker belongs to, or null if the id isn't a daily sticker.
create or replace function public.daily_sticker_day(p_sticker text)
returns date language plpgsql immutable set search_path = public as $$
begin
  if p_sticker is null or p_sticker !~ '^daily:\d{4}-\d{2}-\d{2}(:\d{1,2})?$' then
    return null;
  end if;
  return substring(p_sticker from 7 for 10)::date;
exception when others then
  return null;  -- e.g. daily:2026-02-30
end $$;
revoke all on function public.daily_sticker_day(text) from public, anon;
grant execute on function public.daily_sticker_day(text) to authenticated;

-- ─── Donation ledger ───────────────────────────────────────────────────────
alter table public.party_donations add column if not exists sticker_day date;
update public.party_donations
   set sticker_day = public.daily_sticker_day(sticker)
 where method = 'sticker' and sticker_day is null;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'party_donations_sticker_shape') then
    alter table public.party_donations add constraint party_donations_sticker_shape check (
      (method = 'points' and sticker is null and sticker_day is null and amount_cents = 500)
      or (method = 'sticker' and sticker is not null and sticker_day is not null and amount_cents = 100)
    );
  end if;
end $$;

-- One points donation per guest per party.
create unique index if not exists party_donations_points_once
  on public.party_donations (party_id, user_id) where method = 'points';
-- Each day's sticker can be donated once, ever, whatever design id it has.
create unique index if not exists party_donations_sticker_day_once
  on public.party_donations (user_id, sticker_day) where method = 'sticker';

-- Only the donor reads their own donations. No one writes them directly.
alter table public.party_donations enable row level security;
drop policy if exists "party_donations_read" on public.party_donations;
create policy "party_donations_read" on public.party_donations
  for select using (user_id = auth.uid());
revoke insert, update, delete on public.party_donations from anon, authenticated;

-- ─── Owning a daily sticker ────────────────────────────────────────────────
-- A check-in on that day in any time zone (UTC-12 to UTC+14), and that day's
-- sticker not donated. Used by gifts (019), Secret Santa (021) and donations.
create or replace function public.owns_daily(uid uuid, sticker text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.daily_sticker_day($2) is not null
    and exists (
      select 1 from public.daily_checkins c
      where c.user_id = $1
        and c.occurred_at >= (public.daily_sticker_day($2)::timestamp at time zone 'UTC') - interval '14 hours'
        and c.occurred_at <  ((public.daily_sticker_day($2) + 1)::timestamp at time zone 'UTC') + interval '12 hours'
    )
    and not exists (
      select 1 from public.party_donations d
      where d.user_id = $1 and d.method = 'sticker' and d.sticker_day = public.daily_sticker_day($2)
    );
$$;
revoke all on function public.owns_daily(uuid, text) from public, anon;
grant execute on function public.owns_daily(uuid, text) to authenticated;

-- ─── Community total ───────────────────────────────────────────────────────
create or replace function public.party_community_donations(p_party text)
returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount_cents), 0)::int from public.party_donations where party_id = p_party;
$$;
revoke all on function public.party_community_donations(text) from public, anon;
grant execute on function public.party_community_donations(text) to authenticated;

-- ─── Donate 50 points → $5 ─────────────────────────────────────────────────
create or replace function public.party_donate_points(p_party text)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  bal int;
begin
  if uid is null then raise exception 'sign_in_required'; end if;
  if not public.party_open_now(p_party) then raise exception 'party_closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not_guest'; end if;
  -- One at a time per guest, so two taps can't both pass the checks.
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));
  if exists (select 1 from public.party_donations where party_id = p_party and user_id = uid and method = 'points') then
    raise exception 'already_donated_points';
  end if;
  select coalesce(sum(delta), 0) into bal from public.party_points where party_id = p_party and user_id = uid;
  if bal < 50 then raise exception 'not_enough_points'; end if;
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, uid, -50, 'donation:warming-center:$5');
  insert into public.party_donations (party_id, user_id, amount_cents, method) values (p_party, uid, 500, 'points');
  return public.party_community_donations(p_party);
exception when unique_violation then
  raise exception 'already_donated_points';
end $$;
revoke all on function public.party_donate_points(text) from public, anon;
grant execute on function public.party_donate_points(text) to authenticated;

-- ─── Donate a daily sticker → $1 ───────────────────────────────────────────
create or replace function public.party_donate_sticker(p_party text, p_sticker text)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  d date := public.daily_sticker_day(p_sticker);
begin
  if uid is null then raise exception 'sign_in_required'; end if;
  if not public.party_open_now(p_party) then raise exception 'party_closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not_guest'; end if;
  if d is null then raise exception 'invalid_sticker'; end if;
  perform pg_advisory_xact_lock(hashtextextended('party_sticker:' || uid::text || ':' || d::text, 0));
  if exists (select 1 from public.party_donations where user_id = uid and method = 'sticker' and sticker_day = d) then
    raise exception 'already_donated_sticker';
  end if;
  if exists (select 1 from public.sticker_gifts where from_user = uid and public.daily_sticker_day(sticker) = d) then
    raise exception 'sticker_given_away';
  end if;
  if exists (select 1 from public.party_santa where giver = uid and wrapped_at is not null and public.daily_sticker_day(sticker) = d) then
    raise exception 'sticker_given_away';
  end if;
  if not public.owns_daily(uid, p_sticker) then raise exception 'sticker_not_owned'; end if;
  insert into public.party_donations (party_id, user_id, amount_cents, method, sticker, sticker_day)
  values (p_party, uid, 100, 'sticker', p_sticker, d);
  return public.party_community_donations(p_party);
exception when unique_violation then
  raise exception 'already_donated_sticker';
end $$;
revoke all on function public.party_donate_sticker(text, text) from public, anon;
grant execute on function public.party_donate_sticker(text, text) to authenticated;

-- ─── Customer soup bowl: one a market day, after donating ─────────────────
-- The market day is today's date in the guest's time zone.
create or replace function public.party_market_day()
returns date language sql stable security definer set search_path = public as $$
  select (now() at time zone coalesce(
    (select p.tz from public.profiles p
      where p.id = auth.uid() and exists (select 1 from pg_timezone_names z where z.name = p.tz)),
    'America/New_York'))::date;
$$;
revoke all on function public.party_market_day() from public, anon;
grant execute on function public.party_market_day() to authenticated;

create or replace function public.party_make_soup_sticker(p_party text)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign_in_required'; end if;
  if not public.party_open_now(p_party) then raise exception 'party_closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not_guest'; end if;
  if not exists (select 1 from public.party_donations where party_id = p_party and user_id = uid) then raise exception 'donate_first'; end if;
  insert into public.party_soup_crafts (party_id, user_id, craft_day) values (p_party, uid, public.party_market_day());
  return true;
exception when unique_violation then
  return false;  -- already made today's bowl
end $$;
revoke all on function public.party_make_soup_sticker(text) from public, anon;
grant execute on function public.party_make_soup_sticker(text) to authenticated;
revoke insert, update, delete on public.party_soup_crafts from anon, authenticated;

-- ─── Everything the Soup Kitchen shows, for the signed-in guest only ──────
create or replace function public.party_soup_state(p_party text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'points', (select coalesce(sum(delta), 0)::int from public.party_points where party_id = p_party and user_id = auth.uid()),
    'points_donated', exists (select 1 from public.party_donations where party_id = p_party and user_id = auth.uid() and method = 'points'),
    'donated_any', exists (select 1 from public.party_donations where party_id = p_party and user_id = auth.uid()),
    'donated_days', coalesce((select jsonb_agg(sticker_day::text order by sticker_day) from public.party_donations where user_id = auth.uid() and method = 'sticker'), '[]'::jsonb),
    'community_cents', public.party_community_donations(p_party),
    'crafted_today', exists (select 1 from public.party_soup_crafts where party_id = p_party and user_id = auth.uid() and craft_day = public.party_market_day())
  ) where auth.uid() is not null;
$$;
revoke all on function public.party_soup_state(text) from public, anon;
grant execute on function public.party_soup_state(text) to authenticated;

-- ─── Party card: the soup slot needs a soup bowl ──────────────────────────
-- Same as 021, plus the soup line.
create or replace function public.party_earn(p_party text, p_slot text)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests g where g.party_id = p_party and g.user_id = auth.uid()) then raise exception 'not a guest'; end if;
  if p_slot = 'prize' then raise exception 'the prize comes from a full card'; end if;
  -- Game slots need a matching result on the server.
  if p_slot = 'rink' and not exists (select 1 from public.party_scores where party_id = p_party and user_id = auth.uid() and game = 'rink' and best >= 300) then raise exception 'score 300 first'; end if;
  if p_slot = 'match' and not exists (select 1 from public.party_scores where party_id = p_party and user_id = auth.uid() and game = 'match' and best <= 60) then raise exception 'win a match first'; end if;
  if p_slot = 'cheese' and not exists (select 1 from public.party_scores where party_id = p_party and user_id = auth.uid() and game = 'cheese' and best >= 1) then raise exception 'fill a raclette order first'; end if;
  if p_slot = 'trivia' and not exists (select 1 from public.party_scores where party_id = p_party and user_id = auth.uid() and game = 'trivia' and best >= 5) then raise exception 'get 5 right first'; end if;
  if p_slot = 'soup' and not exists (select 1 from public.party_soup_crafts where party_id = p_party and user_id = auth.uid()) then raise exception 'make a soup bowl first'; end if;
  insert into public.party_card (party_id, user_id, slot) values (p_party, auth.uid(), p_slot) on conflict do nothing;
  select count(*) into n from public.party_card where party_id = p_party and user_id = auth.uid()
    and slot in ('gifts', 'santa', 'wish', 'soup', 'rink', 'gluhwein', 'cheese', 'match', 'booth');
  if n >= 9 then
    insert into public.party_card (party_id, user_id, slot) values (p_party, auth.uid(), 'prize') on conflict do nothing;
  end if;
  return n;
end $$;
revoke all on function public.party_earn(text, text) from public, anon;
grant execute on function public.party_earn(text, text) to authenticated;

-- Ask PostgREST to pick up the new functions right away.
notify pgrst, 'reload schema';
