-- 067 (2026-12-28, Gigi): the recap movie after the party gets a Snow Day
-- Slopes scene: how many runs everyone skied and finished, and a "Top skier"
-- award (best Slopes score). Read only. Safe to run twice.

create or replace function public.party_recap(p_party text)
returns jsonb language sql stable security definer set search_path = public as $$
  with
  names as (
    select p.id as user_id, split_part(coalesce(nullif(trim(p.display_name), ''), 'Guest'), ' ', 1) as first_name
    from public.profiles p
    join public.party_guests g on g.user_id = p.id and g.party_id = p_party
  ),
  generous as (
    select d.user_id, sum(d.amount_cents) as v, min(d.created_at) as at
    from public.party_donations d where d.party_id = p_party group by d.user_id
  ),
  best as (
    select s.game, s.user_id, s.best, s.updated_at,
      row_number() over (partition by s.game order by case when s.game = 'match' then s.best else -s.best end, s.updated_at) as r
    from public.party_scores s where s.party_id = p_party and s.game in ('rink', 'match', 'cheese', 'trivia', 'ski')
  ),
  award as (
    select 'generous' as key, (select n.first_name from generous x join names n using (user_id) order by x.v desc, x.at limit 1) as name
    union all
    select b.game, n.first_name from best b join names n using (user_id) where b.r = 1
  )
  select case when not public.party_visible(p_party) then null else jsonb_build_object(
    'guests',      (select count(*) from public.party_guests where party_id = p_party),
    'donated_cents', (select coalesce(sum(amount_cents), 0) from public.party_donations where party_id = p_party),
    'gifts',       (select count(*) from public.party_donations where party_id = p_party and method = 'sticker'),
    'games',       (select count(*) from public.party_plays where party_id = p_party and used_at is not null),
    'candles',     (select count(*) from public.party_events where party_id = p_party and kind = 'candle'),
    'strips',      (select count(*) from public.party_events where party_id = p_party and kind = 'booth_strip'),
    'fondue',      (select count(*) from public.party_events where party_id = p_party and kind = 'fondue_stick'),
    'stickers',    (select count(*) from public.party_card where party_id = p_party),
    -- Snow Day Slopes (067): runs skied and runs finished, for the recap.
    'ski_runs',    (select count(*) from public.party_plays where party_id = p_party and game = 'ski' and used_at is not null),
    'ski_finishes', (select count(*) from public.party_events where party_id = p_party and kind = 'ski_finish'),
    'awards',      coalesce((select jsonb_object_agg(key, name) from award where name is not null), '{}'::jsonb)
  ) end;
$$;

notify pgrst, 'reload schema';
