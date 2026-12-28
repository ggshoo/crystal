-- 070 (2026-12-28, Gigi): give a friend any of your stickers, not only daily ones.
-- Notes and milestones can't be given, and decor can't either (it's reusable).
-- A gift you got can be given on. The sticker still leaves your book.
-- Safe to run twice.

-- Is this sticker mine to give?
--   daily:<date>…                 checked in around that day (as before)
--   pack:<pack>:<slug>            the pack is earned, or that sticker was picked, in my book settings
--   party:<party>:<slug>…         I was a guest at that party
--   survey:<survey>               I answered that survey
--   gift:<gift id>:<sticker>      a friend gave it to me and I opened it
create or replace function public.owns_sticker(uid uuid, sticker text)
returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when sticker ~ '^daily:\d{4}-\d{2}-\d{2}(:\d{1,2})?$' then public.owns_daily(uid, sticker)
    when sticker ~ '^pack:[a-z0-9-]+:[a-z0-9-]+$' then exists (
      select 1
      from public.sticker_pages p, jsonb_array_elements(case when jsonb_typeof(p.placed) = 'array' then p.placed else '[]'::jsonb end) s
      where p.user_id = uid and s ->> 'id' = '__book'
        and (
          coalesce(s -> 'earned', '[]'::jsonb) ? split_part(sticker, ':', 2)
          or exists (
            select 1 from jsonb_array_elements(case when jsonb_typeof(s -> 'packPicks') = 'array' then s -> 'packPicks' else '[]'::jsonb end) k
            where k ->> 'id' = sticker
          )
        ))
    when sticker like 'party:%' then exists (
      select 1 from public.party_guests g where g.party_id = split_part(sticker, ':', 2) and g.user_id = uid)
    when sticker like 'survey:%' then exists (
      select 1 from public.survey_responses r where r.survey_id = split_part(sticker, ':', 2) and r.user_id = uid)
    when sticker like 'gift:%' then exists (
      select 1 from public.sticker_gifts g
      where g.id::text = split_part(owns_sticker.sticker, ':', 2) and g.to_user = uid and g.opened_at is not null
        and owns_sticker.sticker = 'gift:' || g.id::text || ':' || g.sticker)
    else false
  end;
$$;
revoke all on function public.owns_sticker(uuid, text) from public, anon;
grant execute on function public.owns_sticker(uuid, text) to authenticated;

-- The old check allowed daily stickers only.
alter table public.sticker_gifts drop constraint if exists sticker_gifts_sticker_check;
alter table public.sticker_gifts drop constraint if exists sticker_gifts_sticker_kind;
alter table public.sticker_gifts add constraint sticker_gifts_sticker_kind
  check (sticker ~ '^(daily|pack|party|survey|gift):' and char_length(sticker) <= 400);

drop policy if exists "gifts_give_to_friend" on public.sticker_gifts;
create policy "gifts_give_to_friend" on public.sticker_gifts for insert
  with check (
    auth.uid() = from_user
    and public.is_real_user()
    and public.are_friends(from_user, to_user)
    and public.owns_sticker(from_user, sticker)
    and opened_at is null and emailed_at is null
  );

notify pgrst, 'reload schema';
