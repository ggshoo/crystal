-- 064: Glühwein Level 3, the old maker's secret (2026-12-27, Gigi). Opens on
-- market day 3 (Dec 28) for anyone who passed Level 2. The right ingredients
-- and amounts are already in the pot; now you heat it: how hot, how long to
-- steep, and what to do before serving. The secret: never let it boil.
--   heat:  warm (steaming, never bubbling) is right; simmer tastes cooked; a rolling boil burns off the wine
--   steep: 20 minutes is right; 2 minutes is flat; 3 hours turns bitter
--   serve: strain out the spices is right; leaving them in puts cloves in the mug; ice makes it cold
-- The app sends 'step=choice'. Right: +30 points, once, like the other levels.
-- Level 3 is called 'expert' in the database. Also: the Who passed board and the
-- booth history name Level 3. Safe to run twice.

alter table public.party_gluhwein_tries drop constraint if exists party_gluhwein_tries_level_check;
alter table public.party_gluhwein_tries add constraint party_gluhwein_tries_level_check check (level in ('easy', 'medium', 'hard', 'advanced', 'expert'));

-- Market day for this party in the caller's time zone (day 1 = starts_on).
create or replace function public.party_day_number(p_party text)
returns int language sql stable security definer set search_path = public as $$
  select (public.party_market_day() - p.starts_on + 1)::int from public.parties p where p.id = p_party;
$$;
revoke all on function public.party_day_number(text) from public, anon;
grant execute on function public.party_day_number(text) to authenticated;

create or replace function public.party_start_gluhwein(p_party text, p_level text)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  bal int;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if p_level not in ('easy', 'advanced', 'expert') then raise exception 'unknown level'; end if;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not a guest'; end if;
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));
  if exists (select 1 from public.party_gluhwein_tries where party_id = p_party and user_id = uid and level = p_level and ok) then
    raise exception 'already passed';
  end if;
  if p_level = 'advanced' and not exists (select 1 from public.party_gluhwein_tries where party_id = p_party and user_id = uid and level = 'easy' and ok) then
    raise exception 'pass easy first';
  end if;
  if p_level = 'expert' then
    if not exists (select 1 from public.party_gluhwein_tries where party_id = p_party and user_id = uid and level = 'advanced' and ok) then
      raise exception 'pass level 2 first';
    end if;
    if coalesce(public.party_day_number(p_party), 0) < 3 then raise exception 'level 3 opens on day 3'; end if;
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
  amounts jsonb := '{
    "red-wine=half-cup": "weak", "red-wine=cup-and-quarter": "", "red-wine=3-cups": "strong",
    "sugar=1-tsp": "notsweet", "sugar=1-tbsp": "", "sugar=half-cup": "sweet",
    "water=2-3-tbsp": "", "water=1-cup": "watery", "water=2-cups": "watery",
    "orange=strip-juice": "", "orange=3-oranges": "orange", "orange=1-cup-juice": "orange",
    "cinnamon=1-small": "", "cinnamon=6-sticks": "spicy", "cinnamon=1-tbsp-ground": "spicy",
    "cloves=1": "flat", "cloves=3-4": "", "cloves=20": "spicy",
    "star-anise=1": "", "star-anise=5": "spicy", "star-anise=12": "spicy"
  }';
  -- Level 3: '' is right, otherwise what the maker tastes.
  steps jsonb := '{
    "heat=warm": "", "heat=simmer": "cooked", "heat=boil": "boiled",
    "steep=20-min": "", "steep=2-min": "flat", "steep=3-hours": "bitter",
    "serve=strain": "", "serve=leave": "bits", "serve=ice": "cold"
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

  if t.level = 'expert' then
    if exists (select 1 from unnest(got) i where not (steps ? i)) then raise exception 'unknown step'; end if;
    if (select count(distinct split_part(i, '=', 1)) from unnest(got) i) <> cardinality(got) then raise exception 'one choice each'; end if;
    foreach x in array got loop
      if steps->>x <> '' and not (steps->>x = any (f)) then f := array_append(f, steps->>x); end if;
    end loop;
    if cardinality(got) < 3 then f := array_append(f, 'missing'); end if;
  elsif t.level = 'advanced' then
    if exists (select 1 from unnest(got) i where not (amounts ? i)) then raise exception 'unknown ingredient'; end if;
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

