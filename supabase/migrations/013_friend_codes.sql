-- 013 - Friend IDs (2026-12-07). Every profile gets a short unique code
-- (like #K7Q2MX) so two friends with the same name can be told apart.
-- Safe to run more than once. Run after 011 and 012.

alter table public.profiles add column if not exists friend_code text;
create unique index if not exists profiles_friend_code_key on public.profiles (friend_code);

-- 6 characters, no look-alikes (no 0/O, 1/I).
create or replace function public.new_friend_code()
returns text language plpgsql volatile set search_path = public as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where friend_code = c);
  end loop;
  return c;
end;
$$;

update public.profiles set friend_code = public.new_friend_code() where friend_code is null;
alter table public.profiles alter column friend_code set default public.new_friend_code();

-- Return the code alongside names.
drop function if exists public.list_people();
create function public.list_people()
returns table (id uuid, display_name text, friend_code text)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.friend_code from public.profiles p
  where p.discoverable and p.id <> auth.uid()
    and coalesce(trim(p.display_name), '') <> ''
  order by lower(p.display_name)
  limit 500;
$$;

drop function if exists public.search_people(text);
create function public.search_people(q text)
returns table (id uuid, display_name text, friend_code text)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.friend_code from public.profiles p
  where p.discoverable and p.id <> auth.uid()
    and length(trim(q)) >= 2
    and (p.display_name ilike '%' || trim(q) || '%'
         or p.friend_code = upper(ltrim(trim(q), '#')))
  order by p.display_name limit 20;
$$;

drop function if exists public.my_friends();
create function public.my_friends()
returns table (friend_id uuid, display_name text, status text, incoming boolean, friend_code text)
language sql stable security definer set search_path = public as $$
  select case when f.requester = auth.uid() then f.addressee else f.requester end,
         p.display_name, f.status, f.addressee = auth.uid(), p.friend_code
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() in (f.requester, f.addressee);
$$;
