-- 012 · Everyone on Crystal is listed in Friends by default; people can hide
-- themselves (2026-12-03). Run after 011.

alter table public.profiles
  add column if not exists discoverable boolean not null default true;
alter table public.profiles alter column discoverable set default true;
update public.profiles set discoverable = true;

-- Everyone who hasn't hidden themselves and has a name, except you.
create or replace function public.list_people()
returns table (id uuid, display_name text)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name from public.profiles p
  where p.discoverable and p.id <> auth.uid()
    and coalesce(trim(p.display_name), '') <> ''
  order by lower(p.display_name)
  limit 500;
$$;
