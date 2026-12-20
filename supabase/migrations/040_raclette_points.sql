-- 040: Raclette Rush pays less (2026-12-20)
--
-- Raclette Rush was paying too much: 3 points an order, up to 60 a run, and a
-- quick player could hit 60 every minute. Now 2 points a net order (served
-- minus wrong plates), up to 30 a run (15 orders). The 10-order sticker rule
-- (031) is the same.
--
-- Only the 'cheese' line changes; the other games are the same as 034.
-- Safe to run twice.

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
    else 0
  end;
$$;
revoke all on function public.party_game_points(text, text, numeric) from public, anon;
grant execute on function public.party_game_points(text, text, numeric) to authenticated;

notify pgrst, 'reload schema';
