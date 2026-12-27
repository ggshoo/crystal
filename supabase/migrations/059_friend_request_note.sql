-- 059: A short note with a friend request (2026-12-26, Gigi).
-- Up to 8 words and 60 characters, shown to the person you asked until they
-- answer. Adds a column and two functions; no rows change. Safe to run twice.

alter table public.friendships add column if not exists message text;
alter table public.friendships drop constraint if exists friendships_message_short;
alter table public.friendships add constraint friendships_message_short check (message is null or char_length(message) <= 60);

create or replace function public.send_friend_request(target uuid, note text)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  msg text := nullif(left(regexp_replace(trim(coalesce(note, '')), '\s+', ' ', 'g'), 60), '');
begin
  if me is null or target is null or me = target then return 'invalid'; end if;
  if not public.is_real_user() then return 'sign_in'; end if;
  if public.is_blocked_between(me, target) then return 'requested'; end if;
  if public.are_friends(me, target) then return 'already_friends'; end if;
  -- Keep it to 8 words.
  if msg is not null and array_length(regexp_split_to_array(msg, ' '), 1) > 8 then
    msg := array_to_string((regexp_split_to_array(msg, ' '))[1:8], ' ');
  end if;
  update public.friendships set status = 'accepted'
    where requester = target and addressee = me and status = 'pending';
  if found then return 'accepted'; end if;
  insert into public.friendships (requester, addressee, message) values (me, target, msg)
    on conflict (requester, addressee) do update set message = coalesce(excluded.message, friendships.message)
      where friendships.status = 'pending';
  return 'requested';
end;
$$;
revoke all on function public.send_friend_request(uuid, text) from public, anon;
grant execute on function public.send_friend_request(uuid, text) to authenticated;

-- Notes on requests waiting for you.
create or replace function public.friend_request_notes()
returns table (friend_id uuid, message text)
language sql stable security definer set search_path = public as $$
  select f.requester, f.message from public.friendships f
  where f.addressee = auth.uid() and f.status = 'pending' and f.message is not null;
$$;
revoke all on function public.friend_request_notes() from public, anon;
grant execute on function public.friend_request_notes() to authenticated;
