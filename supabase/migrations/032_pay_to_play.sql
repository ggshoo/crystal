-- 032: every game costs 10 points to play, and a sticker donation gives 50
-- points (2026-12-19, Gigi's call).
-- * party_plays records each paid play. party_start_game charges 10 points for
--   the rink, match and raclette games; party_start_trivia (already 10) now
--   records a play too. party_submit_score only counts a score against an
--   unused paid play of the same game from the last 2 hours.
-- * party_donate_sticker: same as 029, plus +50 points ('donation:sticker:<day>').
--   Still one sticker a day, $1 each.
-- Safe to run twice.

create table if not exists public.party_plays (
  id         bigserial primary key,
  party_id   text not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  game       text not null check (game in ('rink', 'match', 'cheese', 'trivia')),
  started_at timestamptz not null default now(),
  used_at    timestamptz
);
create index if not exists party_plays_open on public.party_plays (party_id, user_id, game) where used_at is null;
alter table public.party_plays enable row level security;
revoke all on public.party_plays from public, anon, authenticated;

-- ─── Pay 10 points to play ──────────────────────────────────────────────────
create or replace function public.party_start_game(p_party text, p_game text)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  bal int;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if p_game not in ('rink', 'match', 'cheese') then raise exception 'unknown game'; end if;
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
  insert into public.party_plays (party_id, user_id, game) values (p_party, uid, 'trivia');
  return bal - 10;
end $$;
revoke all on function public.party_start_trivia(text, text) from public, anon;
grant execute on function public.party_start_trivia(text, text) to authenticated;

create or replace function public.party_submit_score(p_party text, p_game text, p_level text, p_result numeric)
returns table (best numeric, points_earned int, points_total int)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  lvl text := coalesce(p_level, '');
  pts int;
  recent int;
  play bigint;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests g where g.party_id = p_party and g.user_id = uid) then raise exception 'not a guest'; end if;
  if p_game not in ('rink', 'match', 'cheese', 'trivia') then raise exception 'unknown game'; end if;
  if (p_game = 'trivia') <> (lvl in ('easy', 'hard')) or (p_game <> 'trivia' and lvl <> '') then raise exception 'unknown level'; end if;
  if p_result is null or p_result < 0 or p_result > 100000 then raise exception 'invalid result'; end if;

  -- One at a time per guest (same lock as donations), so the cap holds.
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
  -- A sticker donation also gives the guest 50 points to play with (2026-12-19).
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, uid, 50, 'donation:sticker:' || d::text);
  return public.party_community_donations(p_party);
exception when unique_violation then
  raise exception 'already_donated_sticker';
end $$;
revoke all on function public.party_donate_sticker(text, text) from public, anon;
grant execute on function public.party_donate_sticker(text, text) to authenticated;

notify pgrst, 'reload schema';
