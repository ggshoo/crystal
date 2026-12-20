-- 043: party entry is 3 people (you plus 2 friends), Secret Santa waits for
-- Dec 23, and "Remind" on a party invite (2026-12-20, Becky's call).
-- Safe to run twice.

-- When Secret Santa pairings are drawn. Before this day (in the guest's own
-- time zone) nobody gets a pairing, and any pairing made earlier stays hidden.
-- Wrapping moves to Sat, Dec 26 so people have a few days after the draw.
-- The Secret Santa booth still opens on party day 2 (Sun, Dec 27).
alter table public.parties add column if not exists santa_on date;
update public.parties set santa_on = date '2026-12-23', wrap_by = date '2026-12-26'
where id = 'christmas-2026';

-- My Secret Santa pairing. Made the first time I ask on or after santa_on,
-- once I've said yes and at least 2 friends have. Picks the friend going who
-- has the fewest Santas. Admins can always draw (to test).
create or replace function public.party_my_santa(p_party text)
returns table (receiver uuid, receiver_name text, receiver_wish text, sticker text, note text, wrapped_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  r uuid;
  zone text;
  draw_day date;
begin
  if not public.party_visible(p_party) then return; end if;
  if not exists (select 1 from public.party_guests g where g.party_id = p_party and g.user_id = auth.uid()) then return; end if;
  if not public.is_admin() then
    select coalesce((select p.tz from public.profiles p
      where p.id = auth.uid() and exists (select 1 from pg_timezone_names z where z.name = p.tz)), 'America/New_York')
    into zone;
    select coalesce(santa_on, wrap_by) into draw_day from public.parties where id = p_party;
    if (now() at time zone zone)::date < draw_day then return; end if;
  end if;
  select s.receiver into r from public.party_santa s where s.party_id = p_party and s.giver = auth.uid();
  if r is null then
    if (select count(*) from public.party_guests g where g.party_id = p_party and g.user_id <> auth.uid()
          and public.are_friends(auth.uid(), g.user_id)) < 2 then return; end if;
    select g.user_id into r
    from public.party_guests g
    where g.party_id = p_party and g.user_id <> auth.uid() and public.are_friends(auth.uid(), g.user_id)
    order by (select count(*) from public.party_santa s2 where s2.party_id = p_party and s2.receiver = g.user_id), random()
    limit 1;
    insert into public.party_santa (party_id, giver, receiver) values (p_party, auth.uid(), r)
    on conflict (party_id, giver) do nothing;
  end if;
  return query
    select s.receiver, p.display_name, g.wish, s.sticker, s.note, s.wrapped_at
    from public.party_santa s
    join public.profiles p on p.id = s.receiver
    left join public.party_guests g on g.party_id = s.party_id and g.user_id = s.receiver
    where s.party_id = p_party and s.giver = auth.uid();
end $$;
revoke all on function public.party_my_santa(text) from public, anon;
grant execute on function public.party_my_santa(text) to authenticated;

-- Remind a friend who hasn't said yes. The app bumps reminded_at (and can
-- change the note); send-reminders emails them once per invite or reminder.
alter table public.party_invites add column if not exists reminded_at timestamptz;
alter table public.party_invites add column if not exists emailed_at timestamptz;

create or replace function public.party_remind(p_party text, p_to uuid, p_message text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_real_user() and public.party_visible(p_party) and public.are_friends(auth.uid(), p_to)) then return false; end if;
  if exists (select 1 from public.party_guests where party_id = p_party and user_id = p_to) then return false; end if;
  insert into public.party_invites (party_id, from_user, to_user, message)
  values (p_party, auth.uid(), p_to, left(nullif(trim(p_message), ''), 200))
  on conflict (party_id, from_user, to_user) do update
    set reminded_at = now(), message = coalesce(excluded.message, party_invites.message)
    -- One reminder per friend a day.
    where party_invites.reminded_at is null or party_invites.reminded_at < now() - interval '20 hours';
  return true;
end $$;
revoke all on function public.party_remind(text, uuid, text) from public, anon;
grant execute on function public.party_remind(text, uuid, text) to authenticated;
