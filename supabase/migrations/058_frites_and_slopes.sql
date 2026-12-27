-- 058: Two new booths (2026-12-26, Gigi): Belgian Frites opens Sunday (day 2)
-- and Snow Day Slopes opens Monday (day 3), after the big snow.
--   * games 'fries' and 'ski' join the list each game check allows
--   * points: Frites pays 2 a good cone, up to 30 a shift (15 cones);
--     Slopes pays 1 for every 2 you score, up to 50 a run (a 100 score)
--   * both follow 056's rule (3 full plays a day, then half, up to 100 a day)
--   * the party opens them on their days (booth_days)
-- Changes two game checks, replaces game functions and adds two keys to the
-- party's booth_days. No scores or points change. Safe to run twice.

alter table public.party_scores drop constraint if exists party_scores_game_check;
alter table public.party_scores add constraint party_scores_game_check
  check (game in ('rink', 'match', 'cheese', 'trivia', 'ski', 'fries'));
alter table public.party_plays drop constraint if exists party_plays_game_check;
alter table public.party_plays add constraint party_plays_game_check
  check (game in ('rink', 'match', 'cheese', 'trivia', 'ski', 'fries'));

create or replace function public.party_game_points(p_game text, p_level text, p_result numeric)
returns int language sql immutable set search_path = public as $$
  select case
    when p_result is null or p_result < 0 then 0
    -- 1 point per 25 score, up to 60 points (a 1500 score).
    when p_game = 'rink' then least(p_result, 1500)::int / 25
    -- A finished match: 20 points, plus 1 for every 2 seconds left of 60 (up to 49).
    when p_game = 'match' then case when p_result between 1 and 60 then 20 + floor((60 - p_result) / 2)::int else 0 end
    -- 2 points an order, up to 30 points (15 orders).
    when p_game = 'cheese' then least(p_result, 15)::int * 2
    -- 5 a right answer on Easy, 10 on Hard, up to the 30 questions in a game.
    when p_game = 'trivia' then least(p_result, 30)::int * case when p_level = 'hard' then 10 else 5 end
    -- 2 points a good cone, up to 30 points (15 cones).
    when p_game = 'fries' then least(p_result, 15)::int * 2
    -- 1 point for every 2 scored, up to 50 points (a 100 score).
    when p_game = 'ski' then least(p_result, 100)::int / 2
    else 0
  end;
$$;

create or replace function public.party_start_game(p_party text, p_game text)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  bal int;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if p_game not in ('rink', 'match', 'cheese', 'ski', 'fries') then raise exception 'unknown game'; end if;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not a guest'; end if;
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));
  select coalesce(sum(delta), 0) into bal from public.party_points where party_id = p_party and user_id = uid;
  if bal < 10 then raise exception 'not enough points'; end if;
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, uid, -10, 'play:' || p_game);
  insert into public.party_plays (party_id, user_id, game) values (p_party, uid, p_game);
  return bal - 10;
end $$;
revoke all on function public.party_start_game(text, text) from public, anon;
grant execute on function public.party_start_game(text, text) to authenticated;

