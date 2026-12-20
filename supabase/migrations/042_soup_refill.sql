-- 042: out-of-points refill at the Soup Kitchen (2026-12-20, Gigi's call).
-- A guest with fewer than 10 points (too few for any game) can give two daily
-- stickers for 50 points, once per market day. This is on top of the regular
-- one-sticker-a-day gift.
-- Real money: none. Refill rows have amount_cents = 0, so the community total
-- and Gigi's cost don't change (Gigi chose points only, 2026-12-20).
-- Refill stickers are normal 'sticker' rows with refill = true, so they leave
-- the sticker book and can never be given again, like any donated sticker.
-- They don't use up the daily one-sticker gift.
-- Safe to run twice.

alter table public.party_donations add column if not exists refill boolean not null default false;

alter table public.party_donations drop constraint if exists party_donations_sticker_shape;
alter table public.party_donations add constraint party_donations_sticker_shape check (
  (method = 'points' and sticker is null and sticker_day is null and amount_cents in (100, 500) and not refill)
  or (method = 'sticker' and sticker is not null and sticker_day is not null
      and ((not refill and amount_cents = 100) or (refill and amount_cents = 0)))
);

-- The daily one-sticker gift ignores refill rows.
create or replace function public.party_sticker_donated_today(p_party text)
returns boolean language sql stable security definer set search_path = public as $$
  with guest_zone as (
    select coalesce((select p.tz from public.profiles p
      where p.id = auth.uid()
        and exists (select 1 from pg_timezone_names z where z.name = p.tz)),
      'America/New_York') as tz
  )
  select exists (
    select 1 from public.party_donations d cross join guest_zone g
    where d.party_id = p_party
      and d.user_id = auth.uid()
      and d.method = 'sticker'
      and not d.refill
      and (d.created_at at time zone g.tz)::date = public.party_market_day()
  );
$$;
revoke all on function public.party_sticker_donated_today(text) from public, anon;

create or replace function public.party_refilled_today(p_party text)
returns boolean language sql stable security definer set search_path = public as $$
  with guest_zone as (
    select coalesce((select p.tz from public.profiles p
      where p.id = auth.uid()
        and exists (select 1 from pg_timezone_names z where z.name = p.tz)),
      'America/New_York') as tz
  )
  select exists (
    select 1 from public.party_donations d cross join guest_zone g
    where d.party_id = p_party
      and d.user_id = auth.uid()
      and d.method = 'sticker'
      and d.refill
      and (d.created_at at time zone g.tz)::date = public.party_market_day()
  );
$$;
revoke all on function public.party_refilled_today(text) from public, anon;

-- ─── Give two stickers when out of points → +50 points (no money) ───────────
create or replace function public.party_refill_points(p_party text, p_sticker_a text, p_sticker_b text)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  da date := public.daily_sticker_day(p_sticker_a);
  db date := public.daily_sticker_day(p_sticker_b);
  cents_each int := 0;
  bal int;
  d date;
  s text;
begin
  if uid is null then raise exception 'sign_in_required'; end if;
  if not public.party_open_now(p_party) then raise exception 'party_closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not_guest'; end if;
  if da is null or db is null then raise exception 'invalid_sticker'; end if;
  if da = db then raise exception 'refill_two_different'; end if;
  -- Same locks as the sticker gift and the points ledger, so taps can't race.
  perform pg_advisory_xact_lock(hashtextextended('party_sticker_donor:' || uid::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));
  if public.party_refilled_today(p_party) then raise exception 'refill_daily_limit'; end if;
  select coalesce(sum(delta), 0) into bal from public.party_points where party_id = p_party and user_id = uid;
  if bal >= 10 then raise exception 'refill_has_points'; end if;
  foreach s in array array[p_sticker_a, p_sticker_b] loop
    d := public.daily_sticker_day(s);
    if exists (select 1 from public.party_donations where user_id = uid and method = 'sticker' and sticker_day = d) then
      raise exception 'already_donated_sticker';
    end if;
    if exists (select 1 from public.sticker_gifts where from_user = uid and public.daily_sticker_day(sticker) = d) then
      raise exception 'sticker_given_away';
    end if;
    if exists (select 1 from public.party_santa where giver = uid and wrapped_at is not null and public.daily_sticker_day(sticker) = d) then
      raise exception 'sticker_given_away';
    end if;
    if not public.owns_daily(uid, s) then raise exception 'sticker_not_owned'; end if;
    insert into public.party_donations (party_id, user_id, amount_cents, method, sticker, sticker_day, refill)
    values (p_party, uid, cents_each, 'sticker', s, d, true);
  end loop;
  insert into public.party_points (party_id, user_id, delta, reason)
  values (p_party, uid, 50, 'donation:refill:' || da::text || ',' || db::text);
  return public.party_community_donations(p_party);
exception when unique_violation then
  raise exception 'already_donated_sticker';
end $$;
revoke all on function public.party_refill_points(text, text, text) from public, anon;
grant execute on function public.party_refill_points(text, text, text) to authenticated;

-- Soup Kitchen state, plus whether today's refill is used.
create or replace function public.party_soup_state(p_party text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'points', (select coalesce(sum(delta), 0)::int from public.party_points where party_id = p_party and user_id = auth.uid()),
    'points_donated', exists (select 1 from public.party_donations where party_id = p_party and user_id = auth.uid() and method = 'points'),
    'donated_any', exists (select 1 from public.party_donations where party_id = p_party and user_id = auth.uid()),
    'donated_days', coalesce((select jsonb_agg(sticker_day::text order by sticker_day) from public.party_donations where user_id = auth.uid() and method = 'sticker'), '[]'::jsonb),
    'sticker_donated_today', public.party_sticker_donated_today(p_party),
    'refilled_today', public.party_refilled_today(p_party),
    'community_cents', public.party_community_donations(p_party),
    'crafted_today', exists (select 1 from public.party_soup_crafts where party_id = p_party and user_id = auth.uid() and craft_day = public.party_market_day())
  ) where auth.uid() is not null;
$$;
revoke all on function public.party_soup_state(text) from public, anon;
grant execute on function public.party_soup_state(text) to authenticated;

notify pgrst, 'reload schema';
