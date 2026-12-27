-- 057: Hang ornaments where you tap on the big Gift Tree (2026-12-26, Gigi).
-- A new set of ornaments each party day, one ornament per person per day,
-- each with its spot on the tree (x, y from 0 to 1). The old party_ornaments
-- row is still kept up to date, so opening your gift works as before.
-- Adds a table and two functions; no rows change. Safe to run twice.

create table if not exists public.party_tree_hangs (
  id         uuid primary key default gen_random_uuid(),
  party_id   text not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  hang_day   date not null,
  ornament   text not null check (ornament ~ '^[a-z]{2,20}$'),
  x          real not null check (x between 0 and 1),
  y          real not null check (y between 0 and 1),
  placed_at  timestamptz not null default now(),
  unique (party_id, user_id, hang_day)
);
alter table public.party_tree_hangs enable row level security;
revoke all on public.party_tree_hangs from public, anon, authenticated;

create or replace function public.party_hang_on_tree(p_party text, p_ornament text, p_x real, p_y real)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  hid uuid;
  today date := (now() at time zone 'America/New_York')::date;
begin
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = auth.uid()) then raise exception 'not a guest'; end if;
  if p_ornament not in ('star', 'bell', 'heart', 'snowflake', 'candy', 'moon',
                        'tree', 'gift', 'mitten', 'cane', 'snowman', 'gingerbread',
                        'holly', 'cocoa', 'dove', 'lantern', 'pinecone', 'sled') then
    raise exception 'unknown ornament';
  end if;
  insert into public.party_tree_hangs (party_id, user_id, hang_day, ornament, x, y)
    values (p_party, auth.uid(), today, p_ornament, least(1, greatest(0, p_x)), least(1, greatest(0, p_y)))
  on conflict (party_id, user_id, hang_day) do update set ornament = excluded.ornament, x = excluded.x, y = excluded.y, placed_at = now()
  returning id into hid;
  -- Keep the first-day row so the gift still opens. Only the six first-day
  -- ornaments fit its check, so later ones store as a star there.
  insert into public.party_ornaments (party_id, user_id, ornament)
    values (p_party, auth.uid(), case when p_ornament in ('star', 'bell', 'heart', 'snowflake', 'candy', 'moon') then p_ornament else 'star' end)
  on conflict (party_id, user_id) do nothing;
  return hid;
end $$;
revoke all on function public.party_hang_on_tree(text, text, real, real) from public, anon;
grant execute on function public.party_hang_on_tree(text, text, real, real) to authenticated;

-- Everything on the tree: today's spots plus earlier days', with first names.
-- Ornaments hung before 057 (no spot) show up in a ring near the bottom.
create or replace function public.party_tree_hangs_list(p_party text)
returns table (id uuid, ornament text, x real, y real, first_name text, user_id uuid, today boolean)
language sql stable security definer set search_path = public as $$
  select h.id, h.ornament, h.x, h.y, split_part(coalesce(nullif(trim(p.display_name), ''), 'Guest'), ' ', 1), h.user_id,
         h.hang_day = (now() at time zone 'America/New_York')::date
  from public.party_tree_hangs h join public.profiles p on p.id = h.user_id
  where h.party_id = p_party and public.party_visible(p_party)
  union all
  select o.id, o.ornament, null::real, null::real, split_part(coalesce(nullif(trim(p.display_name), ''), 'Guest'), ' ', 1), o.user_id, false
  from public.party_ornaments o join public.profiles p on p.id = o.user_id
  where o.party_id = p_party and public.party_visible(p_party)
    and not exists (select 1 from public.party_tree_hangs h where h.party_id = o.party_id and h.user_id = o.user_id)
  order by 1;
$$;
revoke all on function public.party_tree_hangs_list(text) from public, anon;
grant execute on function public.party_tree_hangs_list(text) to authenticated;