-- The Who passed board gains a Level 3 list ('secret').
create or replace function public.party_gluhwein_board(p_party text)
returns jsonb language sql stable security definer set search_path = public, auth as $$
  with tries as (
    select t.user_id, t.level, t.started_at, t.ok
    from public.party_gluhwein_tries t
    where t.party_id = p_party and t.tasted_at is not null and t.level in ('easy', 'advanced', 'expert')
      and public.party_shown(p_party, t.user_id)
  ),
  wins as (
    select w.user_id, w.level, w.started_at as passed_at,
           (select count(*) from tries x where x.user_id = w.user_id and x.level = w.level and x.started_at <= w.started_at)::int as tries
    from tries w where w.ok
  )
  select case when not public.party_visible(p_party) then null else jsonb_build_object(
    'apprentices', coalesce((select jsonb_agg(jsonb_build_object('first_name', public.party_first_name(r.user_id), 'tries', r.tries, 'mine', r.user_id = auth.uid()) order by r.passed_at)
                             from wins r where r.level = 'easy'), '[]'::jsonb),
    'masters', coalesce((select jsonb_agg(jsonb_build_object('first_name', public.party_first_name(r.user_id), 'tries', r.tries, 'mine', r.user_id = auth.uid()) order by r.passed_at)
                         from wins r where r.level = 'advanced'), '[]'::jsonb),
    'secret', coalesce((select jsonb_agg(jsonb_build_object('first_name', public.party_first_name(r.user_id), 'tries', r.tries, 'mine', r.user_id = auth.uid()) order by r.passed_at)
                        from wins r where r.level = 'expert'), '[]'::jsonb),
    'tried', (select count(distinct user_id) from tries)
  ) end;
$$;

-- Booth history and activity: Level 3 has its own line.
create or replace function public.party_acts(p_party text)
returns table (user_id uuid, booth text, what text, at timestamptz, art jsonb)
language sql stable security definer set search_path = public as $$
  -- Gift Tree: ornaments hung, gifts opened
  select h.user_id, 'gifts', 'hung an ornament on the tree', h.placed_at, jsonb_build_object('ornament', h.ornament)
    from public.party_tree_hangs h where h.party_id = p_party
  union all
  select c.user_id, 'gifts', 'opened their gift', c.earned_at, null from public.party_card c where c.party_id = p_party and c.slot = 'gifts'
  -- Secret Santa (never who sent what)
  union all
  select s.receiver, 'santa', 'opened a Secret Santa gift', s.opened_at, null from public.party_santa s where s.party_id = p_party and s.opened_at is not null
  union all
  select s.receiver, 'santa', 'said thank you to their Secret Santa', s.thanked_at, null from public.party_santa s where s.party_id = p_party and s.thanked_at is not null
  -- Soup Kitchen
  union all
  select d.user_id, 'soup',
         case when d.method = 'points' then 'gave 50 points: $' || (sum(d.amount_cents) / 100) || ' raised'
              when bool_or(d.refill) then 'gave ' || count(*) || ' stickers for a refill'
              when count(*) > 1 then 'gave ' || count(*) || ' stickers: $' || (sum(d.amount_cents) / 100) || ' raised'
              else 'gave a sticker: $' || (sum(d.amount_cents) / 100) || ' raised' end,
         d.created_at, case when d.method = 'sticker' then jsonb_build_object('stickers', jsonb_agg(d.sticker order by d.sticker)) end
    from public.party_donations d where d.party_id = p_party group by d.user_id, d.created_at, d.method
  union all
  select c.user_id, 'soup', 'made the soup bowl sticker', c.created_at, null from public.party_soup_crafts c where c.party_id = p_party
  -- Glühwein
  union all
  select pp.user_id, 'gluhwein', case when pp.reason like '%expert%' then 'learned the old maker''s secret' when pp.reason like '%advanced%' then 'passed the master''s test' else 'became the apprentice' end, pp.created_at, null
    from public.party_points pp where pp.party_id = p_party and pp.reason like 'gluhwein:win:%'
  union all
  select e.user_id, 'gluhwein', 'clinked mugs with a friend', e.created_at, null from public.party_events e where e.party_id = p_party and e.kind = 'toast'
  -- Games
  union all
  select pp.user_id, split_part(pp.reason, ':', 2), 'scored ' || pp.delta || ' points', pp.created_at, null
    from public.party_points pp where pp.party_id = p_party and pp.reason like 'game:%' and pp.delta > 0
  -- Fondue, Sticker Booth, Sticker Craft, Christmas Wish
  union all
  select e.user_id, e.booth,
         case e.kind when 'fondue_stick' then 'made a fondue stick' when 'booth_strip' then 'took a photo strip'
                     when 'custom_sticker' then 'made a sticker' when 'candle' then 'lit a candle' end,
         e.created_at, null
    from public.party_events e where e.party_id = p_party and e.kind in ('fondue_stick', 'booth_strip', 'custom_sticker', 'candle')
  -- Collectors' Cabin
  union all
  select pt.user_id, 'cabin', 'bought a collector''s item', pt.created_at,
         jsonb_build_object('item', substr(pt.reason, 7), 'color',
           (select e.data->>'color' from public.party_events e
             where e.party_id = p_party and e.user_id = pt.user_id and e.kind = 'cabin_color'
               and e.data->>'item' = substr(pt.reason, 7) and e.created_at <= pt.created_at + interval '1 minute'
             order by e.created_at desc limit 1))
    from public.party_points pt where pt.party_id = p_party and pt.reason like 'trade:%'
  -- Community Center: the filled card's prize
  union all
  select c.user_id, 'center', 'filled their card and won the prize', c.earned_at, null from public.party_card c where c.party_id = p_party and c.slot = 'prize';
$$;
revoke all on function public.party_acts(text) from public, anon, authenticated;

notify pgrst, 'reload schema';
