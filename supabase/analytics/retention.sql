-- Crystal retention queries
-- Read-only. Run one block at a time in the Supabase SQL Editor (project "krystal").
-- Every result is a count or a percent. No feelings, scores, journal text or names.
-- How to read the answers: docs/5-learning/RETENTION.md

-- Shared idea used below: a "day" is the check-in's date in the person's own
-- time zone (profiles.tz), or New York time if we don't know it.


-- 1. Is usage really dropping? People who checked in, per week, last 12 weeks.
with days as (
  select c.user_id,
         (c.occurred_at at time zone coalesce(p.tz, 'America/New_York'))::date as day
  from public.daily_checkins c
  left join public.profiles p on p.id = c.user_id
)
select date_trunc('week', day)::date as week,
       count(distinct user_id)        as people_checking_in,
       count(*)                       as check_ins
from days
where day >= current_date - 84
group by 1
order by 1;


-- 2. Do new people come back? Grouped by the week of their first check-in.
--    back_day_1 = checked in again the next day. back_week_2 = any check-in 7-13 days later.
--    back_day_30 = any check-in 30 or more days later.
with days as (
  select distinct c.user_id,
         (c.occurred_at at time zone coalesce(p.tz, 'America/New_York'))::date as day
  from public.daily_checkins c
  left join public.profiles p on p.id = c.user_id
), firsts as (
  select user_id, min(day) as first_day from days group by 1
)
select date_trunc('week', f.first_day)::date as first_week,
       count(*) as new_people,
       round(100.0 * count(*) filter (where exists (
         select 1 from days d where d.user_id = f.user_id and d.day = f.first_day + 1)) / count(*)) as pct_back_day_1,
       round(100.0 * count(*) filter (where exists (
         select 1 from days d where d.user_id = f.user_id and d.day between f.first_day + 7 and f.first_day + 13)) / count(*)) as pct_back_week_2,
       round(100.0 * count(*) filter (where exists (
         select 1 from days d where d.user_id = f.user_id and d.day >= f.first_day + 30)) / count(*)) as pct_back_day_30
from firsts f
group by 1
order by 1;


-- 3. When do people stop? How many check-in days people had before going quiet.
--    "Quiet" = no check-in in the last 7 days.
with days as (
  select distinct c.user_id,
         (c.occurred_at at time zone coalesce(p.tz, 'America/New_York'))::date as day
  from public.daily_checkins c
  left join public.profiles p on p.id = c.user_id
), per_user as (
  select user_id, count(*) as check_in_days, max(day) as last_day from days group by 1
)
select case
         when check_in_days = 1 then '1 day'
         when check_in_days <= 3 then '2-3 days'
         when check_in_days <= 7 then '4-7 days'
         when check_in_days <= 14 then '8-14 days'
         when check_in_days <= 30 then '15-30 days'
         else '31+ days' end as days_before_stopping,
       count(*) as quiet_people
from per_user
where last_day < current_date - 7
group by 1
order by min(check_in_days);


