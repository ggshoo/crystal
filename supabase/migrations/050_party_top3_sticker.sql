-- 050: the top 3 scorers at the Christmas Market win a physical sticker
-- (2026-12-26, Gigi). Safe to run twice.
--
-- The prize is a hidden "award" challenge. People only see it once they've
-- won it, and then it works like any physical sticker challenge: the home
-- card, the win notice and the address form. Nobody can join or finish it
-- themselves. An hourly job hands it out once the party has closed
-- everywhere (Monday night in the last time zone).

-- 1. Award challenges: hidden until you have one.
alter table public.challenges add column if not exists award boolean not null default false;

drop policy if exists "challenges_read" on public.challenges;
create policy "challenges_read" on public.challenges for select using (
  auth.role() = 'authenticated'
  and (not award or exists (select 1 from public.challenge_entries e
                            where e.challenge_id = challenges.id and e.user_id = auth.uid()))
);

insert into public.challenges (id, title, description, kind, goal, reward, sticker, counts_history, award)
values ('party-christmas-2026-top3', 'Top 3 at the Christmas Market',
        'You were one of the top 3 scorers at the 1st Christmas Sticker Party. Pick any sticker in your book and we''ll mail it to you.',
        'total', 1, 'physical', 'mail-rocket', false, true)
on conflict (id) do update set award = true, title = excluded.title, description = excluded.description;

-- 2. complete_challenge can't finish an award challenge. Edited in place so
--    the rest of the live function stays as it is.
do $$
declare
  def text := pg_get_functiondef('public.complete_challenge(text, text)'::regprocedure);
begin
  if position('not coalesce(award, false)' in def) = 0 then
    def := replace(def, 'from public.challenges where id = cid;',
                        'from public.challenges where id = cid and not coalesce(award, false);');
    if position('not coalesce(award, false)' in def) = 0 then
      raise exception 'complete_challenge did not match; not changed';
    end if;
    execute def;
  end if;
end $$;

-- 3. Hand out the prize: most points won in games (not welcome points,
--    donations or refills). Admins and guests without an account are left
--    out. Ties go to whoever got there first. Runs once per party.
create or replace function public.party_award_winners(p_party text)
returns int language plpgsql security definer set search_path = public, auth as $$
declare
  cid text := 'party-' || p_party || '-top3';
  n int;
begin
  if not exists (select 1 from public.challenges where id = cid) then return 0; end if;
  if not exists (select 1 from public.parties
                 where id = p_party and launched_at is not null
                   and now() >= (ends_on + 1)::timestamp + interval '14 hours') then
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

-- 4. Check every hour; it does nothing until the party has closed.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('crystal-party-winners', '41 * * * *', $q$select public.party_award_winners('christmas-2026')$q$);
  end if;
end $$;

notify pgrst, 'reload schema';
