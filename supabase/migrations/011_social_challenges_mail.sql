-- 011 · Friends, notes, sticker pages, leaderboard stats, challenges, mail
-- (2026-12-03). Safe to run once in the Supabase SQL editor.

-- ─── Profiles: findable in the people search (opt-in) ──────────────────────
alter table public.profiles
  add column if not exists discoverable boolean not null default false;

-- ─── Friendships ───────────────────────────────────────────────────────────
create table if not exists public.friendships (
  id          uuid primary key default gen_random_uuid(),
  requester   uuid not null references auth.users(id) on delete cascade,
  addressee   uuid not null references auth.users(id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at  timestamptz not null default now(),
  check (requester <> addressee),
  unique (requester, addressee)
);
alter table public.friendships enable row level security;

create policy "friendships_select_mine" on public.friendships for select
  using (auth.uid() in (requester, addressee));
create policy "friendships_insert_as_requester" on public.friendships for insert
  with check (auth.uid() = requester and status = 'pending');
create policy "friendships_accept_as_addressee" on public.friendships for update
  using (auth.uid() = addressee) with check (status = 'accepted');
create policy "friendships_delete_mine" on public.friendships for delete
  using (auth.uid() in (requester, addressee));

-- True when a and b are accepted friends.
create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.friendships
    where status = 'accepted'
      and ((requester = a and addressee = b) or (requester = b and addressee = a))
  );
$$;

-- Friends can see each other's names.
create policy "profiles_select_friends" on public.profiles for select
  using (public.are_friends(auth.uid(), id));

-- Send a request (or accept theirs if they already asked you).
create or replace function public.send_friend_request(target uuid)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or target is null or me = target then return 'invalid'; end if;
  if public.are_friends(me, target) then return 'already_friends'; end if;
  update public.friendships set status = 'accepted'
    where requester = target and addressee = me and status = 'pending';
  if found then return 'accepted'; end if;
  insert into public.friendships (requester, addressee) values (me, target)
    on conflict (requester, addressee) do nothing;
  return 'requested';
end;
$$;

-- People search: only profiles that opted in, by name.
create or replace function public.search_people(q text)
returns table (id uuid, display_name text)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name from public.profiles p
  where p.discoverable and p.id <> auth.uid()
    and length(trim(q)) >= 2
    and p.display_name ilike '%' || trim(q) || '%'
  order by p.display_name limit 20;
$$;

-- My friends and pending requests, with names.
create or replace function public.my_friends()
returns table (friend_id uuid, display_name text, status text, incoming boolean)
language sql stable security definer set search_path = public as $$
  select case when f.requester = auth.uid() then f.addressee else f.requester end,
         p.display_name, f.status, f.addressee = auth.uid()
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() in (f.requester, f.addressee);
$$;

-- Name for an invite link (just the display name, nothing else).
create or replace function public.invite_name(inviter uuid)
returns text language sql stable security definer set search_path = public as $$
  select display_name from public.profiles where id = inviter;
$$;

-- ─── Public stats for the leaderboard (each user writes their own) ────────
create table if not exists public.user_stats (
  user_id         uuid primary key references auth.users(id) on delete cascade,
  total_checkins  int not null default 0,
  longest_streak  int not null default 0,
  current_streak  int not null default 0,
  updated_at      timestamptz not null default now()
);
alter table public.user_stats enable row level security;
create policy "stats_own" on public.user_stats for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "stats_friends_read" on public.user_stats for select
  using (public.are_friends(auth.uid(), user_id));

-- ─── Sticker book pages (layout), visible to friends ──────────────────────
create table if not exists public.sticker_pages (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  placed      jsonb not null default '[]'::jsonb,
  updated_at  timestamptz not null default now()
);
alter table public.sticker_pages enable row level security;
create policy "pages_own" on public.sticker_pages for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "pages_friends_read" on public.sticker_pages for select
  using (public.are_friends(auth.uid(), user_id));

-- ─── Notes between friends ────────────────────────────────────────────────
create table if not exists public.notes (
  id          uuid primary key default gen_random_uuid(),
  from_user   uuid not null references auth.users(id) on delete cascade,
  to_user     uuid not null references auth.users(id) on delete cascade,
  body        text not null check (length(trim(body)) between 1 and 500),
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);
alter table public.notes enable row level security;
create policy "notes_read_mine" on public.notes for select
  using (auth.uid() in (from_user, to_user));
create policy "notes_send_to_friend" on public.notes for insert
  with check (auth.uid() = from_user and public.are_friends(from_user, to_user));
create policy "notes_mark_read" on public.notes for update
  using (auth.uid() = to_user);
create policy "notes_delete_mine" on public.notes for delete
  using (auth.uid() in (from_user, to_user));

-- ─── Challenges ───────────────────────────────────────────────────────────
-- reward: 'physical' (yellow star, mailed to you), 'shareable' (pink star,
-- mailed to someone you choose), 'digital' (sticker book only).
create table if not exists public.challenges (
  id               text primary key,
  title            text not null,
  description      text not null,
  kind             text not null default 'streak' check (kind in ('streak', 'total')),
  goal             int  not null,
  reward           text not null check (reward in ('physical', 'shareable', 'digital')),
  sticker          text not null,
  counts_history   boolean not null default false,
  starts_at        timestamptz not null default now(),
  ends_at          timestamptz,
  created_at       timestamptz not null default now()
);
alter table public.challenges enable row level security;
create policy "challenges_read" on public.challenges for select using (auth.role() = 'authenticated');

create table if not exists public.challenge_entries (
  user_id       uuid not null references auth.users(id) on delete cascade,
  challenge_id  text not null references public.challenges(id) on delete cascade,
  joined_at     timestamptz not null default now(),
  completed_at  timestamptz,
  primary key (user_id, challenge_id)
);
alter table public.challenge_entries enable row level security;
create policy "entries_own" on public.challenge_entries for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

insert into public.challenges (id, title, description, kind, goal, reward, sticker, counts_history)
values
  ('first-streak-7', 'First week', 'Check in 7 days in a row. Days you''ve already done count.',
   'streak', 7, 'physical', 'mail-rocket', true),
  ('share-14', 'Two weeks of showing up', 'Check in 14 days in a row after joining. Earns a sticker to mail to someone you care about.',
   'streak', 14, 'shareable', 'share-heart', false)
on conflict (id) do nothing;

-- ─── Mail: real stickers to post (Gigi sends these by hand) ───────────────
create table if not exists public.mail_requests (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  challenge_id    text references public.challenges(id),
  sticker         text not null,
  kind            text not null check (kind in ('self', 'gift')),
  recipient_name  text not null,
  address_line1   text not null,
  address_line2   text,
  city            text not null,
  region          text,
  postal_code     text not null,
  country         text not null default 'US',
  note            text default 'Thinking of you',
  status          text not null default 'to_send' check (status in ('to_send', 'sent')),
  created_at      timestamptz not null default now(),
  sent_at         timestamptz,
  unique (user_id, challenge_id)
);
alter table public.mail_requests enable row level security;
create policy "mail_own_read" on public.mail_requests for select using (auth.uid() = user_id);
-- Only for a challenge you've completed.
create policy "mail_own_insert" on public.mail_requests for insert with check (
  auth.uid() = user_id and exists (
    select 1 from public.challenge_entries e
    where e.user_id = auth.uid() and e.challenge_id = mail_requests.challenge_id and e.completed_at is not null
  )
);
