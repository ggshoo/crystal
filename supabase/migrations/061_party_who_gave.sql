-- 061 (2026-12-27, Gigi): see who gave and who bought, and say thank you
-- with a note.
--   1. Varick Soup Kitchen: who donated and what (a sticker, two stickers for
--      a refill, or 50 points = $1), newest first.
--   2. Collectors' Cabin: who bought which collector's item, newest first.
--   3. Secret Santa: the thank you can carry a short note (up to 140
--      characters), and the giver can read it.
-- First names only, like the other boards. Read only except the new
-- thank_note column. Safe to run twice.

-- 1. Soup Kitchen donors.
create or replace function public.party_soup_donors(p_party text)
returns jsonb language sql stable security definer set search_path = public as $$
  with gifts as (
    select d.user_id, d.created_at, d.method, bool_or(d.refill) as refill,
           array_agg(d.sticker order by d.sticker) filter (where d.sticker is not null) as stickers,
           sum(d.amount_cents)::int as cents
    from public.party_donations d
    where d.party_id = p_party
    group by d.user_id, d.created_at, d.method
    order by d.created_at desc
    limit 80
  )
  select case when not public.party_visible(p_party) then null else coalesce(jsonb_agg(jsonb_build_object(
    'first_name', split_part(coalesce(nullif(trim(p.display_name), ''), 'Guest'), ' ', 1),
    'method', g.method, 'refill', g.refill, 'stickers', coalesce(to_jsonb(g.stickers), '[]'::jsonb),
    'cents', g.cents, 'at', g.created_at, 'mine', g.user_id = auth.uid()
  ) order by g.created_at desc), '[]'::jsonb) end
  from gifts g left join public.profiles p on p.id = g.user_id;
$$;
revoke all on function public.party_soup_donors(text) from public, anon;
grant execute on function public.party_soup_donors(text) to authenticated;

-- 2. Collectors' Cabin buyers, with the color they picked.
create or replace function public.party_cabin_buyers(p_party text)
returns jsonb language sql stable security definer set search_path = public as $$
  with buys as (
    select pt.user_id, substr(pt.reason, 7) as item, pt.created_at
    from public.party_points pt
    where pt.party_id = p_party and pt.reason like 'trade:%'
    order by pt.created_at desc
    limit 80
  )
  select case when not public.party_visible(p_party) then null else coalesce(jsonb_agg(jsonb_build_object(
    'first_name', split_part(coalesce(nullif(trim(p.display_name), ''), 'Guest'), ' ', 1),
    'item', b.item,
    'color', (select e.data->>'color' from public.party_events e
              where e.party_id = p_party and e.user_id = b.user_id and e.kind = 'cabin_color'
                and e.data->>'item' = b.item and e.created_at <= b.created_at + interval '1 minute'
              order by e.created_at desc limit 1),
    'at', b.created_at, 'mine', b.user_id = auth.uid()
  ) order by b.created_at desc), '[]'::jsonb) end
  from buys b left join public.profiles p on p.id = b.user_id;
$$;
revoke all on function public.party_cabin_buyers(text) from public, anon;
grant execute on function public.party_cabin_buyers(text) to authenticated;

-- 3. Secret Santa thank-you note.
alter table public.party_santa add column if not exists thank_note text;
do $$ begin
  alter table public.party_santa add constraint party_santa_thank_note_len check (thank_note is null or char_length(thank_note) <= 140);
exception when duplicate_object then null; end $$;

create or replace function public.party_thank(p_party text, p_giver uuid, p_note text)
returns void language sql security definer set search_path = public as $$
  update public.party_santa
     set thanked_at = coalesce(thanked_at, now()),
         thank_note = coalesce(thank_note, nullif(left(regexp_replace(trim(coalesce(p_note, '')), '\s+', ' ', 'g'), 140), ''))
   where party_id = p_party and giver = p_giver and receiver = auth.uid();
$$;
revoke all on function public.party_thank(text, uuid, text) from public, anon;
grant execute on function public.party_thank(text, uuid, text) to authenticated;

-- The giver reads the thank you for the gift they gave.
create or replace function public.party_my_thanks(p_party text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'receiver_name', split_part(coalesce(nullif(trim(p.display_name), ''), 'Your friend'), ' ', 1),
    'thanked_at', s.thanked_at, 'note', s.thank_note, 'opened_at', s.opened_at)
  from public.party_santa s left join public.profiles p on p.id = s.receiver
  where s.party_id = p_party and s.giver = auth.uid();
$$;
revoke all on function public.party_my_thanks(text) from public, anon;
grant execute on function public.party_my_thanks(text) to authenticated;

notify pgrst, 'reload schema';
