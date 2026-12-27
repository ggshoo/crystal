-- 055: Name changes friends can see (2026-12-26).
-- So nobody can quietly rename themselves to pass as someone else:
--  * a name can change once every 30 days (setting it the first time is free)
--  * the old name is kept, and friends see "Becky is now Rebecca" for 14 days.
-- Adds two columns and a trigger; no rows change. Safe to run twice.

alter table public.profiles add column if not exists previous_name text;
alter table public.profiles add column if not exists name_changed_at timestamptz;

create or replace function public.track_name_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce(trim(old.display_name), '') = ''
     or lower(trim(coalesce(new.display_name, ''))) = lower(trim(old.display_name)) then
    return new;
  end if;
  -- The service role (admin fixes) has no auth.uid() and isn't limited.
  if auth.uid() is not null and old.name_changed_at is not null
     and old.name_changed_at > now() - interval '30 days' then
    raise exception 'name_change_limit' using hint = (old.name_changed_at + interval '30 days')::date::text;
  end if;
  new.previous_name := old.display_name;
  new.name_changed_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_track_name_change on public.profiles;
create trigger profiles_track_name_change
  before update of display_name on public.profiles
  for each row execute function public.track_name_change();

-- Your friends' name changes from the last 14 days.
create or replace function public.friend_name_changes()
returns table (friend_id uuid, display_name text, previous_name text, changed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name, p.previous_name, p.name_changed_at
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where (f.requester = auth.uid() or f.addressee = auth.uid())
    and f.status = 'accepted'
    and p.previous_name is not null
    and p.name_changed_at > now() - interval '14 days';
$$;

revoke execute on function public.friend_name_changes() from public, anon;
grant execute on function public.friend_name_changes() to authenticated;
revoke execute on function public.track_name_change() from public, anon, authenticated;
