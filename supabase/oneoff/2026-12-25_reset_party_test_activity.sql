-- One-off, 2026-12-25 (Gigi asked): clear party activity from testing before
-- the Christmas Sticker Party, for Gigi's admin account only.
-- Run step 1 first and read the counts. Run step 2 only after checking them.
-- Keeps: RSVPs (party_guests), invites, Secret Santa pairs (party_santa),
-- and everything outside the party.

-- Step 1: who has party activity right now (read only).
select u.email, x.tbl, x.n
from (
  select user_id, 'card' tbl, count(*) n from public.party_card where party_id = 'christmas-2026' group by 1
  union all select user_id, 'events', count(*) from public.party_events where party_id = 'christmas-2026' group by 1
  union all select user_id, 'points', count(*) from public.party_points where party_id = 'christmas-2026' group by 1
  union all select user_id, 'plays', count(*) from public.party_plays where party_id = 'christmas-2026' group by 1
  union all select user_id, 'scores', count(*) from public.party_scores where party_id = 'christmas-2026' group by 1
  union all select user_id, 'ornaments', count(*) from public.party_ornaments where party_id = 'christmas-2026' group by 1
  union all select user_id, 'gluhwein', count(*) from public.party_gluhwein_tries where party_id = 'christmas-2026' group by 1
  union all select user_id, 'soup', count(*) from public.party_soup_crafts where party_id = 'christmas-2026' group by 1
  union all select user_id, 'donations', count(*) from public.party_donations where party_id = 'christmas-2026' group by 1
  union all select user_id, 'mayor', count(*) from public.party_mayor where party_id = 'christmas-2026' group by 1
) x join auth.users u on u.id = x.user_id
order by u.email, x.tbl;

-- Step 2: clear the admin's test activity and take party stickers off their pages.
do $$
declare me uuid;
begin
  if (select count(*) from public.profiles where is_admin) <> 1 then
    raise exception 'expected exactly one admin profile';
  end if;
  select p.id into me from public.profiles p where p.is_admin;
  delete from public.party_card           where party_id = 'christmas-2026' and user_id = me;
  delete from public.party_events         where party_id = 'christmas-2026' and user_id = me;
  delete from public.party_points         where party_id = 'christmas-2026' and user_id = me;
  delete from public.party_plays          where party_id = 'christmas-2026' and user_id = me;
  delete from public.party_scores         where party_id = 'christmas-2026' and user_id = me;
  delete from public.party_ornaments      where party_id = 'christmas-2026' and user_id = me;
  delete from public.party_gluhwein_tries where party_id = 'christmas-2026' and user_id = me;
  delete from public.party_soup_crafts    where party_id = 'christmas-2026' and user_id = me;
  delete from public.party_donations      where party_id = 'christmas-2026' and user_id = me;
  delete from public.party_mayor          where party_id = 'christmas-2026' and user_id = me;
  update public.sticker_pages
     set placed = coalesce((select jsonb_agg(e) from jsonb_array_elements(placed) e
                            where e->>'id' not like 'party:christmas-2026:%'), '[]'::jsonb),
         updated_at = now()
   where user_id = me;
end $$;
