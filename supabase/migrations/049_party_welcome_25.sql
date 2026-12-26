-- 049: welcome points go from 50 to 25 (2026-12-26, Gigi). Mayor Vienka's
-- guide says why: Boxing Day is a day of giving. Guests who already got 50
-- keep them. Once per guest per party, while the party is open. Safe to run twice.

create or replace function public.party_welcome_points(p_party text)
returns int language plpgsql security definer set search_path = public as $$
begin
  if not public.party_open_now(p_party) then return 0; end if;
  if not exists (select 1 from public.party_guests g where g.party_id = p_party and g.user_id = auth.uid()) then return 0; end if;
  if exists (select 1 from public.party_points where party_id = p_party and user_id = auth.uid() and reason = 'welcome') then return 0; end if;
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, auth.uid(), 25, 'welcome');
  return 25;
end $$;
revoke all on function public.party_welcome_points(text) from public, anon;
grant execute on function public.party_welcome_points(text) to authenticated;

notify pgrst, 'reload schema';
