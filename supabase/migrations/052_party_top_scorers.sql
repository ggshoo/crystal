-- 052: the top scorers board (2026-12-26, Gigi): who's in the top 3 and how
-- far you are from it. Points count the same way as the top 3 prize (050):
-- game and Glühwein wins only, no admins, no guests without an account.
-- First names only, like the other leaderboards. Safe to run twice.

create or replace function public.party_top_scorers(p_party text)
returns jsonb language sql stable security definer set search_path = public, auth as $$
  with won as (
    select pp.user_id, sum(pp.delta)::int as pts, max(pp.created_at) as last_at
    from public.party_points pp
    join auth.users u on u.id = pp.user_id
    left join public.profiles pr on pr.id = pp.user_id
    where pp.party_id = p_party
      and (pp.reason like 'game:%' or pp.reason like 'gluhwein:win:%')
      and not coalesce(pr.is_admin, false)
      and not coalesce(u.is_anonymous, false)
    group by pp.user_id
    having sum(pp.delta) > 0
  ),
  ranked as (
    select w.*, row_number() over (order by w.pts desc, w.last_at asc) as rnk from won w
  ),
  mine as (
    select coalesce(sum(pp.delta), 0)::int as pts
    from public.party_points pp
    where pp.party_id = p_party and pp.user_id = auth.uid()
      and (pp.reason like 'game:%' or pp.reason like 'gluhwein:win:%')
  )
  select case when not public.party_visible(p_party) then null else jsonb_build_object(
    'top', coalesce((select jsonb_agg(jsonb_build_object(
              'rank', r.rnk,
              'first_name', split_part(coalesce(nullif(trim(p.display_name), ''), 'Guest'), ' ', 1),
              'pts', r.pts,
              'mine', r.user_id = auth.uid()) order by r.rnk)
            from ranked r left join public.profiles p on p.id = r.user_id where r.rnk <= 3), '[]'::jsonb),
    'my_rank', (select r.rnk from ranked r where r.user_id = auth.uid()),
    'my_pts', (select pts from mine),
    'third_pts', (select r.pts from ranked r where r.rnk = 3),
    'players', (select count(*) from ranked)
  ) end;
$$;
revoke all on function public.party_top_scorers(text) from public, anon;
grant execute on function public.party_top_scorers(text) to authenticated;

notify pgrst, 'reload schema';
