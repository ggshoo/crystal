-- 044: block people (2026-12-21)
-- App Store guideline 1.2: people need a way to block someone. Blocking ends
-- the friendship both ways and stops the blocked person from finding you,
-- sending a friend request, a note or a sticker. Nobody is told.
-- Safe to run twice.

create table if not exists public.user_blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

alter table public.user_blocks enable row level security;

drop policy if exists "blocks_read_mine" on public.user_blocks;
create policy "blocks_read_mine" on public.user_blocks for select
  using (auth.uid() = blocker);

revoke all on public.user_blocks from anon, authenticated;
grant select on public.user_blocks to authenticated;

-- True when either person has blocked the other.
create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker = a and blocked = b) or (blocker = b and blocked = a)
  );
$$;
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

create or replace function public.block_user(target uuid)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or target is null or me = target then return 'invalid'; end if;
  insert into public.user_blocks (blocker, blocked) values (me, target)
    on conflict do nothing;
  delete from public.friendships
    where (requester = me and addressee = target) or (requester = target and addressee = me);
  return 'blocked';
end;
$$;
revoke execute on function public.block_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;

create or replace function public.unblock_user(target uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  delete from public.user_blocks where blocker = auth.uid() and blocked = target;
  return 'unblocked';
end;
$$;
revoke execute on function public.unblock_user(uuid) from public, anon;
grant execute on function public.unblock_user(uuid) to authenticated;

-- People lists and search skip anyone on either side of a block.
create or replace function public.list_people()
returns table (id uuid, display_name text, friend_code text)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.friend_code from public.profiles p
  where public.is_real_user()
    and p.discoverable and p.id <> auth.uid()
    and coalesce(trim(p.display_name), '') <> ''
    and not exists (select 1 from auth.users u where u.id = p.id and u.is_anonymous)
    and not public.is_blocked_between(auth.uid(), p.id)
  order by lower(p.display_name)
  limit 500;
$$;

create or replace function public.search_people(q text)
returns table (id uuid, display_name text, friend_code text)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.friend_code from public.profiles p
  where public.is_real_user()
    and p.discoverable and p.id <> auth.uid()
    and length(trim(q)) >= 2
    and (p.display_name ilike '%' || trim(q) || '%'
         or p.friend_code = upper(ltrim(trim(q), '#')))
    and not exists (select 1 from auth.users u where u.id = p.id and u.is_anonymous)
    and not public.is_blocked_between(auth.uid(), p.id)
  order by p.display_name limit 20;
$$;

-- A blocked pair can't send requests. The sender only sees "requested",
-- so they can't tell they were blocked.
create or replace function public.send_friend_request(target uuid)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or target is null or me = target then return 'invalid'; end if;
  if not public.is_real_user() then return 'sign_in'; end if;
  if public.is_blocked_between(me, target) then return 'requested'; end if;
  if public.are_friends(me, target) then return 'already_friends'; end if;
  update public.friendships set status = 'accepted'
    where requester = target and addressee = me and status = 'pending';
  if found then return 'accepted'; end if;
  insert into public.friendships (requester, addressee) values (me, target)
    on conflict (requester, addressee) do nothing;
  return 'requested';
end;
$$;

drop policy if exists "friendships_insert_as_requester" on public.friendships;
create policy "friendships_insert_as_requester" on public.friendships for insert
  with check (auth.uid() = requester and status = 'pending' and public.is_real_user()
    and not public.is_blocked_between(requester, addressee));

drop policy if exists "notes_send_to_friend" on public.notes;
create policy "notes_send_to_friend" on public.notes for insert
  with check (auth.uid() = from_user and public.is_real_user()
    and public.are_friends(from_user, to_user)
    and not public.is_blocked_between(from_user, to_user));
