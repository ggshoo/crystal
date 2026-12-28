-- 065 (2026-12-27, Gigi): the Ski Lift Pass. The snow day movie gives every
-- guest a lift pass sticker, and with it Snow Day Slopes is free to play
-- (points for a good run are still earned as usual). The pass is a
-- 'lift_pass' party event, one per guest. Safe to run twice.

create or replace function public.party_claim_lift_pass(p_party text)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not a guest'; end if;
  perform pg_advisory_xact_lock(hashtextextended('lift_pass:' || p_party || ':' || uid::text, 0));
  if exists (select 1 from public.party_events where party_id = p_party and user_id = uid and kind = 'lift_pass') then return false; end if;
  insert into public.party_events (party_id, user_id, kind, booth, data) values (p_party, uid, 'lift_pass', 'ski', '{}'::jsonb);
  return true;
end $$;
revoke all on function public.party_claim_lift_pass(text) from public, anon;
grant execute on function public.party_claim_lift_pass(text) to authenticated;

create or replace function public.party_start_game(p_party text, p_game text)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  bal int;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if p_game not in ('rink', 'match', 'cheese', 'ski', 'fries') then raise exception 'unknown game'; end if;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not a guest'; end if;
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));
  select coalesce(sum(delta), 0) into bal from public.party_points where party_id = p_party and user_id = uid;
  -- The Ski Lift Pass (065): free rides at Snow Day Slopes.
  if p_game = 'ski' and exists (select 1 from public.party_events where party_id = p_party and user_id = uid and kind = 'lift_pass') then
    insert into public.party_plays (party_id, user_id, game) values (p_party, uid, p_game);
    return bal;
  end if;
  if bal < 10 then raise exception 'not enough points'; end if;
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, uid, -10, 'play:' || p_game);
  insert into public.party_plays (party_id, user_id, game) values (p_party, uid, p_game);
  return bal - 10;
end $$;
revoke all on function public.party_start_game(text, text) from public, anon;
grant execute on function public.party_start_game(text, text) to authenticated;

notify pgrst, 'reload schema';
