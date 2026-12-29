-- 071 (2026-12-28, Gigi): keep the Christmas party open until Tue Dec 29, 2 PM Pacific,
-- and hold the finale movie until Gigi says to show it.
--   closes_at:   when set, the doors close at this moment instead of the night after ends_on.
--   finale_held: while true, the after-party shows "the finale is coming soon" and no movie.
-- The top 3 awards wait for closes_at too. Safe to run twice.

alter table public.parties add column if not exists closes_at timestamptz;
alter table public.parties add column if not exists finale_held boolean not null default false;

update public.parties
   set closes_at = timestamptz '2026-12-29 14:00 America/Los_Angeles',
       finale_held = true
 where id = 'christmas-2026';

create or replace function public.party_open_now(p_party text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.parties
    where id = p_party and launched_at is not null
      and now() >= starts_on::timestamp - interval '14 hours'
      and now() < coalesce(closes_at, (ends_on + 1)::timestamp + interval '14 hours'));
$$;
revoke all on function public.party_open_now(text) from public, anon;
grant execute on function public.party_open_now(text) to authenticated;

-- Same as 050, but it waits for closes_at when one is set.
create or replace function public.party_award_winners(p_party text)
returns int language plpgsql security definer set search_path = public, auth as $$
declare
  cid text := 'party-' || p_party || '-top3';
  n int;
begin
  if not exists (select 1 from public.challenges where id = cid) then return 0; end if;
  if not exists (select 1 from public.parties
                 where id = p_party and launched_at is not null
                   and now() >= coalesce(closes_at, (ends_on + 1)::timestamp + interval '14 hours')) then
    return 0;
  end if;
  if exists (select 1 from public.challenge_entries where challenge_id = cid) then return 0; end if;

  insert into public.challenge_entries (user_id, challenge_id, joined_at, completed_at)
  select t.user_id, cid, now(), now()
  from (
    select pp.user_id, sum(pp.delta) as won, max(pp.created_at) as last_at
    from public.party_points pp
    join auth.users u on u.id = pp.user_id
    left join public.profiles pr on pr.id = pp.user_id
    where pp.party_id = p_party
      and (pp.reason like 'game:%' or pp.reason like 'gluhwein:win:%')
      and not coalesce(pr.is_admin, false)
      and not coalesce(u.is_anonymous, false)
    group by pp.user_id
    having sum(pp.delta) > 0
    order by won desc, last_at asc
    limit 3
  ) t
  on conflict (user_id, challenge_id) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.party_award_winners(text) from public, anon, authenticated;

notify pgrst, 'reload schema';
