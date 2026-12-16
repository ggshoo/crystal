-- 021: grape profiles, admin, and Sticker Parties (2026-12-16)
-- Safe to run more than once.
--
-- Grapes: every person picks a grape color and can wear one sticker from
-- their own book. Friends see it in Friends, at parties and on leaderboards.
--
-- Parties: one-time events friends join (the first is The Christmas Sticker
-- Party, Dec 26 to 28, 2026). Nobody but admins sees a party until an admin
-- presses Launch. Admins can also pretend it's another day to test.

-- ─── Grapes ────────────────────────────────────────────────────────────────
alter table public.profiles
  add column if not exists grape_color   text,
  add column if not exists grape_sticker text,
  add column if not exists grape_x       real,
  add column if not exists grape_y       real,
  add column if not exists is_admin      boolean not null default false;

alter table public.profiles drop constraint if exists profiles_grape_color_hex;
alter table public.profiles add constraint profiles_grape_color_hex
  check (grape_color is null or grape_color ~ '^#[0-9A-Fa-f]{6}$');
alter table public.profiles drop constraint if exists profiles_grape_sticker_len;
alter table public.profiles add constraint profiles_grape_sticker_len
  check (grape_sticker is null or char_length(grape_sticker) <= 80);

-- People can set their own grape (never is_admin).
grant update (grape_color, grape_sticker, grape_x, grape_y) on public.profiles to authenticated;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Grapes for me and my accepted friends (names only, never emails).
create or replace function public.friend_grapes()
returns table (id uuid, display_name text, grape_color text, grape_sticker text, grape_x real, grape_y real)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.grape_color, p.grape_sticker, p.grape_x, p.grape_y
  from public.profiles p
  where p.id = auth.uid()
     or public.are_friends(auth.uid(), p.id);
$$;
revoke all on function public.friend_grapes() from public, anon;
grant execute on function public.friend_grapes() to authenticated;

-- ─── Parties ───────────────────────────────────────────────────────────────
create table if not exists public.parties (
  id          text primary key,
  name        text not null,
  invite_on   date not null,
  wrap_by     date not null,
  starts_on   date not null,
  ends_on     date not null,
  booth_days  jsonb not null default '{}'::jsonb,   -- {"fondue": 2, ...}: day of the party a booth opens
  launched_at timestamptz,
  created_at  timestamptz not null default now()
);
alter table public.parties enable row level security;
drop policy if exists "parties_read" on public.parties;
create policy "parties_read" on public.parties for select
  using (launched_at is not null or public.is_admin());

insert into public.parties (id, name, invite_on, wrap_by, starts_on, ends_on, booth_days)
values ('christmas-2026', 'The Christmas Sticker Party', '2026-12-19', '2026-12-23', '2026-12-26', '2026-12-28',
        '{"fondue": 2, "trivia": 2, "booth": 3, "gluhwein": 3}')
on conflict (id) do nothing;

-- Admins launch (or un-launch) a party.
create or replace function public.party_set_launched(p_party text, p_on boolean)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare t timestamptz;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  update public.parties set launched_at = case when p_on then coalesce(launched_at, now()) else null end
  where id = p_party returning launched_at into t;
  return t;
end $$;
revoke all on function public.party_set_launched(text, boolean) from public, anon;
grant execute on function public.party_set_launched(text, boolean) to authenticated;

-- Can I see this party at all?
create or replace function public.party_visible(p_party text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.parties where id = p_party and (launched_at is not null or public.is_admin()));
$$;
revoke all on function public.party_visible(text) from public, anon;
grant execute on function public.party_visible(text) to authenticated;

-- Are the doors open? Admins can always play (to test). Everyone else: from the
-- start day to the end day, with slack for time zones (UTC-14 to UTC+14).
create or replace function public.party_open_now(p_party text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.parties
    where id = p_party and launched_at is not null
      and now() >= starts_on::timestamp - interval '14 hours'
      and now() <  (ends_on + 1)::timestamp + interval '14 hours');
$$;
revoke all on function public.party_open_now(text) from public, anon;
grant execute on function public.party_open_now(text) to authenticated;

-- ─── Guests (RSVPs) and Secret Santa wishes ────────────────────────────────
create table if not exists public.party_guests (
  party_id   text not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  rsvp_at    timestamptz not null default now(),
  wish       text check (wish is null or char_length(wish) <= 80),
  guide_seen boolean not null default false,
  primary key (party_id, user_id)
);
alter table public.party_guests enable row level security;
drop policy if exists "guests_read" on public.party_guests;
create policy "guests_read" on public.party_guests for select
  using (public.party_visible(party_id) and (user_id = auth.uid() or public.are_friends(auth.uid(), user_id)));
