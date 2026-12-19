-- 030: a points donation is now $1, not $5 (2026-12-19, Gigi's call; the
-- Varwick Warming Center is real and Gigi pays these amounts).
-- 50 points still buys it, once per guest per party. Donations already made
-- keep their amount, so the shape check allows 500 for those old rows.
-- Safe to run twice.

alter table public.party_donations drop constraint if exists party_donations_sticker_shape;
alter table public.party_donations add constraint party_donations_sticker_shape check (
  (method = 'points' and sticker is null and sticker_day is null and amount_cents in (100, 500))
  or (method = 'sticker' and sticker is not null and sticker_day is not null and amount_cents = 100)
);

-- ─── Give 50 points → Crystal adds $1 ───────────────────────────────────────
create or replace function public.party_donate_points(p_party text)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  bal int;
begin
  if uid is null then raise exception 'sign_in_required'; end if;
  if not public.party_open_now(p_party) then raise exception 'party_closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not_guest'; end if;
  -- One at a time per guest, so two taps can't both pass the checks.
  perform pg_advisory_xact_lock(hashtextextended('party_points:' || p_party || ':' || uid::text, 0));
  if exists (select 1 from public.party_donations where party_id = p_party and user_id = uid and method = 'points') then
    raise exception 'already_donated_points';
  end if;
  select coalesce(sum(delta), 0) into bal from public.party_points where party_id = p_party and user_id = uid;
  if bal < 50 then raise exception 'not_enough_points'; end if;
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, uid, -50, 'donation:warming-center:$1');
  insert into public.party_donations (party_id, user_id, amount_cents, method) values (p_party, uid, 100, 'points');
  return public.party_community_donations(p_party);
exception when unique_violation then
  raise exception 'already_donated_points';
end $$;
revoke all on function public.party_donate_points(text) from public, anon;
grant execute on function public.party_donate_points(text) to authenticated;