-- 4. What do people who stay do differently? (the main question)
--    Looks at people whose first check-in was 30+ days ago.
--    "Stayed" = checked in at least once in the last 14 days.
--    For each group: what share did each thing in their FIRST 7 DAYS.
with days as (
  select distinct c.user_id,
         (c.occurred_at at time zone coalesce(p.tz, 'America/New_York'))::date as day
  from public.daily_checkins c
  left join public.profiles p on p.id = c.user_id
), base as (
  select user_id, min(day) as first_day, max(day) as last_day
  from days group by 1
  having min(day) <= current_date - 30
), traits as (
  select b.user_id,
         (b.last_day >= current_date - 14) as stayed,
         coalesce(u.is_anonymous, false) as is_guest,
         coalesce(pr.email_reminders, false) as reminders_on,
         (select count(*) from days d where d.user_id = b.user_id
            and d.day < b.first_day + 7) as week1_days,
         exists (select 1 from public.friendships f
                 where f.status = 'accepted'
                   and (f.requester = b.user_id or f.addressee = b.user_id)
                   and f.created_at < b.first_day + 7) as friend_week1,
         exists (select 1 from public.notes n
                 where n.from_user = b.user_id and n.created_at < b.first_day + 7) as sent_note_week1,
         exists (select 1 from public.notes n
                 where n.to_user = b.user_id and n.created_at < b.first_day + 7) as got_note_week1,
         exists (select 1 from public.journal_entries j
                 where j.user_id = b.user_id and j.created_at < b.first_day + 7
                   and coalesce(j.sensation, j.meaning, j.helpfulness) is not null) as journaled_week1,
         exists (select 1 from public.challenge_entries ce
                 where ce.user_id = b.user_id) as joined_a_challenge
  from base b
  left join auth.users u on u.id = b.user_id
  left join public.profiles pr on pr.id = b.user_id
)
select case when stayed then 'stayed' else 'left' end as grp,
       count(*) as people,
       round(avg(week1_days), 1) as avg_check_in_days_week1,
       round(100.0 * avg(is_guest::int))          as pct_guest,
       round(100.0 * avg(reminders_on::int))      as pct_reminders_on,
       round(100.0 * avg(friend_week1::int))      as pct_friend_week1,
       round(100.0 * avg(sent_note_week1::int))   as pct_sent_note_week1,
       round(100.0 * avg(got_note_week1::int))    as pct_got_note_week1,
       round(100.0 * avg(journaled_week1::int))   as pct_journaled_week1,
       round(100.0 * avg(joined_a_challenge::int)) as pct_joined_challenge
from traits
group by 1;


-- 5. Did a broken streak come right before leaving?
--    For quiet people (nothing in 7 days): the gap before their LAST check-in.
--    A big share with "missed 2+ days" means a lost streak may have pushed them out.
with days as (
  select distinct c.user_id,
         (c.occurred_at at time zone coalesce(p.tz, 'America/New_York'))::date as day
  from public.daily_checkins c
  left join public.profiles p on p.id = c.user_id
), gaps as (
  select user_id, day, day - lag(day) over (partition by user_id order by day) as gap,
         row_number() over (partition by user_id order by day desc) as rn
  from days
)
select case when gap is null then 'only one check-in'
            when gap = 1 then 'came the day before (streak alive)'
            when gap = 2 then 'missed 1 day'
            else 'missed 2+ days' end as before_last_check_in,
       count(*) as quiet_people
from gaps
where rn = 1 and day < current_date - 7
group by 1
order by 2 desc;


-- 6. Do reminder emails help? Active vs quiet, by reminder setting and ignored count.
with last as (
  select user_id, max(occurred_at) as last_at from public.daily_checkins group by 1
)
select pr.email_reminders,
       case when pr.reminder_ignored = 0 then '0'
            when pr.reminder_ignored <= 3 then '1-3'
            else '4+' end as reminders_ignored,
       count(*) filter (where l.last_at >= now() - interval '7 days') as active_people,
       count(*) filter (where l.last_at <  now() - interval '7 days') as quiet_people
from public.profiles pr
join last l on l.user_id = pr.id
group by 1, 2
order by 1, 2;


-- 7. Party pull: did the Christmas invite bring quiet people back?
--    Run after Dec 26. Counts RSVPs among people who had been quiet 7+ days before Dec 19.
with last_before as (
  select user_id, max(occurred_at) as last_at
  from public.daily_checkins
  where occurred_at < '2026-12-19'
  group by 1
)
select case when lb.last_at < timestamptz '2026-12-12' then 'quiet before invite' else 'active before invite' end as grp,
       count(*) as people,
       count(g.user_id) as rsvped,
       count(*) filter (where exists (select 1 from public.daily_checkins c
                                      where c.user_id = lb.user_id and c.occurred_at >= '2026-12-19')) as checked_in_since
from last_before lb
left join public.party_guests g on g.user_id = lb.user_id and g.party_id like 'christmas%'
group by 1;