drop policy if exists "guests_join" on public.party_guests;
create policy "guests_join" on public.party_guests for insert
  with check (user_id = auth.uid() and public.is_real_user() and public.party_visible(party_id));
revoke update on public.party_guests from anon, authenticated;
grant update (wish, guide_seen) on public.party_guests to authenticated;
drop policy if exists "guests_update_mine" on public.party_guests;
create policy "guests_update_mine" on public.party_guests for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "guests_leave" on public.party_guests;
create policy "guests_leave" on public.party_guests for delete using (user_id = auth.uid());

-- ─── Invites with a message ────────────────────────────────────────────────
create table if not exists public.party_invites (
  id         uuid primary key default gen_random_uuid(),
  party_id   text not null references public.parties(id) on delete cascade,
  from_user  uuid not null references auth.users(id) on delete cascade,
  to_user    uuid not null references auth.users(id) on delete cascade,
  message    text check (message is null or char_length(message) <= 200),
  created_at timestamptz not null default now(),
  unique (party_id, from_user, to_user)
);
alter table public.party_invites enable row level security;
drop policy if exists "invites_read" on public.party_invites;
create policy "invites_read" on public.party_invites for select using (auth.uid() in (from_user, to_user));
drop policy if exists "invites_send" on public.party_invites;
create policy "invites_send" on public.party_invites for insert
  with check (from_user = auth.uid() and public.is_real_user() and public.are_friends(from_user, to_user) and public.party_visible(party_id));

-- ─── Secret Santa ──────────────────────────────────────────────────────────
create table if not exists public.party_santa (
  party_id   text not null references public.parties(id) on delete cascade,
  giver      uuid not null references auth.users(id) on delete cascade,
  receiver   uuid not null references auth.users(id) on delete cascade,
  sticker    text check (sticker is null or sticker ~ '^daily:\d{4}-\d{2}-\d{2}(:\d{1,2})?$'),
  note       text check (note is null or char_length(note) <= 140),
  wrapped_at timestamptz,
  opened_at  timestamptz,
  thanked_at timestamptz,
  primary key (party_id, giver)
);
alter table public.party_santa enable row level security;
drop policy if exists "santa_read" on public.party_santa;
-- The giver sees their pairing. The receiver only sees it once the party is open
-- and the gift is wrapped (the app shows it at the Secret Santa booth).
create policy "santa_read" on public.party_santa for select
  using (giver = auth.uid() or (receiver = auth.uid() and wrapped_at is not null));

