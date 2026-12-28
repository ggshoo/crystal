-- 062 (2026-12-27, Gigi): every booth shows who's been there and what they
-- did, and the activity board shows the same things.
--
-- party_booth_log(party, booth): newest first, up to 40, any day. Each row is
-- a first name, what they did, when, and art to show (a sticker, a cabin
-- item or an ornament). Same rules as the activity board (053): party guests
-- with accounts only, and people who turned off "show my party activity" are
-- left out (you always see your own). Christmas Wish stays anonymous: it
-- never names who lit a candle.
--
-- Also: the Glühwein board (060), Soup Kitchen donors and Cabin buyers (061)
-- now follow the same rules, and the activity board gains tree ornaments,
-- fondue sticks, crafted stickers, soup bowls, cabin buys, Secret Santa
-- thank-yous and Prost clinks. Read only. Safe to run twice.

-- Who can be named on a board or in the activity: a guest with an account
-- who hasn't turned activity off, or yourself.
create or replace function public.party_shown(p_party text, p_user uuid)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select p_user = auth.uid() or (
    exists (select 1 from public.party_guests g where g.party_id = p_party and g.user_id = p_user)
    and not coalesce((select u.is_anonymous from auth.users u where u.id = p_user), true)
    and coalesce((select p.party_activity from public.profiles p where p.id = p_user), true));
$$;
revoke all on function public.party_shown(text, uuid) from public, anon, authenticated;

create or replace function public.party_first_name(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select split_part(coalesce(nullif(trim((select p.display_name from public.profiles p where p.id = p_user)), ''), 'Guest'), ' ', 1);
$$;
revoke all on function public.party_first_name(uuid) from public, anon, authenticated;

-- Everything anyone did at the party, one row each.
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
         case when d.method = 'points' then 'gave 50 points ($1)' when count(*) > 1 then 'gave ' || count(*) || ' stickers' else 'gave a sticker' end,
         d.created_at, case when d.method = 'sticker' then jsonb_build_object('stickers', jsonb_agg(d.sticker order by d.sticker)) end
    from public.party_donations d where d.party_id = p_party group by d.user_id, d.created_at, d.method
  union all
  select c.user_id, 'soup', 'made the soup bowl sticker', c.created_at, null from public.party_soup_crafts c where c.party_id = p_party
  -- Glühwein
  union all
  select pp.user_id, 'gluhwein', case when pp.reason like '%advanced%' then 'passed the master''s test' else 'became the apprentice' end, pp.created_at, null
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

create or replace function public.party_booth_log(p_party text, p_booth text)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when not public.party_visible(p_party)
              or not exists (select 1 from public.party_guests me where me.party_id = p_party and me.user_id = auth.uid())
         then null else coalesce((
    select jsonb_agg(jsonb_build_object(
             -- Christmas Wish is anonymous: no names there.
             'first_name', case when p_booth = 'wish' then null else public.party_first_name(r.user_id) end,
             'what', r.what, 'at', r.at, 'art', r.art,
             'mine', p_booth <> 'wish' and r.user_id = auth.uid()) order by r.at desc)
    from (select a.* from public.party_acts(p_party) a
          where a.booth = p_booth and a.at is not null and public.party_shown(p_party, a.user_id)
          order by a.at desc limit 40) r), '[]'::jsonb) end;
$$;
revoke all on function public.party_booth_log(text, text) from public, anon;
grant execute on function public.party_booth_log(text, text) to authenticated;

-- The activity board (053/058), now with every booth. Up to 2 per person, 5 in all, today only.
create or replace function public.party_activity_today(p_party text)
returns table (first_name text, what text, at timestamptz, mine boolean)
language sql stable security definer set search_path = public, auth as $$
  with zone as (
    select coalesce((select p.tz from public.profiles p
      where p.id = auth.uid() and exists (select 1 from pg_timezone_names z where z.name = p.tz)),
      'America/New_York') as tz
  ),
  since as (select (date_trunc('day', now() at time zone z.tz)) at time zone z.tz as t from zone z),
  acts as (
    select a.user_id, a.at,
           case a.booth when 'wish' then 'lit a candle at the Cathedral' when 'santa' then a.what
             else a.what || ' at ' || case a.booth
               when 'gifts' then 'the Gift Tree' when 'santa' then 'Secret Santa' when 'soup' then 'Varick'
               when 'gluhwein' then 'the Glühwein Station' when 'fondue' then 'the Fondue Fountain'
               when 'cheese' then 'Raclette Rush' when 'match' then 'the Toy Workshop' when 'rink' then 'the Skating Pond'
               when 'trivia' then 'the Trivia Tent' when 'cabin' then 'the Collectors'' Cabin' when 'center' then 'the Community Center'
               when 'booth' then 'the Sticker Booth' when 'craft' then 'Sticker Craft' else 'the market' end end as what
    from public.party_acts(p_party) a, since
    where a.at >= since.t and a.booth not in ('fries', 'ski')
      -- The soup bowl is quiet; the rest shows.
      and a.what not in ('made the soup bowl sticker')
  ),
  shown as (
    select a.*, row_number() over (partition by a.user_id order by a.at desc) as n
    from acts a where public.party_shown(p_party, a.user_id)
  )
  select public.party_first_name(s.user_id), s.what, s.at, s.user_id = auth.uid()
  from shown s
  where s.n <= 2
    and public.party_visible(p_party)
    and exists (select 1 from public.party_guests me where me.party_id = p_party and me.user_id = auth.uid())
  order by s.at desc
  limit 5;
$$;

-- 060 and 061 boards: same naming rules.
create or replace function public.party_gluhwein_board(p_party text)
returns jsonb language sql stable security definer set search_path = public, auth as $$
  with tries as (
    select t.user_id, t.level, t.started_at, t.ok
    from public.party_gluhwein_tries t
    where t.party_id = p_party and t.tasted_at is not null and t.level in ('easy', 'advanced')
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
    'tried', (select count(distinct user_id) from tries)
  ) end;
$$;

create or replace function public.party_soup_donors(p_party text)
returns jsonb language sql stable security definer set search_path = public as $$
  with gifts as (
    select d.user_id, d.created_at, d.method, bool_or(d.refill) as refill,
           array_agg(d.sticker order by d.sticker) filter (where d.sticker is not null) as stickers,
           sum(d.amount_cents)::int as cents
    from public.party_donations d
    where d.party_id = p_party and public.party_shown(p_party, d.user_id)
    group by d.user_id, d.created_at, d.method
    order by d.created_at desc
    limit 80
  )
  select case when not public.party_visible(p_party) then null else coalesce(jsonb_agg(jsonb_build_object(
    'first_name', public.party_first_name(g.user_id),
    'method', g.method, 'refill', g.refill, 'stickers', coalesce(to_jsonb(g.stickers), '[]'::jsonb),
    'cents', g.cents, 'at', g.created_at, 'mine', g.user_id = auth.uid()
  ) order by g.created_at desc), '[]'::jsonb) end
  from gifts g;
$$;

create or replace function public.party_cabin_buyers(p_party text)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when not public.party_visible(p_party) then null else coalesce((
    select jsonb_agg(jsonb_build_object('first_name', public.party_first_name(a.user_id), 'item', a.art->>'item', 'color', a.art->>'color',
                                        'at', a.at, 'mine', a.user_id = auth.uid()) order by a.at desc)
    from (select * from public.party_acts(p_party) x where x.booth = 'cabin' and public.party_shown(p_party, x.user_id) order by x.at desc limit 80) a), '[]'::jsonb) end;
$$;

notify pgrst, 'reload schema';
