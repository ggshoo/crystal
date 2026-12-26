-- 051: give any sticker at the Soup Kitchen (2026-12-26, Gigi). Safe to run twice.
--
-- Until now only daily stickers could be given. Now pack stickers, milestones
-- and party stickers can be given too (not decor, which is free, and not
-- notes, which hold a friend's words). A given sticker leaves the book for
-- good: the app hides any sticker id that's in party_donations.
--
-- Daily stickers still go through party_donate_sticker, which checks them
-- against check-ins. Other stickers can't be checked on the server (they live
-- in the book's saved settings), so each id can be given once, and the
-- one-sticker-a-day limit still holds, so it's never more than $1 a person a day.

-- 1. A sticker donation without a day is fine for these kinds of stickers.
alter table public.party_donations drop constraint if exists party_donations_sticker_shape;
alter table public.party_donations add constraint party_donations_sticker_shape check (
  (method = 'points' and sticker is null and sticker_day is null and amount_cents = 500)
  or (method = 'sticker' and sticker is not null and amount_cents = 100
      and (sticker_day is not null or sticker ~ '^(pack|ms|party):'))
);

-- 2. Each of those stickers can be given once, ever.
create unique index if not exists party_donations_sticker_id_once
  on public.party_donations (user_id, sticker) where method = 'sticker' and sticker_day is null;

-- 3. One door for every sticker.
create or replace function public.party_donate_any_sticker(p_party text, p_sticker text)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if public.daily_sticker_day(p_sticker) is not null then
    return public.party_donate_sticker(p_party, p_sticker);
  end if;
  if uid is null then raise exception 'sign_in_required'; end if;
  if not public.party_open_now(p_party) then raise exception 'party_closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = uid) then raise exception 'not_guest'; end if;
  if p_sticker is null or p_sticker !~ '^(pack|ms|party):' or char_length(p_sticker) > 120 then raise exception 'invalid_sticker'; end if;
  perform pg_advisory_xact_lock(hashtextextended('party_sticker_donor:' || uid::text, 0));
  if public.party_sticker_donated_today(p_party) then
    raise exception 'daily_sticker_donation_limit';
  end if;
  if exists (select 1 from public.party_donations where user_id = uid and method = 'sticker' and sticker = p_sticker) then
    raise exception 'already_donated_sticker';
  end if;
  insert into public.party_donations (party_id, user_id, amount_cents, method, sticker, sticker_day)
  values (p_party, uid, 100, 'sticker', p_sticker, null);
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, uid, 50, 'donation:sticker:' || p_sticker);
  return public.party_community_donations(p_party);
exception when unique_violation then
  raise exception 'already_donated_sticker';
end $$;
revoke all on function public.party_donate_any_sticker(text, text) from public, anon;
grant execute on function public.party_donate_any_sticker(text, text) to authenticated;

notify pgrst, 'reload schema';
