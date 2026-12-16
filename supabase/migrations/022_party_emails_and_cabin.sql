-- 022: party email tracking and Cocoa Cabin prices (2026-12-16). Safe to run twice.

-- When we emailed someone that they have a Secret Santa (once only).
alter table public.party_guests add column if not exists santa_emailed_at timestamptz;

-- Cocoa Cabin: the six stickers from the mockup, each once.
create or replace function public.party_trade(p_party text, p_item text, p_cost int)
returns int language plpgsql security definer set search_path = public as $$
declare bal int; cost int;
begin
  cost := case p_item when 'cane' then 60 when 'mitten' then 80 when 'skatestar' then 100
                      when 'globe' then 150 when 'deer' then 200 when 'bear' then 300 else null end;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if cost is null or cost <> p_cost then raise exception 'unknown item'; end if;
  if exists (select 1 from public.party_points where party_id = p_party and user_id = auth.uid() and reason = 'trade:' || p_item) then raise exception 'already yours'; end if;
  select coalesce(sum(delta), 0) into bal from public.party_points where party_id = p_party and user_id = auth.uid();
  if bal < cost then raise exception 'not enough points'; end if;
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, auth.uid(), -cost, 'trade:' || p_item);
  return bal - cost;
end $$;
revoke all on function public.party_trade(text, text, int) from public, anon;
grant execute on function public.party_trade(text, text, int) to authenticated;
