-- 046: tell people when they earn a physical sticker (2026-12-21)
--
-- The hourly send-reminders job sends one phone notification (or an email if
-- no phone is saved) to anyone who finished a physical sticker challenge and
-- hasn't added an address yet. Safe to run twice.

-- Wins from before this migration are marked as already told, so nobody gets
-- a late message. Only done the first time (when the column is new).
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'challenge_entries' and column_name = 'won_notified_at') then
    alter table public.challenge_entries add column won_notified_at timestamptz;
    update public.challenge_entries set won_notified_at = now() where completed_at is not null;
  end if;
end $$;

-- For the hourly job only. Sends between 9 AM and 9 PM their time. Guests
-- never get email, so they show up here only with a saved phone.
create or replace function public.sticker_wins_to_notify()
returns table (user_id uuid, challenge_id text, challenge_kind text, goal int, reward text,
               email text, display_name text, tz text)
language sql security definer set search_path = public, auth as $$
  select e.user_id, e.challenge_id, c.kind, c.goal, c.reward,
         case when coalesce(u.is_anonymous, false) then null else nullif(u.email::text, '') end,
         p.display_name, coalesce(p.tz, 'America/New_York')
  from public.challenge_entries e
  join public.challenges c on c.id = e.challenge_id
  join auth.users u on u.id = e.user_id
  left join public.profiles p on p.id = e.user_id
  where e.completed_at is not null
    and e.won_notified_at is null
    and c.reward <> 'digital'
    and not exists (select 1 from public.mail_requests m
                    where m.user_id = e.user_id and m.challenge_id = e.challenge_id)
    and extract(hour from now() at time zone coalesce(p.tz, 'America/New_York')) between 9 and 20
    and ((not coalesce(u.is_anonymous, false) and coalesce(u.email, '') <> '')
         or exists (select 1 from public.push_tokens t where t.user_id = e.user_id))
$$;
revoke all on function public.sticker_wins_to_notify() from public, anon, authenticated;