-- 8. Feedback inbox: how much came in, by week and kind.
select date_trunc('week', created_at)::date as week, kind, count(*)
from public.feedback_submissions
group by 1, 2
order by 1 desc, 2;


-- 9. Is the feedback table live? 019_feedback_submissions clashed and was never run;
--    it is now 038_feedback_submissions.sql. Run 038, then this should say true.
--    (020_candle_wishes was never run and isn't needed: candles are party_events rows.)
select 'feedback_submissions table' as thing, to_regclass('public.feedback_submissions') is not null as exists_live
union all
select 'mail tracker (039) columns', exists (
  select 1 from information_schema.columns
  where table_schema = 'public' and table_name = 'mail_requests' and column_name = 'delivered_at');


-- 10. Signed-in accounts only (guests were test accounts), one row per account.
--     No names, emails or ids: just dates and counts. Gigi's own account has admin = true.
--     last4wks = check-in days in each of the last 4 weeks, oldest first.
with real as (
  select u.id, coalesce(pr.is_admin,false) admin, coalesce(pr.tz,'America/New_York') tz, pr.email_reminders rem, pr.reminder_ignored ign, u.created_at signup
  from auth.users u left join public.profiles pr on pr.id=u.id
  where not coalesce(u.is_anonymous,false)
), days as (
  select distinct c.user_id, (c.occurred_at at time zone r.tz)::date as day
  from public.daily_checkins c join real r on r.id=c.user_id
), per as (
  select r.*, min(d.day) first_day, max(d.day) last_day, count(d.day) n,
    count(*) filter (where d.day >= current_date-6) wk0,
    count(*) filter (where d.day between current_date-13 and current_date-7) wk1,
    count(*) filter (where d.day between current_date-20 and current_date-14) wk2,
    count(*) filter (where d.day between current_date-27 and current_date-21) wk3
  from real r left join days d on d.user_id=r.id group by r.id, r.admin, r.tz, r.rem, r.ign, r.signup
)
select json_agg(t order by t.first_day nulls last)::text from (
select p.admin, p.signup::date as signup, p.first_day, p.last_day, current_date - p.last_day days_since, p.n total_days,
  p.wk3||'/'||p.wk2||'/'||p.wk1||'/'||p.wk0 as last4wks,
  (select max(g) from (select day - lag(day) over (order by day) g from days d where d.user_id=p.id) x) longest_gap,
  s.current_streak, s.longest_streak,
  (select count(*) from public.journal_entries j where j.user_id=p.id and coalesce(j.sensation,j.meaning,j.helpfulness) is not null) journals,
  (select count(*) from public.friendships f where f.status='accepted' and (f.requester=p.id or f.addressee=p.id)) friends,
  (select count(*) from public.notes n where n.from_user=p.id) notes_sent,
  (select count(*) from public.notes n where n.to_user=p.id) notes_got,
  (select count(*) from public.notes n where n.to_user=p.id and n.read_at is null) notes_unread,
  (select case when jsonb_typeof(sp.placed)='array' then jsonb_array_length(sp.placed) end from public.sticker_pages sp where sp.user_id=p.id) stickers_placed,
  (select to_char(sp.updated_at,'MM-DD') from public.sticker_pages sp where sp.user_id=p.id) book_edited,
  (select count(*) from public.challenge_entries ce where ce.user_id=p.id) chal_joined,
  (select count(*) from public.challenge_entries ce where ce.user_id=p.id and ce.completed_at is not null) chal_done,
  (select count(*) from public.sticker_gifts g where g.from_user=p.id) gifts_sent,
  exists(select 1 from public.party_guests g where g.user_id=p.id) party_rsvp,
  (select count(*) from public.party_events e where e.user_id=p.id) party_events,
  p.rem reminders_on, p.ign reminders_ignored,
  (select string_agg(to_char(h,'FM00'),',') from (select distinct extract(hour from c.occurred_at at time zone p.tz)::int h from public.daily_checkins c where c.user_id=p.id order by 1) hh) hours
from per p left join public.user_stats s on s.user_id=p.id
) t;
