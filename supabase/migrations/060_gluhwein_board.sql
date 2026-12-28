-- 060: Glühwein board (2026-12-27, Gigi): who passed the apprentice test
-- (Level 1) and the master's test (Level 2), in the order they passed, with
-- how many tries it took. First names only, like the other boards; guests
-- without an account are left out. Read only. Safe to run twice.

create or replace function public.party_gluhwein_board(p_party text)
returns jsonb language sql stable security definer set search_path = public, auth as $$
  with tries as (
    select t.user_id, t.level, t.started_at, t.ok
    from public.party_gluhwein_tries t
    join auth.users u on u.id = t.user_id
    where t.party_id = p_party and t.tasted_at is not null
      and t.level in ('easy', 'advanced')
      and not coalesce(u.is_anonymous, false)
  ),
  wins as (
    select w.user_id, w.level, w.started_at as passed_at,
           (select count(*) from tries x
             where x.user_id = w.user_id and x.level = w.level and x.started_at <= w.started_at)::int as tries
    from tries w where w.ok
  ),
  named as (
    select w.*, split_part(coalesce(nullif(trim(p.display_name), ''), 'Guest'), ' ', 1) as first_name
    from wins w left join public.profiles p on p.id = w.user_id
  )
  select case when not public.party_visible(p_party) then null else jsonb_build_object(
    'apprentices', coalesce((select jsonb_agg(jsonb_build_object('first_name', r.first_name, 'tries', r.tries, 'mine', r.user_id = auth.uid()) order by r.passed_at)
                             from named r where r.level = 'easy'), '[]'::jsonb),
    'masters', coalesce((select jsonb_agg(jsonb_build_object('first_name', r.first_name, 'tries', r.tries, 'mine', r.user_id = auth.uid()) order by r.passed_at)
                         from named r where r.level = 'advanced'), '[]'::jsonb),
    'tried', (select count(distinct user_id) from tries)
  ) end;
$$;
revoke all on function public.party_gluhwein_board(text) from public, anon;
grant execute on function public.party_gluhwein_board(text) to authenticated;

notify pgrst, 'reload schema';
