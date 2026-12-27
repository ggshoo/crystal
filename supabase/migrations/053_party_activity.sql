-- 053: the market's activity board (2026-12-26, Gigi). Safe to run twice.
--
-- "Becky scored 24 at Raclette Rush", "Esther lit a candle at the Cathedral".
-- All guests of the party, first names only, actions only: never a candle's
-- words, which sticker was given, or who sent a Secret Santa gift. Today
-- only (the viewer's day), the latest 5, at most 2 per person. Anyone can
-- turn it off in their profile (profiles.party_activity).

-- 1. The opt-out. On unless someone turns it off.
alter table public.profiles add column if not exists party_activity boolean not null default true;
grant update (party_activity) on public.profiles to authenticated;

-- 2. Today's latest things, for guests of the party.
create or replace function public.party_activity_today(p_party text)
returns table (first_name text, what text, at timestamptz, mine boolean)
language sql stable security definer set search_path = public, auth as $$
  with zone as (
    select coalesce((select p.tz from public.profiles p
      where p.id = auth.uid() and exists (select 1 from pg_timezone_names z where z.name = p.tz)),
      'America/New_York') as tz
  ),
  since as (
    select (date_trunc('day', now() at time zone z.tz)) at time zone z.tz as t from zone z
  ),
  acts as (
    -- Game wins
    select pp.user_id, pp.created_at as at,
           'scored ' || pp.delta || ' at ' || case split_part(pp.reason, ':', 2)
             when 'cheese' then 'Raclette Rush' when 'match' then 'the Toy Workshop'
             when 'rink' then 'the Skating Pond' when 'trivia' then 'the Trivia Tent'
             else 'a game' end as what
    from public.party_points pp, since
    where pp.party_id = p_party and pp.reason like 'game:%' and pp.delta > 0 and pp.created_at >= since.t
    union all
    -- The Glühwein apprentice and master
    select pp.user_id, pp.created_at,
           case when pp.reason like '%advanced%' then 'passed the Glühwein master''s test' else 'became the Glühwein apprentice' end
    from public.party_points pp, since
    where pp.party_id = p_party and pp.reason like 'gluhwein:win:%' and pp.created_at >= since.t
    union all
    -- Giving to Varick (not the two-sticker refill)
    select d.user_id, d.created_at,
           case when d.method = 'points' then 'gave 50 points to Varick' else 'gave a sticker to Varick' end
    from public.party_donations d, since
    where d.party_id = p_party and not coalesce(d.refill, false) and d.created_at >= since.t
    union all
    -- Candles and photo strips
    select e.user_id, e.created_at,
           case e.kind when 'candle' then 'lit a candle at the Cathedral' else 'made a photo strip at the Sticker Booth' end
    from public.party_events e, since
    where e.party_id = p_party and e.kind in ('candle', 'booth_strip') and e.created_at >= since.t
    union all
    -- Opening a Secret Santa gift (never who sent it)
    select s.receiver, s.opened_at, 'opened a Secret Santa gift'
    from public.party_santa s, since
    where s.party_id = p_party and s.opened_at is not null and s.opened_at >= since.t
  ),
  shown as (
    select a.*, row_number() over (partition by a.user_id order by a.at desc) as n
    from acts a
    join public.party_guests g on g.party_id = p_party and g.user_id = a.user_id
    join auth.users u on u.id = a.user_id
    left join public.profiles p on p.id = a.user_id
    where coalesce(p.party_activity, true) and not coalesce(u.is_anonymous, false)
  )
  select split_part(coalesce(nullif(trim(p.display_name), ''), 'Guest'), ' ', 1), s.what, s.at, s.user_id = auth.uid()
  from shown s left join public.profiles p on p.id = s.user_id
  where s.n <= 2
    and public.party_visible(p_party)
    and exists (select 1 from public.party_guests me where me.party_id = p_party and me.user_id = auth.uid())
  order by s.at desc
  limit 5;
$$;
revoke all on function public.party_activity_today(text) from public, anon;
grant execute on function public.party_activity_today(text) to authenticated;

notify pgrst, 'reload schema';
