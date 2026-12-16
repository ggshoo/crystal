-- 020: anonymous Christmas wish booth candles (2026-12-16)
-- The table keeps ownership for abuse controls and account cleanup, but the
-- public RPCs deliberately return only the message-facing fields.

create table if not exists public.candle_wishes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  message text not null check (char_length(btrim(message)) between 1 and 1000),
  created_at timestamptz not null default now()
);

alter table public.candle_wishes enable row level security;

revoke all on public.candle_wishes from anon, authenticated;

create index if not exists candle_wishes_created_at_idx
  on public.candle_wishes (created_at desc);

create index if not exists candle_wishes_user_created_at_idx
  on public.candle_wishes (user_id, created_at desc);

create or replace function public.light_candle(wish text)
returns table (id uuid, message text, created_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  inserted public.candle_wishes%rowtype;
  cleaned_message text := btrim(wish);
begin
  if current_user_id is null then
    raise exception 'not_authenticated';
  end if;

  if char_length(cleaned_message) not between 1 and 1000 then
    raise exception 'invalid_message';
  end if;

  -- Keep the shared wall welcoming and prevent accidental rapid submissions.
  if (
    select count(*)
    from public.candle_wishes
    where user_id = current_user_id
      and created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'rate_limited';
  end if;

  insert into public.candle_wishes (user_id, message)
  values (current_user_id, cleaned_message)
  returning * into inserted;

  return query select inserted.id, inserted.message, inserted.created_at;
end;
$$;

revoke all on function public.light_candle(text) from public, anon;
grant execute on function public.light_candle(text) to authenticated;

create or replace function public.list_candle_wishes(limit_count integer default 60)
returns table (id uuid, message text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select cw.id, cw.message, cw.created_at
  from public.candle_wishes as cw
  order by cw.created_at desc
  limit least(greatest(coalesce(limit_count, 60), 1), 100);
$$;

revoke all on function public.list_candle_wishes(integer) from public, anon;
grant execute on function public.list_candle_wishes(integer) to authenticated;
