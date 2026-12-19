-- Limit a guest to one sticker donation per market day. Use the donation
-- timestamp so earlier donations count without changing the ledger.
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
      and (d.created_at at time zone g.tz)::date = public.party_market_day()
  );
$$;
revoke all on function public.party_sticker_donated_today(text) from public, anon;

-- Lock by guest so separate sticker IDs cannot bypass the daily cap.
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
  perform pg_advisory_xact_lock(hashtextextended('party_sticker_donor:' || uid::text, 0));
  if public.party_sticker_donated_today(p_party) then
    raise exception 'daily_sticker_donation_limit';
  end if;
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

create or replace function public.party_soup_state(p_party text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'points', (select coalesce(sum(delta), 0)::int from public.party_points where party_id = p_party and user_id = auth.uid()),
    'points_donated', exists (select 1 from public.party_donations where party_id = p_party and user_id = auth.uid() and method = 'points'),
    'donated_any', exists (select 1 from public.party_donations where party_id = p_party and user_id = auth.uid()),
    'donated_days', coalesce((select jsonb_agg(sticker_day::text order by sticker_day) from public.party_donations where user_id = auth.uid() and method = 'sticker'), '[]'::jsonb),
    'sticker_donated_today', public.party_sticker_donated_today(p_party),
    'community_cents', public.party_community_donations(p_party),
    'crafted_today', exists (select 1 from public.party_soup_crafts where party_id = p_party and user_id = auth.uid() and craft_day = public.party_market_day())
  ) where auth.uid() is not null;
$$;
revoke all on function public.party_soup_state(text) from public, anon;
grant execute on function public.party_soup_state(text) to authenticated;

notify pgrst, 'reload schema';
