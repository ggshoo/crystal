-- 033: build-your-own fondue sticks (2026-12-19). One stick per guest per
-- market day: 1 to 3 items from the list, then one dip. Stored as a
-- 'fondue_stick' party event with data {items, dip, fondue_day}. The stick
-- becomes its own sticker in the app. Safe to run twice.

create unique index if not exists party_fondue_day_once
  on public.party_events (party_id, user_id, (data->>'fondue_day'))
  where kind = 'fondue_stick' and data ? 'fondue_day';

-- Today's stick, if made: {items, dip, fondue_day}, or null.
create or replace function public.party_fondue_today(p_party text)
returns jsonb language sql stable security definer set search_path = public as $$
  select data from public.party_events
   where party_id = p_party and user_id = auth.uid() and kind = 'fondue_stick'
     and data->>'fondue_day' = public.party_market_day()::text
   limit 1;
$$;
revoke all on function public.party_fondue_today(text) from public, anon;
grant execute on function public.party_fondue_today(text) to authenticated;

-- Make today's stick. Returns the market day, or null if one was already made today.
create or replace function public.party_make_fondue(p_party text, p_items text[], p_dip text)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  day text := public.party_market_day()::text;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not a guest'; end if;
  if p_items is null or cardinality(p_items) < 1 or cardinality(p_items) > 3 then raise exception 'pick 1 to 3 things'; end if;
  if exists (select 1 from unnest(p_items) i where i not in ('marshmallow', 'strawberry', 'cheesecake', 'pretzel', 'banana', 'brownie', 'pineapple', 'gingerbread')) then raise exception 'unknown item'; end if;
  if p_dip not in ('milk', 'strawberry', 'white') then raise exception 'unknown dip'; end if;
  insert into public.party_events (party_id, user_id, kind, booth, data)
  values (p_party, uid, 'fondue_stick', 'fondue', jsonb_build_object('items', to_jsonb(p_items), 'dip', p_dip, 'fondue_day', day));
  return day;
exception when unique_violation then
  return null;
end $$;
revoke all on function public.party_make_fondue(text, text[], text) from public, anon;
grant execute on function public.party_make_fondue(text, text[], text) to authenticated;

notify pgrst, 'reload schema';
