-- 028: rebalance the Christmas market points economy (2026-12-17).
--
-- First written as 027_party_points_balance.sql (commit d78a135). Renamed to
-- 028 because 027_party_donations_repair.sql was already applied as 027.
-- Run after 027. Safe to run more than once.
--
-- One shared rolling 24-hour cap of 120 new game points across all games.
-- Rewards (the server decides; the app only sends the result):
--   Skating Pond      1 point per 25 rink score, up to 60 a run
--                     (a 300 score is still what the Skate Star card needs)
--   Toy Workshop      a finished match (1 to 60 seconds) earns 5 to 24 points:
--                     5 + 1 for every 3 seconds under 60
--   Vermont Raclette  3 points an order, up to 60 a run (20 orders)
--   Trivia Tent       10 points to play (party_start_trivia); 5 a right answer
--                     on Easy, 10 on Hard, for up to the 30 questions in a game
-- Cocoa Cabin: cane 30, mitten 50, skate star 75, globe 100, deer 130, bear 165.
--
-- Changes from the first draft:
--   * A match result outside 1 to 60 seconds earned 5 to 24 points (0 earned
--     the full 24). Unfinished or impossible results now earn 0.
--   * Trivia paid for at most 7 right answers, so "+5 per correct answer"
--     wasn't true past 7. It now pays for every right answer up to the 30
--     questions in a game; the 120 cap still applies.
--   * Results are checked: unknown games, wrong levels and negative results
--     are refused.
--   * Every function that adds or spends points takes the same per-guest lock
--     as the points donation (027), so two quick taps can't both slip past the
--     cap or the balance, and a sticker can't be bought twice.
--   * A unique index makes each Cocoa Cabin sticker one per guest.
--   * party_game_points was runnable by anyone; it is now for signed-in users.
--
-- Existing rows in party_points, party_scores and party_card are not touched.
-- The new scale applies to new plays only.

-- ─── Rewards ────────────────────────────────────────────────────────────────
create or replace function public.party_game_points(p_game text, p_level text, p_result numeric)
returns int language sql immutable set search_path = public as $$
  select case
    when p_result is null or p_result < 0 then 0
    -- 1 point per 25 score, up to 60 points (a 1500 score).
    when p_game = 'rink' then least(p_result, 1500)::int / 25
    -- A finished match: 5 points, plus 1 for every 3 seconds under 60 (up to 24).
    when p_game = 'match' then case when p_result between 1 and 60 then 5 + floor((60 - p_result) / 3)::int else 0 end
    -- 3 points an order, up to 60 points (20 orders).
    when p_game = 'cheese' then least(p_result, 20)::int * 3
    -- 5 a right answer on Easy, 10 on Hard, up to the 30 questions in a game.
    when p_game = 'trivia' then least(p_result, 30)::int * case when p_level = 'hard' then 10 else 5 end
    else 0
  end;
$$;
revoke all on function public.party_game_points(text, text, numeric) from public, anon;
grant execute on function public.party_game_points(text, text, numeric) to authenticated;

-- ─── Save a game result ─────────────────────────────────────────────────────
create or replace function public.party_submit_score(p_party text, p_game text, p_level text, p_result numeric)
returns table (best numeric, points_earned int, points_total int)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  lvl text := coalesce(p_level, '');
  pts int;
  recent int;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests g where g.party_id = p_party and g.user_id = uid) then raise exception 'not a guest'; end if;
  if p_game not in ('rink', 'match', 'cheese', 'trivia') then raise exception 'unknown game'; end if;
  if (p_game = 'trivia') <> (lvl in ('easy', 'hard')) or (p_game <> 'trivia' and lvl <> '') then raise exception 'unknown level'; end if;
  if p_result is null or p_result < 0 or p_result > 100000 then raise exception 'invalid result'; end if;

  -- One at a time per guest (same lock as donations), so the cap holds.
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));

  pts := public.party_game_points(p_game, lvl, p_result);
  -- One cap shared by every game: 120 new game points in any 24 hours.
  select coalesce(sum(delta), 0) into recent
    from public.party_points
   where party_id = p_party and user_id = uid and reason like 'game:%' and created_at > now() - interval '24 hours';
  pts := greatest(0, least(pts, 120 - recent));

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

-- ─── Trivia: 10 points to play ─────────────────────────────────────────────
-- Same as 024, plus the lock.
create or replace function public.party_start_trivia(p_party text, p_level text)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  bal int;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if p_level not in ('easy', 'hard') then raise exception 'unknown level'; end if;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not a guest'; end if;
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));
  select coalesce(sum(delta), 0) into bal from public.party_points where party_id = p_party and user_id = uid;
  if bal < 10 then raise exception 'not enough points'; end if;
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, uid, -10, 'trivia:entry:' || p_level);
  return bal - 10;
end $$;
revoke all on function public.party_start_trivia(text, text) from public, anon;
grant execute on function public.party_start_trivia(text, text) to authenticated;

-- ─── Cocoa Cabin ────────────────────────────────────────────────────────────
-- Each sticker once per guest, even if two taps arrive together.
create unique index if not exists party_points_trade_once
  on public.party_points (party_id, user_id, reason) where reason like 'trade:%';

create or replace function public.party_trade(p_party text, p_item text, p_cost int)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  bal int;
  cost int;
begin
  if uid is null then raise exception 'sign in first'; end if;
  cost := case p_item when 'cane' then 30 when 'mitten' then 50 when 'skatestar' then 75
                      when 'globe' then 100 when 'deer' then 130 when 'bear' then 165 else null end;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not a guest'; end if;
  -- The price comes from here. A different price from the app is refused.
  if cost is null or cost is distinct from p_cost then raise exception 'unknown item'; end if;
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));
  if exists (select 1 from public.party_points where party_id = p_party and user_id = uid and reason = 'trade:' || p_item) then raise exception 'already yours'; end if;
  select coalesce(sum(delta), 0) into bal from public.party_points where party_id = p_party and user_id = uid;
  if bal < cost then raise exception 'not enough points'; end if;
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, uid, -cost, 'trade:' || p_item);
  return bal - cost;
exception when unique_violation then
  raise exception 'already yours';
end $$;
revoke all on function public.party_trade(text, text, int) from public, anon;
grant execute on function public.party_trade(text, text, int) to authenticated;

notify pgrst, 'reload schema';