-- My Secret Santa pairing. Made the first time I ask, once I've RSVP'd and at
-- least 3 friends have. Picks the RSVP'd friend who has the fewest Santas.
create or replace function public.party_my_santa(p_party text)
returns table (receiver uuid, receiver_name text, receiver_wish text, sticker text, note text, wrapped_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare r uuid;
begin
  if not public.party_visible(p_party) then return; end if;
  if not exists (select 1 from public.party_guests g where g.party_id = p_party and g.user_id = auth.uid()) then return; end if;
  select s.receiver into r from public.party_santa s where s.party_id = p_party and s.giver = auth.uid();
  if r is null then
    if (select count(*) from public.party_guests g where g.party_id = p_party and g.user_id <> auth.uid()
          and public.are_friends(auth.uid(), g.user_id)) < 3 then return; end if;
    select g.user_id into r
    from public.party_guests g
    where g.party_id = p_party and g.user_id <> auth.uid() and public.are_friends(auth.uid(), g.user_id)
    order by (select count(*) from public.party_santa s2 where s2.party_id = p_party and s2.receiver = g.user_id), random()
    limit 1;
    insert into public.party_santa (party_id, giver, receiver) values (p_party, auth.uid(), r)
    on conflict (party_id, giver) do nothing;
    select s.receiver into r from public.party_santa s where s.party_id = p_party and s.giver = auth.uid();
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

-- Wrap my gift: one of my daily stickers (not already given) and a note.
create or replace function public.party_wrap(p_party text, p_sticker text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.owns_daily(auth.uid(), p_sticker) then raise exception 'not your sticker'; end if;
  if exists (select 1 from public.sticker_gifts where from_user = auth.uid() and sticker = p_sticker) then raise exception 'already given'; end if;
  update public.party_santa set sticker = p_sticker, note = left(nullif(trim(p_note), ''), 140), wrapped_at = now()
  where party_id = p_party and giver = auth.uid() and opened_at is null;
end $$;
revoke all on function public.party_wrap(text, text, text) from public, anon;
grant execute on function public.party_wrap(text, text, text) to authenticated;

-- Gifts waiting for me at the party (shown once the doors are open).
create or replace function public.party_my_gifts(p_party text)
returns table (giver uuid, giver_name text, sticker text, note text, opened_at timestamptz, thanked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.giver, p.display_name, s.sticker, s.note, s.opened_at, s.thanked_at
  from public.party_santa s join public.profiles p on p.id = s.giver
  where s.party_id = p_party and s.receiver = auth.uid() and s.wrapped_at is not null and public.party_visible(p_party);
$$;
revoke all on function public.party_my_gifts(text) from public, anon;
grant execute on function public.party_my_gifts(text) to authenticated;

-- Open a Santa gift: the sticker moves to me the same way a friend's gift does.
create or replace function public.party_open_gift(p_party text, p_giver uuid)
returns text language plpgsql security definer set search_path = public as $$
declare st text;
begin
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  select s.sticker into st from public.party_santa s
  where s.party_id = p_party and s.giver = p_giver and s.receiver = auth.uid() and s.wrapped_at is not null;
  if st is null then raise exception 'no gift'; end if;
  update public.party_santa set opened_at = coalesce(opened_at, now()) where party_id = p_party and giver = p_giver;
  insert into public.sticker_gifts (from_user, to_user, sticker, opened_at, emailed_at, note)
  values (p_giver, auth.uid(), st, now(), now(), (select note from public.party_santa where party_id = p_party and giver = p_giver))
  on conflict (from_user, sticker) do nothing;
  return st;
end $$;
revoke all on function public.party_open_gift(text, uuid) from public, anon;
grant execute on function public.party_open_gift(text, uuid) to authenticated;

create or replace function public.party_thank(p_party text, p_giver uuid)
returns void language sql security definer set search_path = public as $$
  update public.party_santa set thanked_at = coalesce(thanked_at, now())
  where party_id = p_party and giver = p_giver and receiver = auth.uid();
$$;
revoke all on function public.party_thank(text, uuid) from public, anon;
grant execute on function public.party_thank(text, uuid) to authenticated;

-- ─── What happens at the party ─────────────────────────────────────────────
-- One row per thing someone does: a booth visit, a bowl of soup for a friend,
-- a clink, a candle, a fondue stick, a sticker strip, a card sticker earned,
-- a Cocoa Cabin trade. Friends see each other's rows.
create table if not exists public.party_events (
  id         uuid primary key default gen_random_uuid(),
  party_id   text not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null check (kind ~ '^[a-z_]{2,30}$'),
  booth      text check (booth is null or booth ~ '^[a-z_]{2,20}$'),
  target     uuid references auth.users(id) on delete set null,
  data       jsonb not null default '{}'::jsonb check (pg_column_size(data) < 2000),
  created_at timestamptz not null default now()
);
create index if not exists party_events_party_user on public.party_events (party_id, user_id);
alter table public.party_events enable row level security;
drop policy if exists "events_read" on public.party_events;
create policy "events_read" on public.party_events for select
  using (user_id = auth.uid() or target = auth.uid() or public.are_friends(auth.uid(), user_id));
drop policy if exists "events_add" on public.party_events;
create policy "events_add" on public.party_events for insert
  with check (user_id = auth.uid() and public.is_real_user() and public.party_visible(party_id)
              and exists (select 1 from public.party_guests g where g.party_id = party_events.party_id and g.user_id = auth.uid())
              and (target is null or public.are_friends(auth.uid(), target))
              and public.party_open_now(party_id)
              and kind not in ('card', 'trade', 'prize'));

-- ─── Games: best score per person, game and level ──────────────────────────
create table if not exists public.party_scores (
  party_id   text not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  game       text not null check (game in ('rink', 'match', 'cheese', 'trivia')),
  level      text not null default '' check (level in ('', 'easy', 'hard')),
  best       numeric not null,
  points     int not null default 0,
  plays      int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (party_id, user_id, game, level)
);
alter table public.party_scores enable row level security;
drop policy if exists "scores_read_mine" on public.party_scores;
create policy "scores_read_mine" on public.party_scores for select using (user_id = auth.uid());

-- Points: earned by playing, spent at Cocoa Cabin. A ledger, so it can't be faked
-- by editing a total.
create table if not exists public.party_points (
  id         uuid primary key default gen_random_uuid(),
  party_id   text not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  delta      int not null,
  reason     text not null,
  created_at timestamptz not null default now()
);
alter table public.party_points enable row level security;
drop policy if exists "points_read_mine" on public.party_points;
create policy "points_read_mine" on public.party_points for select using (user_id = auth.uid());

-- Points a game result is worth. Checked here so a result can't claim more.
create or replace function public.party_game_points(p_game text, p_level text, p_result numeric)
returns int language sql immutable as $$
  select case p_game
    when 'rink'   then least(greatest(p_result, 0), 2000)::int / 10        -- score 300 → 30 points
    when 'match'  then case when p_result between 1 and 60 then (60 - p_result)::int + 10 else 0 end  -- seconds to finish
    when 'cheese' then least(greatest(p_result, 0), 30)::int * 5           -- golden melts in a row
    when 'trivia' then least(greatest(p_result, 0), 7)::int * case when p_level = 'hard' then 30 else 10 end  -- right answers
    else 0 end;
$$;

-- Save a game result. Keeps the best per level and adds the points. Points per
-- game are capped at 200 a day so replaying can't run away.
create or replace function public.party_submit_score(p_party text, p_game text, p_level text, p_result numeric)
returns table (best numeric, points_earned int, points_total int)
language plpgsql security definer set search_path = public as $$
declare pts int; today_pts int; better boolean;
begin
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests g where g.party_id = p_party and g.user_id = auth.uid()) then raise exception 'not a guest'; end if;
  pts := public.party_game_points(p_game, coalesce(p_level, ''), p_result);
  select coalesce(sum(delta), 0) into today_pts from public.party_points
   where party_id = p_party and user_id = auth.uid() and reason = 'game:' || p_game and created_at > now() - interval '1 day';
  pts := greatest(0, least(pts, 200 - today_pts));
  insert into public.party_scores (party_id, user_id, game, level, best, points, plays)
  values (p_party, auth.uid(), p_game, coalesce(p_level, ''), p_result, pts, 1)
  on conflict (party_id, user_id, game, level) do update set
    best = case when p_game = 'match' then least(party_scores.best, excluded.best) else greatest(party_scores.best, excluded.best) end,
    points = party_scores.points + excluded.points,
    plays = party_scores.plays + 1,
    updated_at = now();
  if pts > 0 then
    insert into public.party_points (party_id, user_id, delta, reason) values (p_party, auth.uid(), pts, 'game:' || p_game);
  end if;
  return query
    select s.best, pts, (select coalesce(sum(delta), 0)::int from public.party_points where party_id = p_party and user_id = auth.uid())
    from public.party_scores s where s.party_id = p_party and s.user_id = auth.uid() and s.game = p_game and s.level = coalesce(p_level, '');
end $$;
revoke all on function public.party_submit_score(text, text, text, numeric) from public, anon;
grant execute on function public.party_submit_score(text, text, text, numeric) to authenticated;

-- Leaderboard: everyone who played, first names only. "mine" marks my row,
-- "friend" marks friends.
create or replace function public.party_leaderboard(p_party text, p_game text, p_level text)
returns table (rank bigint, first_name text, best numeric, mine boolean, friend boolean, grape_color text, grape_sticker text)
language sql stable security definer set search_path = public as $$
  select rank() over (order by case when p_game = 'match' then s.best else -s.best end),
         split_part(coalesce(nullif(trim(p.display_name), ''), 'Guest'), ' ', 1),
         s.best, s.user_id = auth.uid(), public.are_friends(auth.uid(), s.user_id),
         p.grape_color, p.grape_sticker
  from public.party_scores s join public.profiles p on p.id = s.user_id
  where s.party_id = p_party and s.game = p_game and s.level = coalesce(p_level, '') and public.party_visible(p_party)
  order by 1 limit 100;
$$;
revoke all on function public.party_leaderboard(text, text, text) from public, anon;
grant execute on function public.party_leaderboard(text, text, text) to authenticated;

-- ─── The party card and the prize ──────────────────────────────────────────
-- Card stickers: one per booth. The app asks for one when the booth's task is
-- done; the server records it once.
create table if not exists public.party_card (
  party_id   text not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  slot       text not null check (slot in ('gifts', 'santa', 'wish', 'soup', 'rink', 'gluhwein', 'cheese', 'match', 'booth', 'prize', 'fondue', 'trivia')),
  earned_at  timestamptz not null default now(),
  primary key (party_id, user_id, slot)
);
alter table public.party_card enable row level security;
drop policy if exists "card_read_mine" on public.party_card;
create policy "card_read_mine" on public.party_card for select using (user_id = auth.uid());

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
  if p_slot = 'cheese' and not exists (select 1 from public.party_scores where party_id = p_party and user_id = auth.uid() and game = 'cheese' and best >= 1) then raise exception 'flip a golden melt first'; end if;
  if p_slot = 'trivia' and not exists (select 1 from public.party_scores where party_id = p_party and user_id = auth.uid() and game = 'trivia' and best >= 5) then raise exception 'get 5 right first'; end if;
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

-- Cocoa Cabin: spend points on a sticker. Each sticker once.
create or replace function public.party_trade(p_party text, p_item text, p_cost int)
returns int language plpgsql security definer set search_path = public as $$
declare bal int; cost int;
begin
  cost := case p_item when 'snowglobe' then 150 when 'mitten' then 100 when 'cocoa' then 80 when 'sled' then 200 when 'reindeer' then 250 else null end;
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

-- ─── Party score and the finale ────────────────────────────────────────────
-- 1 per sticker earned at the party (card slots + Santa gift opened + trades +
-- fondue stick + booth strip), +10/+6/+3 for 1st/2nd/3rd in each game board.
create or replace function public.party_standings(p_party text)
returns table (place bigint, user_id uuid, first_name text, score int, stickers int, game_bonus int, mine boolean, friend boolean, grape_color text, grape_sticker text)
language sql stable security definer set search_path = public as $$
  with st as (
    select g.user_id,
      (select count(*) from public.party_card c where c.party_id = p_party and c.user_id = g.user_id)
      + (select count(*) from public.party_santa s where s.party_id = p_party and s.receiver = g.user_id and s.opened_at is not null)
      + (select count(*) from public.party_points pt where pt.party_id = p_party and pt.user_id = g.user_id and pt.reason like 'trade:%')
      + (select count(distinct e.kind) from public.party_events e where e.party_id = p_party and e.user_id = g.user_id and e.kind in ('fondue_stick', 'booth_strip')) as stickers
    from public.party_guests g where g.party_id = p_party
  ),
  boards as (
    select s.user_id, rank() over (partition by s.game, s.level order by case when s.game = 'match' then s.best else -s.best end) as r
    from public.party_scores s where s.party_id = p_party
  ),
  bonus as (
    select user_id, sum(case r when 1 then 10 when 2 then 6 when 3 then 3 else 0 end)::int as b from boards group by user_id
  )
  select rank() over (order by (st.stickers + coalesce(bonus.b, 0)) desc),
         st.user_id, split_part(coalesce(nullif(trim(p.display_name), ''), 'Guest'), ' ', 1),
         (st.stickers + coalesce(bonus.b, 0))::int, st.stickers::int, coalesce(bonus.b, 0),
         st.user_id = auth.uid(), public.are_friends(auth.uid(), st.user_id), p.grape_color, p.grape_sticker
  from st join public.profiles p on p.id = st.user_id left join bonus on bonus.user_id = st.user_id
  where public.party_visible(p_party)
  order by 1 limit 200;
$$;
revoke all on function public.party_standings(text) from public, anon;
grant execute on function public.party_standings(text) to authenticated;

-- ─── The Mayor's questions ─────────────────────────────────────────────────
-- Seen by the Crystal team only (no select policy for anyone else).
create table if not exists public.party_mayor (
  party_id   text not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  rating     int check (rating between 1 and 5),
  booth      text check (booth is null or char_length(booth) <= 40),
  theme      text check (theme is null or char_length(theme) <= 40),
  idea       text check (idea is null or char_length(idea) <= 200),
  created_at timestamptz not null default now(),
  primary key (party_id, user_id)
);
alter table public.party_mayor enable row level security;
drop policy if exists "mayor_answer" on public.party_mayor;
create policy "mayor_answer" on public.party_mayor for insert with check (user_id = auth.uid());
drop policy if exists "mayor_read_admin" on public.party_mayor;
create policy "mayor_read_admin" on public.party_mayor for select using (public.is_admin());

-- ─── Admin overview ────────────────────────────────────────────────────────
create or replace function public.party_admin_stats(p_party text)
returns table (guests bigint, invites bigint, wrapped bigint, events bigint, players bigint, answers bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return query select
    (select count(*) from public.party_guests where party_id = p_party),
    (select count(*) from public.party_invites where party_id = p_party),
    (select count(*) from public.party_santa where party_id = p_party and wrapped_at is not null),
    (select count(*) from public.party_events where party_id = p_party),
    (select count(distinct user_id) from public.party_scores where party_id = p_party),
    (select count(*) from public.party_mayor where party_id = p_party);
end $$;
revoke all on function public.party_admin_stats(text) from public, anon;
grant execute on function public.party_admin_stats(text) to authenticated;
