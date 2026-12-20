-- 037: Glühwein Advanced level (2026-12-20). Run after 035.
-- No medium level. Advanced opens after Easy is passed: the same 7 right
-- ingredients, and you pick the right amount of each (3 choices each).
-- The app sends items as 'ingredient=amount'. The server checks them.
-- Right: +30 points, once, outside the 120-a-day game cap (same as Easy).
-- Safe to run twice.

alter table public.party_gluhwein_tries drop constraint if exists party_gluhwein_tries_level_check;
alter table public.party_gluhwein_tries add constraint party_gluhwein_tries_level_check check (level in ('easy', 'medium', 'hard', 'advanced'));

create or replace function public.party_start_gluhwein(p_party text, p_level text)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  bal int;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if p_level not in ('easy', 'advanced') then raise exception 'unknown level'; end if;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not a guest'; end if;
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));
  if exists (select 1 from public.party_gluhwein_tries where party_id = p_party and user_id = uid and level = p_level and ok) then
    raise exception 'already passed';
  end if;
  if p_level = 'advanced' and not exists (select 1 from public.party_gluhwein_tries where party_id = p_party and user_id = uid and level = 'easy' and ok) then
    raise exception 'pass easy first';
  end if;
  select coalesce(sum(delta), 0) into bal from public.party_points where party_id = p_party and user_id = uid;
  if bal < 5 then raise exception 'not enough points'; end if;
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, uid, -5, 'play:gluhwein:' || p_level);
  update public.party_gluhwein_tries set tasted_at = now(), ok = false
   where party_id = p_party and user_id = uid and tasted_at is null;
  insert into public.party_gluhwein_tries (party_id, user_id, level) values (p_party, uid, p_level);
  return bal - 5;
end $$;
revoke all on function public.party_start_gluhwein(text, text) from public, anon;
grant execute on function public.party_start_gluhwein(text, text) to authenticated;

create or replace function public.party_taste_gluhwein(p_party text, p_items text[])
returns table (ok boolean, faults text[], points_earned int, points_total int)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  t public.party_gluhwein_tries;
  recipe text[] := array['red-wine', 'sugar', 'water', 'orange', 'cinnamon', 'cloves', 'star-anise'];
  known text[] := recipe || array['glue', 'cabernet', 'grapefruit', 'grapes', 'blackberries', 'cantaloupe'];
  -- Advanced: every amount on offer. '' is the right one, otherwise what the manager tastes.
  amounts jsonb := '{
    "red-wine=half-cup": "weak", "red-wine=cup-and-quarter": "", "red-wine=3-cups": "strong",
    "sugar=1-tsp": "notsweet", "sugar=1-tbsp": "", "sugar=half-cup": "sweet",
    "water=2-3-tbsp": "", "water=1-cup": "watery", "water=2-cups": "watery",
    "orange=strip-juice": "", "orange=3-oranges": "orange", "orange=1-cup-juice": "orange",
    "cinnamon=1-small": "", "cinnamon=6-sticks": "spicy", "cinnamon=1-tbsp-ground": "spicy",
    "cloves=1": "flat", "cloves=3-4": "", "cloves=20": "spicy",
    "star-anise=1": "", "star-anise=5": "spicy", "star-anise=12": "spicy"
  }';
  got text[] := array(select distinct i from unnest(coalesce(p_items, '{}')) i);
  f text[] := '{}';
  x text;
  win boolean;
  pts int := 0;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));
  select * into t from public.party_gluhwein_tries
   where party_id = p_party and user_id = uid and tasted_at is null
   order by started_at desc limit 1;
  if t.id is null or t.started_at < now() - interval '90 seconds' then raise exception 'pay 5 points to play first'; end if;

  if t.level = 'advanced' then
    if exists (select 1 from unnest(got) i where not (amounts ? i)) then raise exception 'unknown ingredient'; end if;
    -- One amount for each of the 7 ingredients; an unpicked one is missing.
    if (select count(distinct split_part(i, '=', 1)) from unnest(got) i) <> cardinality(got) then raise exception 'one amount each'; end if;
    foreach x in array got loop
      if amounts->>x <> '' and not (amounts->>x = any (f)) then f := array_append(f, amounts->>x); end if;
    end loop;
    if cardinality(got) < 7 then f := array_append(f, 'missing'); end if;
  else
    if exists (select 1 from unnest(got) i where not (i = any (known))) then raise exception 'unknown ingredient'; end if;
    if 'cabernet' = any (got) or 'grapefruit' = any (got) then f := array_append(f, 'bitter'); end if;
    if 'blackberries' = any (got) then f := array_append(f, 'seeds'); end if;
    if 'cantaloupe' = any (got) then f := array_append(f, 'watery'); end if;
    if 'glue' = any (got) or 'grapes' = any (got) then f := array_append(f, 'odd'); end if;
    if exists (select 1 from unnest(recipe) r where not (r = any (got))) then f := array_append(f, 'missing'); end if;
  end if;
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
