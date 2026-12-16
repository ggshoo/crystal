-- 024: Christmas Market station flows (2026-12-16).
-- Server-owned ledgers protect points, donations, ornament placement, and
-- one-per-day soup crafting. Safe to run more than once.

-- ─── Varwick Warming Center donations ──────────────────────────────────────
create table if not exists public.party_donations (
  id          uuid primary key default gen_random_uuid(),
  party_id    text not null references public.parties(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  amount_cents int not null check (amount_cents > 0),
  method      text not null check (method in ('points', 'sticker')),
  sticker     text,
  created_at  timestamptz not null default now()
);
create unique index if not exists party_donations_sticker_once
  on public.party_donations (party_id, user_id, sticker)
  where method = 'sticker' and sticker is not null;
alter table public.party_donations enable row level security;
drop policy if exists "party_donations_read" on public.party_donations;
create policy "party_donations_read" on public.party_donations
  for select using (user_id = auth.uid() or public.are_friends(auth.uid(), user_id));

create or replace function public.party_community_donations(p_party text)
returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount_cents), 0)::int from public.party_donations
  where party_id = p_party;
$$;
revoke all on function public.party_community_donations(text) from public, anon;
grant execute on function public.party_community_donations(text) to authenticated;

create or replace function public.party_donate_points(p_party text)
returns int language plpgsql security definer set search_path = public as $$
declare bal int;
begin
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = auth.uid()) then raise exception 'not a guest'; end if;
  if exists (select 1 from public.party_donations where party_id = p_party and user_id = auth.uid() and method = 'points') then raise exception 'already donated points'; end if;
  select coalesce(sum(delta), 0) into bal from public.party_points where party_id = p_party and user_id = auth.uid();
  if bal < 50 then raise exception 'not enough points'; end if;
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, auth.uid(), -50, 'donation:warming-center:$5');
  insert into public.party_donations (party_id, user_id, amount_cents, method) values (p_party, auth.uid(), 500, 'points');
  return public.party_community_donations(p_party);
end $$;
revoke all on function public.party_donate_points(text) from public, anon;
grant execute on function public.party_donate_points(text) to authenticated;

create or replace function public.party_donate_sticker(p_party text, p_sticker text)
returns int language plpgsql security definer set search_path = public as $$
begin
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = auth.uid()) then raise exception 'not a guest'; end if;
  if not public.owns_daily(auth.uid(), p_sticker) then raise exception 'sticker not owned'; end if;
  insert into public.party_donations (party_id, user_id, amount_cents, method, sticker)
  values (p_party, auth.uid(), 100, 'sticker', p_sticker);
  return public.party_community_donations(p_party);
exception when unique_violation then
  raise exception 'sticker already donated';
end $$;
revoke all on function public.party_donate_sticker(text, text) from public, anon;
grant execute on function public.party_donate_sticker(text, text) to authenticated;

-- Donated daily stickers leave the donor's usable collection and cannot be
-- wrapped or donated again.
create or replace function public.owns_daily(uid uuid, sticker text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.daily_checkins c
    where c.user_id = uid
      and c.occurred_at >= (substring(sticker from 7 for 10))::date - interval '1 day'
      and c.occurred_at <  (substring(sticker from 7 for 10))::date + interval '2 days'
  ) and not exists (
    select 1 from public.party_donations d
    where d.user_id = uid and d.sticker = sticker and d.method = 'sticker'
  );
$$;

create table if not exists public.party_soup_crafts (
  party_id   text not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  craft_day  date not null default current_date,
  created_at timestamptz not null default now(),
  primary key (party_id, user_id, craft_day)
);
alter table public.party_soup_crafts enable row level security;
drop policy if exists "party_soup_crafts_read" on public.party_soup_crafts;
create policy "party_soup_crafts_read" on public.party_soup_crafts for select using (user_id = auth.uid());

create or replace function public.party_make_soup_sticker(p_party text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = auth.uid()) then raise exception 'not a guest'; end if;
  if not exists (select 1 from public.party_donations where party_id = p_party and user_id = auth.uid()) then raise exception 'donate first'; end if;
  insert into public.party_soup_crafts (party_id, user_id, craft_day) values (p_party, auth.uid(), current_date);
  return true;
exception when unique_violation then
  return false;
end $$;
revoke all on function public.party_make_soup_sticker(text) from public, anon;
grant execute on function public.party_make_soup_sticker(text) to authenticated;

-- ─── Trivia entry fee ───────────────────────────────────────────────────────
create or replace function public.party_start_trivia(p_party text, p_level text)
returns int language plpgsql security definer set search_path = public as $$
declare bal int;
begin
  if p_level not in ('easy', 'hard') then raise exception 'unknown level'; end if;
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = auth.uid()) then raise exception 'not a guest'; end if;
  select coalesce(sum(delta), 0) into bal from public.party_points where party_id = p_party and user_id = auth.uid();
  if bal < 10 then raise exception 'not enough points'; end if;
  insert into public.party_points (party_id, user_id, delta, reason) values (p_party, auth.uid(), -10, 'trivia:entry:' || p_level);
  return bal - 10;
end $$;
revoke all on function public.party_start_trivia(text, text) from public, anon;
grant execute on function public.party_start_trivia(text, text) to authenticated;

-- ─── Community tree ornaments ──────────────────────────────────────────────
create table if not exists public.party_ornaments (
  id         uuid primary key default gen_random_uuid(),
  party_id   text not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  ornament   text not null check (ornament in ('star', 'bell', 'heart', 'snowflake', 'candy', 'moon')),
  placed_at  timestamptz not null default now(),
  unique (party_id, user_id)
);
alter table public.party_ornaments enable row level security;
drop policy if exists "party_ornaments_read" on public.party_ornaments;
create policy "party_ornaments_read" on public.party_ornaments for select using (public.party_visible(party_id));

create or replace function public.party_hang_ornament(p_party text, p_ornament text)
returns uuid language plpgsql security definer set search_path = public as $$
declare oid uuid;
begin
  if not public.party_open_now(p_party) then raise exception 'the party is closed'; end if;
  if not exists (select 1 from public.party_guests where party_id = p_party and user_id = auth.uid()) then raise exception 'not a guest'; end if;
  if p_ornament not in ('star', 'bell', 'heart', 'snowflake', 'candy', 'moon') then raise exception 'unknown ornament'; end if;
  insert into public.party_ornaments (party_id, user_id, ornament) values (p_party, auth.uid(), p_ornament)
  on conflict (party_id, user_id) do update set ornament = excluded.ornament returning id into oid;
  return oid;
end $$;
revoke all on function public.party_hang_ornament(text, text) from public, anon;
grant execute on function public.party_hang_ornament(text, text) to authenticated;

create or replace function public.party_tree_ornaments(p_party text)
returns table (id uuid, ornament text, first_name text, user_id uuid)
language sql stable security definer set search_path = public as $$
  select o.id, o.ornament, split_part(coalesce(nullif(trim(p.display_name), ''), 'Guest'), ' ', 1), o.user_id
  from public.party_ornaments o join public.profiles p on p.id = o.user_id
  where o.party_id = p_party and public.party_visible(p_party)
  order by o.placed_at;
$$;
revoke all on function public.party_tree_ornaments(text) from public, anon;
grant execute on function public.party_tree_ornaments(text) to authenticated;
