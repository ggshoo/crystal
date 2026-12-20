-- 035: the Glühwein Station recipe game (2026-12-20).
-- The booth manager wants an apprentice who can make classic German Glühwein.
-- Each try costs 5 points. You get 1 minute to put ingredients in the pot,
-- then the manager tastes it. The right recipe gives 30 points, once per
-- level, and opens the next level. Only the easy level exists for now.
-- The server checks the recipe, so the answer is not trusted from the app.
-- Win points are once per level, so they sit outside the 120-a-day game cap.
-- Safe to run twice.

create table if not exists public.party_gluhwein_tries (
  id         bigserial primary key,
  party_id   text not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  level      text not null check (level in ('easy', 'medium', 'hard')),
  started_at timestamptz not null default now(),
  tasted_at  timestamptz,
  items      text[],
  ok         boolean
);
create index if not exists party_gluhwein_open on public.party_gluhwein_tries (party_id, user_id) where tasted_at is null;
create unique index if not exists party_gluhwein_win_once on public.party_gluhwein_tries (party_id, user_id, level) where ok;
alter table public.party_gluhwein_tries enable row level security;
revoke all on public.party_gluhwein_tries from public, anon, authenticated;

-- The levels you have passed, e.g. {easy}.
create or replace function public.party_gluhwein_passed(p_party text)
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(level order by started_at), '{}')
    from public.party_gluhwein_tries
   where party_id = p_party and user_id = auth.uid() and ok;
$$;
revoke all on function public.party_gluhwein_passed(text) from public, anon;
grant execute on function public.party_gluhwein_passed(text) to authenticated;

-- Pay 5 points for a try. Returns the new balance.
create or replace function public.party_start_gluhwein(p_party text, p_level text)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  bal int;
begin
  if uid is null then raise exception 'sign in first'; end if;
  -- Medium and hard are not written yet.
  if p_level <> 'easy' then raise exception 'unknown level'; end if;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not a guest'; end if;
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));
  if exists (select 1 from public.party_gluhwein_tries where party_id = p_party and user_id = uid and level = p_level and ok) then
    raise exception 'already passed';
  end if;
  select coalesce(sum(delta), 0) into bal from public.party_points where party_id = p_party and user_id = uid;
  if bal < 5 then raise exception 'not enough points'; end if;
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, uid, -5, 'play:gluhwein:' || p_level);
  -- A new try closes any try left open.
  update public.party_gluhwein_tries set tasted_at = now(), ok = false
   where party_id = p_party and user_id = uid and tasted_at is null;
  insert into public.party_gluhwein_tries (party_id, user_id, level) values (p_party, uid, p_level);
  return bal - 5;
end $$;
revoke all on function public.party_start_gluhwein(text, text) from public, anon;
grant execute on function public.party_start_gluhwein(text, text) to authenticated;

-- Taste the pot. Returns whether it was right, what the manager noticed
-- (bitter, seeds, watery, missing, odd), the points earned and the balance.
create or replace function public.party_taste_gluhwein(p_party text, p_items text[])
returns table (ok boolean, faults text[], points_earned int, points_total int)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  t public.party_gluhwein_tries;
  recipe text[] := array['red-wine', 'sugar', 'water', 'orange', 'cinnamon', 'cloves', 'star-anise'];
  known text[] := recipe || array['glue', 'cabernet', 'grapefruit', 'grapes', 'blackberries', 'cantaloupe'];
  got text[] := array(select distinct i from unnest(coalesce(p_items, '{}')) i);
  f text[] := '{}';
  win boolean;
  pts int := 0;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if exists (select 1 from unnest(got) i where not (i = any (known))) then raise exception 'unknown ingredient'; end if;
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));
  select * into t from public.party_gluhwein_tries
   where party_id = p_party and user_id = uid and tasted_at is null
   order by started_at desc limit 1;
  -- 1 minute on the clock, plus a little for a slow network.
  if t.id is null or t.started_at < now() - interval '90 seconds' then raise exception 'pay 5 points to play first'; end if;

  if 'cabernet' = any (got) or 'grapefruit' = any (got) then f := array_append(f, 'bitter'); end if;
  if 'blackberries' = any (got) then f := array_append(f, 'seeds'); end if;
  if 'cantaloupe' = any (got) then f := array_append(f, 'watery'); end if;
  if 'glue' = any (got) or 'grapes' = any (got) then f := array_append(f, 'odd'); end if;
  if exists (select 1 from unnest(recipe) r where not (r = any (got))) then f := array_append(f, 'missing'); end if;
  win := cardinality(f) = 0;

  if win then
    pts := 30;
    insert into public.party_points (party_id, user_id, delta, reason) values (p_party, uid, pts, 'gluhwein:win:' || t.level);
  end if;
  update public.party_gluhwein_tries set tasted_at = now(), items = got, ok = win where id = t.id;
  return query select win, f, pts, (select coalesce(sum(delta), 0)::int from public.party_points where party_id = p_party and user_id = uid);
end $$;
revoke all on function public.party_taste_gluhwein(text, text[]) from public, anon;
grant execute on function public.party_taste_gluhwein(text, text[]) to authenticated;

notify pgrst, 'reload schema';
