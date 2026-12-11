-- 014 - Safety fixes (2026-12-11). Run after 011, 012 and 013.
-- Safe to run more than once.
--
-- 1. Accepting a friend request can only change its status. Before this, the
--    person accepting could also change who the request was from, and so
--    make themselves friends with anyone.
-- 2. Friends get someone's sticker book through friend_book(), which leaves
--    out the pages that person kept private or didn't share with them.
-- 3. Only the server can mark a challenge complete, by counting real
--    check-ins. Check-in times are stamped by the server too.
-- 4. Someone who gets a note can only mark it read, not change its words or
--    who it's from.
-- 5. Mail requests: a gift only for a gift challenge, and the app can't set
--    the status.

-- ─── 1. Friend requests ──────────────────────────────────────────────────
revoke update on public.friendships from anon, authenticated;
grant update (status) on public.friendships to authenticated;

drop policy if exists "friendships_accept_as_addressee" on public.friendships;
create policy "friendships_accept_as_addressee" on public.friendships for update
  using (auth.uid() = addressee and status = 'pending')
  with check (auth.uid() = addressee and status = 'accepted');

-- ─── 2. Sticker books: friends see only the pages shared with them ───────
drop policy if exists "pages_friends_read" on public.sticker_pages;

create or replace function public.friend_book(owner uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  me   uuid := auth.uid();
  raw  jsonb;
  s    jsonb;
  vis  jsonb;
  priv jsonb;
  pg   int;
  out  jsonb := '[]'::jsonb;
  e    jsonb;
begin
  if me is null or owner is null then return null; end if;
  if me <> owner and not public.are_friends(me, owner) then return null; end if;

  select placed into raw from public.sticker_pages where user_id = owner;
  if raw is null or jsonb_typeof(raw) <> 'array' then return '[]'::jsonb; end if;
  if me = owner then return raw; end if;

  -- The book's settings ride along as one entry with id "__book".
  select x into s from jsonb_array_elements(raw) x where x->>'id' = '__book' limit 1;
  vis := s->'share'->(me::text);
  if vis is not null and jsonb_typeof(vis) <> 'array' then vis := null; end if;
  priv := coalesce(s->'privatePages', '[]'::jsonb);
  if jsonb_typeof(priv) <> 'array' then priv := '[]'::jsonb; end if;

  for e in select x from jsonb_array_elements(raw) x loop
    continue when e->>'id' = '__book';
    pg := case when jsonb_typeof(e->'page') = 'number' then floor((e->>'page')::numeric)::int else 0 end;
    if (vis is not null and vis @> to_jsonb(pg))
       or (vis is null and not priv @> to_jsonb(pg)) then
      out := out || jsonb_build_array(e);
    end if;
  end loop;

  -- Settings, without other friends' sharing choices.
  if s is not null then
    out := out || jsonb_build_array(
      (s - 'share') || case when vis is not null
        then jsonb_build_object('share', jsonb_build_object(me::text, vis))
        else '{}'::jsonb end);
  end if;
  return out;
end;
$$;

revoke execute on function public.friend_book(uuid) from public, anon;
grant execute on function public.friend_book(uuid) to authenticated;

-- ─── 3. Challenges: the server decides when one is done ──────────────────
-- Check-in times come from the server clock, so they can't be backdated.
create or replace function public.stamp_checkin_time()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
  else
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

drop trigger if exists daily_checkins_stamp on public.daily_checkins;
create trigger daily_checkins_stamp
  before insert or update on public.daily_checkins
  for each row execute function public.stamp_checkin_time();

-- The app may join or leave a challenge, but not mark it done.
revoke insert, update on public.challenge_entries from anon, authenticated;
grant insert (user_id, challenge_id) on public.challenge_entries to authenticated;

-- Marks a challenge done if the user's check-ins really meet it.
-- tz is the user's time zone (like "America/New_York"), so days match theirs.
create or replace function public.complete_challenge(cid text, tz text default 'UTC')
returns boolean language plpgsql security definer set search_path = public as $$
declare
  me    uuid := auth.uid();
  c     public.challenges%rowtype;
  ent   public.challenge_entries%rowtype;
  zone  text := 'UTC';
  best  int;
begin
  if me is null then return false; end if;
  if exists (select 1 from pg_timezone_names where name = tz) then zone := tz; end if;

  select * into c from public.challenges where id = cid;
  if not found then return false; end if;
  select * into ent from public.challenge_entries where user_id = me and challenge_id = cid;
  if not found then return false; end if;
  if ent.completed_at is not null then return true; end if;

  with days as (
    select distinct (d.created_at at time zone zone)::date as day
    from public.daily_checkins d
    where d.user_id = me
      and (c.counts_history
           or (d.created_at at time zone zone)::date >= (ent.joined_at at time zone zone)::date)
  ),
  islands as (
    select day - (row_number() over (order by day))::int as grp from days
  )
  select case when c.kind = 'total' then (select count(*) from days)::int
              else coalesce((select max(n) from (select count(*) as n from islands group by grp) r), 0)::int
         end
    into best;

  if best >= c.goal then
    update public.challenge_entries set completed_at = now()
      where user_id = me and challenge_id = cid and completed_at is null;
    return true;
  end if;
  return false;
end;
$$;

revoke execute on function public.complete_challenge(text, text) from public, anon;
grant execute on function public.complete_challenge(text, text) to authenticated;

-- ─── 4. Notes: the receiver can only mark them read ──────────────────────
revoke update on public.notes from anon, authenticated;
grant update (read_at) on public.notes to authenticated;

drop policy if exists "notes_mark_read" on public.notes;
create policy "notes_mark_read" on public.notes for update
  using (auth.uid() = to_user)
  with check (auth.uid() = to_user);

-- ─── 5. Mail requests ────────────────────────────────────────────────────
revoke insert, update on public.mail_requests from anon, authenticated;
grant insert (user_id, challenge_id, sticker, kind, recipient_name, address_line1,
              address_line2, city, region, postal_code, country, note)
  on public.mail_requests to authenticated;

drop policy if exists "mail_own_insert" on public.mail_requests;
create policy "mail_own_insert" on public.mail_requests for insert with check (
  auth.uid() = user_id and exists (
    select 1
    from public.challenge_entries e
    join public.challenges c on c.id = e.challenge_id
    where e.user_id = auth.uid()
      and e.challenge_id = mail_requests.challenge_id
      and e.completed_at is not null
      and c.reward <> 'digital'
      and mail_requests.kind = case when c.reward = 'shareable' then 'gift' else 'self' end
  )
);
