-- 068 (2026-12-28, Gigi): the market activity board
-- 1. Snow Day Slopes shows on the board: "Ana skied down the black run at Snow Day Slopes".
-- 2. When nobody has done anything yet today, the board shows yesterday's latest instead of hiding.
-- Safe to run twice.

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
  select c.user_id, 'center', 'filled their card and won the prize', c.earned_at, null from public.party_card c where c.party_id = p_party and c.slot = 'prize'
  -- Snow Day Slopes: a finished run (068)
  union all
  select e.user_id, 'ski', 'skied down the ' || coalesce(e.data->>'run', 'green') || ' run', e.created_at, null
    from public.party_events e where e.party_id = p_party and e.kind = 'ski_finish';
$$;
revoke all on function public.party_acts(text) from public, anon, authenticated;

create or replace function public.party_activity_today(p_party text)
returns table (first_name text, what text, at timestamptz, mine boolean)
language sql stable security definer set search_path = public, auth as $$
  with zone as (
    select coalesce((select p.tz from public.profiles p
      where p.id = auth.uid() and exists (select 1 from pg_timezone_names z where z.name = p.tz)),
      'America/New_York') as tz
  ),
  since as (select (date_trunc('day', now() at time zone z.tz)) at time zone z.tz as t from zone z),
  -- Nothing yet today? Show yesterday's latest so the board is never blank (068).
  since_y as (select since.t - interval '1 day' as t from since),
  acts as (
    select a.user_id, a.at,
           case a.booth when 'wish' then 'lit a candle at the Cathedral' when 'santa' then a.what
             when 'soup' then case when position(':' in a.what) > 0 then replace(a.what, ':', ' to Varick:') else a.what || ' at Varick' end
             else a.what || ' at ' || case a.booth
               when 'gifts' then 'the Gift Tree' when 'santa' then 'Secret Santa' when 'soup' then 'Varick'
               when 'gluhwein' then 'the Glühwein Station' when 'fondue' then 'the Fondue Fountain'
               when 'cheese' then 'Raclette Rush' when 'match' then 'the Toy Workshop' when 'rink' then 'the Skating Pond'
               when 'trivia' then 'the Trivia Tent' when 'cabin' then 'the Collectors'' Cabin' when 'center' then 'the Community Center'
               when 'booth' then 'the Sticker Booth' when 'ski' then 'Snow Day Slopes' when 'craft' then 'Sticker Craft' else 'the market' end end as what
    from public.party_acts(p_party) a, since_y
    where a.at >= since_y.t and a.booth <> 'fries'
      -- Slopes shows finished runs, not every points line.
      and not (a.booth = 'ski' and a.what like 'scored %')
      -- The soup bowl is quiet; the rest shows.
      and a.what not in ('made the soup bowl sticker')
  ),
  shown as (
    select a.*, row_number() over (partition by a.user_id order by a.at desc) as n
    from acts a, since
    where public.party_shown(p_party, a.user_id)
      and (a.at >= since.t or not exists (select 1 from acts t, since s where t.at >= s.t))
  )
  select public.party_first_name(s.user_id), s.what, s.at, s.user_id = auth.uid()
  from shown s
  where s.n <= 2
    and public.party_visible(p_party)
    and exists (select 1 from public.party_guests me where me.party_id = p_party and me.user_id = auth.uid())
  order by s.at desc
  limit 5;
$$;

notify pgrst, 'reload schema';
