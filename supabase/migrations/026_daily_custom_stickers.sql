-- Crystal: one hand-drawn Christmas Sticker Craft per guest per market day.
-- The client sends the canvas recipe; the unique expression index and RPC
-- enforce the daily limit even if the page is refreshed or another device is
-- used. Safe to run more than once.

create unique index if not exists party_custom_sticker_day_once
  on public.party_events (party_id, user_id, (data->>'craft_day'))
  where kind = 'custom_sticker' and data ? 'craft_day';

create or replace function public.party_has_custom_sticker(p_party text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.party_events
    where party_id = p_party
      and user_id = auth.uid()
      and kind = 'custom_sticker'
      and data->>'craft_day' = current_date::text
  );
$$;
revoke all on function public.party_has_custom_sticker(text) from public, anon;
grant execute on function public.party_has_custom_sticker(text) to authenticated;

create or replace function public.party_make_custom_sticker(p_party text, p_data jsonb)
returns boolean language plpgsql security definer set search_path = public as $$
declare payload jsonb;
begin
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = auth.uid()) then raise exception 'not a guest'; end if;
  payload := coalesce(p_data, '{}'::jsonb) || jsonb_build_object('craft_day', current_date::text);
  insert into public.party_events (party_id, user_id, kind, booth, data)
    values (p_party, auth.uid(), 'custom_sticker', 'craft', payload);
  return true;
exception when unique_violation then
  return false;
end $$;
revoke all on function public.party_make_custom_sticker(text, jsonb) from public, anon;
grant execute on function public.party_make_custom_sticker(text, jsonb) to authenticated;
