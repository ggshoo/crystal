-- 027: rebalance the Christmas market points economy.
-- One shared rolling 24-hour cap keeps any single game from dominating.
-- Existing ledger entries are preserved; the new scale applies to new plays.

create or replace function public.party_game_points(p_game text, p_level text, p_result numeric)
returns int language sql immutable as $$
  select case p_game
    -- 300 points remains the card threshold, worth 12 market points.
    -- A very strong run tops out at 60 points.
    when 'rink' then least(greatest(p_result, 0), 1500)::int / 25
    -- A completed match is worth 5 points, plus a speed bonus up to 24.
    when 'match' then 5 + floor((60 - least(greatest(p_result, 1), 60)) / 3)::int
    -- Raclette rewards steady order completion without flooding the wallet.
    when 'cheese' then least(greatest(p_result, 0), 20)::int * 3
    -- Hard trivia is worth twice easy trivia, before the 10-point entry fee.
    when 'trivia' then least(greatest(p_result, 0), 7)::int * case when p_level = 'hard' then 10 else 5 end
    else 0
  end;
$$;

create or replace function public.party_submit_score(p_party text, p_game text, p_level text, p_result numeric)
returns table (best numeric, points_earned int, points_total int)
language plpgsql security definer set search_path = public as $$
declare pts int; today_pts int;
begin
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests g where g.party_id = p_party and g.user_id = auth.uid()) then raise exception 'not a guest'; end if;
  pts := public.party_game_points(p_game, coalesce(p_level, ''), p_result);

  -- This cap is shared across all games, so replaying one generous booth
  -- cannot crowd out the rest of the market economy.
  select coalesce(sum(delta), 0) into today_pts
    from public.party_points
   where party_id = p_party
     and user_id = auth.uid()
     and reason like 'game:%'
     and created_at > now() - interval '24 hours';
  pts := greatest(0, least(pts, 120 - today_pts));

  insert into public.party_scores (party_id, user_id, game, level, best, points, plays)
  values (p_party, auth.uid(), p_game, coalesce(p_level, ''), p_result, pts, 1)
  on conflict (party_id, user_id, game, level) do update set
    best = case when p_game = 'match' then least(party_scores.best, excluded.best) else greatest(party_scores.best, excluded.best) end,
    points = party_scores.points + excluded.points,
    plays = party_scores.plays + 1,
    updated_at = now();
  if pts > 0 then
    insert into public.party_points (party_id, user_id, delta, reason) values (p_party, auth.uid(), pts, 'game:' || p_game);
  end if;
  return query
    select s.best, pts, (select coalesce(sum(delta), 0)::int from public.party_points where party_id = p_party and user_id = auth.uid())
      from public.party_scores s
     where s.party_id = p_party and s.user_id = auth.uid() and s.game = p_game and s.level = coalesce(p_level, '');
end $$;
revoke all on function public.party_submit_score(text, text, text, numeric) from public, anon;
grant execute on function public.party_submit_score(text, text, text, numeric) to authenticated;

-- Prices now line up with the new reward scale: common stickers are reachable
-- in one good visit, while the rarer designs remain meaningful goals.
create or replace function public.party_trade(p_party text, p_item text, p_cost int)
returns int language plpgsql security definer set search_path = public as $$
declare bal int; cost int;
begin
  cost := case p_item when 'cane' then 30 when 'mitten' then 50 when 'skatestar' then 75
                      when 'globe' then 100 when 'deer' then 130 when 'bear' then 165 else null end;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if cost is null or cost <> p_cost then raise exception 'unknown item'; end if;
  if exists (select 1 from public.party_points where party_id = p_party and user_id = auth.uid() and reason = 'trade:' || p_item) then raise exception 'already yours'; end if;
  select coalesce(sum(delta), 0) into bal from public.party_points where party_id = p_party and user_id = auth.uid();
  if bal < cost then raise exception 'not enough points'; end if;
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, auth.uid(), -cost, 'trade:' || p_item);
  return bal - cost;
end $$;
revoke all on function public.party_trade(text, text, int) from public, anon;
grant execute on function public.party_trade(text, text, int) to authenticated;
