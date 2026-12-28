-- 066 (2026-12-27, Gigi): Snow Day Slopes pays full points for every run,
-- with no daily limit (it opens on the last day). Other games keep the
-- 056 rule: full points for 3 plays a day, then half, up to 100 a day per game.
-- Safe to run twice.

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
  -- Snow Day Slopes on the last day (2026-12-27, Gigi): no daily limit, every run pays in full.
  if p_game <> 'ski' then
    if plays_today >= 3 then pts := pts / 2; end if;
    pts := greatest(0, least(pts, 100 - got_today));
  end if;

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

notify pgrst, 'reload schema';
