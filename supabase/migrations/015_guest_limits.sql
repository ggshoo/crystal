-- 015: Guests can't reach other people, and a few loose ends are tied up.
--
-- A guest (try-it-without-an-account) session is "signed in" to Supabase, with
-- no email. Until now a guest could read the people list, send friend
-- requests, notes and mail requests. Now only people with a real account can.
-- Guests still keep their own check-ins, journal and stickers.

-- True for someone with a real account (not a guest).
create or replace function public.is_real_user()
returns boolean language sql stable security invoker set search_path = '' as $$
  select auth.uid() is not null
     and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false;
$$;
revoke all on function public.is_real_user() from public, anon;
grant execute on function public.is_real_user() to authenticated;

-- People list and search: real accounts only, and guests never appear in it.
drop function if exists public.list_people();
create function public.list_people()
returns table (id uuid, display_name text, friend_code text)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.friend_code from public.profiles p
  where public.is_real_user()
    and p.discoverable and p.id <> auth.uid()
    and coalesce(trim(p.display_name), '') <> ''
    and not exists (select 1 from auth.users u where u.id = p.id and u.is_anonymous)
  order by lower(p.display_name)
  limit 500;
$$;

drop function if exists public.search_people(text);
create function public.search_people(q text)
returns table (id uuid, display_name text, friend_code text)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.friend_code from public.profiles p
  where public.is_real_user()
    and p.discoverable and p.id <> auth.uid()
    and length(trim(q)) >= 2
    and (p.display_name ilike '%' || trim(q) || '%'
         or p.friend_code = upper(ltrim(trim(q), '#')))
    and not exists (select 1 from auth.users u where u.id = p.id and u.is_anonymous)
  order by p.display_name limit 20;
$$;

-- Friend requests: real accounts only.
create or replace function public.send_friend_request(target uuid)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or target is null or me = target then return 'invalid'; end if;
  if not public.is_real_user() then return 'sign_in'; end if;
  if public.are_friends(me, target) then return 'already_friends'; end if;
  update public.friendships set status = 'accepted'
    where requester = target and addressee = me and status = 'pending';
  if found then return 'accepted'; end if;
  insert into public.friendships (requester, addressee) values (me, target)
    on conflict (requester, addressee) do nothing;
  return 'requested';
end;
$$;

-- Same rule on the tables themselves, in case someone skips the functions.
drop policy if exists "friendships_insert_as_requester" on public.friendships;
create policy "friendships_insert_as_requester" on public.friendships for insert
  with check (auth.uid() = requester and status = 'pending' and public.is_real_user());

drop policy if exists "notes_send_to_friend" on public.notes;
create policy "notes_send_to_friend" on public.notes for insert
  with check (auth.uid() = from_user and public.is_real_user() and public.are_friends(from_user, to_user));

drop policy if exists "mail_own_insert" on public.mail_requests;
create policy "mail_own_insert" on public.mail_requests for insert with check (
  auth.uid() = user_id and public.is_real_user() and exists (
    select 1 from public.challenge_entries e
    join public.challenges c on c.id = e.challenge_id
    where e.user_id = auth.uid() and e.challenge_id = mail_requests.challenge_id
      and e.completed_at is not null and c.reward <> 'digital'
      and mail_requests.kind = case when c.reward = 'shareable' then 'gift' else 'self' end
  )
);

-- Nobody can change their own friend code (it is how friends find them).
revoke update on public.profiles from anon, authenticated;
grant update (display_name, discoverable) on public.profiles to authenticated;

-- The signed-out role gets no table access at all. Everything the app does
-- before sign-in goes through invite_name(), which stays open.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;

-- Functions: signed-out callers keep only invite_name().
revoke execute on function public.are_friends(uuid, uuid) from public, anon;
revoke execute on function public.list_people() from public, anon;
revoke execute on function public.search_people(text) from public, anon;
revoke execute on function public.my_friends() from public, anon;
revoke execute on function public.send_friend_request(uuid) from public, anon;
grant execute on function public.are_friends(uuid, uuid) to authenticated;
grant execute on function public.list_people() to authenticated;
grant execute on function public.search_people(text) to authenticated;
grant execute on function public.my_friends() to authenticated;
grant execute on function public.send_friend_request(uuid) to authenticated;

-- Trigger functions run on their own. Nobody needs to call them.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.new_friend_code() from public, anon, authenticated;

create or replace function public.stamp_checkin_time()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
  else
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
revoke execute on function public.stamp_checkin_time() from public, anon, authenticated;