create or replace function public.party_submit_score(p_party text, p_game text, p_level text, p_result numeric)
returns table (best numeric, points_earned int, points_total int)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  lvl text := coalesce(p_level, '');
  pts int;
  since timestamptz;
  plays_today int;
  got_today int;
  play bigint;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests g where g.party_id = p_party and g.user_id = uid) then raise exception 'not a guest'; end if;
  if p_game not in ('rink', 'match', 'cheese', 'trivia', 'ski', 'fries') then raise exception 'unknown game'; end if;
  if (p_game = 'trivia') <> (lvl in ('easy', 'hard')) or (p_game <> 'trivia' and lvl <> '') then raise exception 'unknown level'; end if;
  if p_result is null or p_result < 0 or p_result > 100000 then raise exception 'invalid result'; end if;

  -- One at a time per guest (same lock as donations), so the daily rule holds.
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));

  -- Every game costs 10 points to play (2026-12-19): a score only counts
  -- against a paid play of the same game from the last 2 hours, used once.
  update public.party_plays set used_at = now()
   where id = (select id from public.party_plays
                where party_id = p_party and user_id = uid and game = p_game and used_at is null
                  and started_at > now() - interval '2 hours'
                order by started_at limit 1)
  returning id into play;
  if play is null then raise exception 'pay 10 points to play first'; end if;

  pts := public.party_game_points(p_game, lvl, p_result);
  -- Each game, each day (your time zone, 2026-12-26, Gigi): full points for
  -- your first 3 plays, half after that, up to 100 points a day per game.
  -- Replaces the hidden 120 a day shared by every game.
  select (date_trunc('day', now() at time zone z.tz)) at time zone z.tz into since
    from (select coalesce((select p.tz from public.profiles p
            where p.id = uid and exists (select 1 from pg_timezone_names n where n.name = p.tz)),
            'America/New_York') as tz) z;
  select count(*) into plays_today from public.party_plays
   where party_id = p_party and user_id = uid and game = p_game and used_at >= since and id <> play;
  select coalesce(sum(delta), 0) into got_today from public.party_points
   where party_id = p_party and user_id = uid and reason = 'game:' || p_game and created_at >= since;
  if plays_today >= 3 then pts := pts / 2; end if;
  pts := greatest(0, least(pts, 100 - got_today));

  insert into public.party_scores (party_id, user_id, game, level, best, points, plays)
  values (p_party, uid, p_game, lvl, p_result, pts, 1)
  on conflict (party_id, user_id, game, level) do update set
    best = case when p_game = 'match' then least(party_scores.best, excluded.best) else greatest(party_scores.best, excluded.best) end,
    points = party_scores.points + excluded.points,
    plays = party_scores.plays + 1,
    updated_at = now();
  if pts > 0 then
    insert into public.party_points (party_id, user_id, delta, reason) values (p_party, uid, pts, 'game:' || p_game);
  end if;
  return query
    select s.best, pts, (select coalesce(sum(delta), 0)::int from public.party_points where party_id = p_party and user_id = uid)
      from public.party_scores s
     where s.party_id = p_party and s.user_id = uid and s.game = p_game and s.level = lvl;
end $$;
revoke all on function public.party_submit_score(text, text, text, numeric) from public, anon;
grant execute on function public.party_submit_score(text, text, text, numeric) to authenticated;

-- What each game has paid you today, and how many plays, for the booth line.
create or replace function public.party_game_today(p_party text)
returns table (game text, plays int, points int)
language sql stable security definer set search_path = public as $$
  with zone as (
    select coalesce((select p.tz from public.profiles p
      where p.id = auth.uid() and exists (select 1 from pg_timezone_names n where n.name = p.tz)),
      'America/New_York') as tz
  ), since as (
    select (date_trunc('day', now() at time zone z.tz)) at time zone z.tz as t from zone z
  ), g(game) as (values ('rink'), ('match'), ('cheese'), ('trivia'), ('ski'), ('fries'))
  select g.game,
    (select count(*)::int from public.party_plays pl, since
      where pl.party_id = p_party and pl.user_id = auth.uid() and pl.game = g.game and pl.used_at >= since.t),
    (select coalesce(sum(pp.delta), 0)::int from public.party_points pp, since
      where pp.party_id = p_party and pp.user_id = auth.uid() and pp.reason = 'game:' || g.game and pp.created_at >= since.t)
  from g;
$$;
revoke all on function public.party_game_today(text) from public, anon;
grant execute on function public.party_game_today(text) to authenticated;

-- The activity board names the new games.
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
             when 'fries' then 'Belgian Frites' when 'ski' then 'the Snow Day Slopes'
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

-- Open the new booths on their days.
update public.parties set booth_days = coalesce(booth_days, '{}'::jsonb) || '{"fries": 2, "ski": 3}'::jsonb
 where id = 'christmas-2026';
