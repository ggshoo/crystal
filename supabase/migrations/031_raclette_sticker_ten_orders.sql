-- 031: the raclette sticker needs 10 orders in one Raclette Rush run
-- (2026-12-19). The game sends the net orders (served minus wrong plates), so
-- best >= 10 means 100 points. Same as 027's party_earn otherwise.
-- Safe to run twice.

create or replace function public.party_earn(p_party text, p_slot text)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests g where g.party_id = p_party and g.user_id = auth.uid()) then raise exception 'not a guest'; end if;
  if p_slot = 'prize' then raise exception 'the prize comes from a full card'; end if;
  -- Game slots need a matching result on the server.
  if p_slot = 'rink' and not exists (select 1 from public.party_scores where party_id = p_party and user_id = auth.uid() and game = 'rink' and best >= 300) then raise exception 'score 300 first'; end if;
  if p_slot = 'match' and not exists (select 1 from public.party_scores where party_id = p_party and user_id = auth.uid() and game = 'match' and best <= 60) then raise exception 'win a match first'; end if;
  if p_slot = 'cheese' and not exists (select 1 from public.party_scores where party_id = p_party and user_id = auth.uid() and game = 'cheese' and best >= 10) then raise exception 'serve 10 raclette orders first'; end if;
  if p_slot = 'trivia' and not exists (select 1 from public.party_scores where party_id = p_party and user_id = auth.uid() and game = 'trivia' and best >= 5) then raise exception 'get 5 right first'; end if;
  if p_slot = 'soup' and not exists (select 1 from public.party_soup_crafts where party_id = p_party and user_id = auth.uid()) then raise exception 'make a soup bowl first'; end if;
  insert into public.party_card (party_id, user_id, slot) values (p_party, auth.uid(), p_slot) on conflict do nothing;
  select count(*) into n from public.party_card where party_id = p_party and user_id = auth.uid()
    and slot in ('gifts', 'santa', 'wish', 'soup', 'rink', 'gluhwein', 'cheese', 'match', 'booth');
  if n >= 9 then
    insert into public.party_card (party_id, user_id, slot) values (p_party, auth.uid(), 'prize') on conflict do nothing;
  end if;
  return n;
end $$;
revoke all on function public.party_earn(text, text) from public, anon;
grant execute on function public.party_earn(text, text) to authenticated;

notify pgrst, 'reload schema';
