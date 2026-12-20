-- 039: physical sticker tracker (2026-12-19, GitHub issue #5)
--
-- A mailed sticker now moves through: to_send (Ordered) -> confirmed ->
-- sent (Mailed, with the date) -> on_the_way -> delivered. The person says
-- when it arrived (or that it hasn't yet). Gigi moves the other steps from
-- Admin, and gets an email when someone enters an address.
-- Safe to run twice.

-- 1. More steps. 'to_send' and 'sent' keep their meaning, so old rows and
--    the "on its way" email keep working.
alter table public.mail_requests drop constraint if exists mail_requests_status_check;
alter table public.mail_requests add constraint mail_requests_status_check
  check (status in ('to_send', 'confirmed', 'sent', 'on_the_way', 'delivered', 'not_arrived'));

alter table public.mail_requests
  add column if not exists confirmed_at     timestamptz,
  add column if not exists on_the_way_at    timestamptz,
  add column if not exists delivered_at     timestamptz,
  add column if not exists not_arrived_at   timestamptz;

-- Rows from before this migration were seen by Gigi already: don't email her
-- about them. Only done the first time (when the column is new).
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'mail_requests' and column_name = 'admin_emailed_at') then
    alter table public.mail_requests add column admin_emailed_at timestamptz;
    update public.mail_requests set admin_emailed_at = created_at;
  end if;
end $$;

-- 2. Stamp each step's date the first time it is reached. Moving to a later
--    step fills in the earlier dates too.
create or replace function public.mail_sent_stamp()
returns trigger language plpgsql as $$
declare
  rank_new int := array_position(array['to_send','confirmed','sent','on_the_way','delivered'], new.status);
begin
  if rank_new is not null and rank_new >= 2 and new.confirmed_at is null then new.confirmed_at := now(); end if;
  if rank_new is not null and rank_new >= 3 and new.sent_at is null then new.sent_at := now(); end if;
  if rank_new is not null and rank_new >= 4 and new.on_the_way_at is null then new.on_the_way_at := now(); end if;
  if new.status = 'delivered' and new.delivered_at is null then new.delivered_at := now(); end if;
  if new.status = 'not_arrived' then new.not_arrived_at := now(); end if;
  return new;
end $$;
drop trigger if exists mail_sent_stamp on public.mail_requests;
create trigger mail_sent_stamp before update on public.mail_requests
  for each row execute function public.mail_sent_stamp();

-- 3. The "on its way" email also goes out if Gigi skips straight past Mailed.
create or replace function public.mail_to_notify()
returns table (id uuid, user_id uuid, sender_email text, sender_name text, kind text, sticker text,
               recipient_name text, recipient_email text, note text, email_reminders boolean)
language sql security definer set search_path = public, auth as $$
  select m.id, m.user_id, u.email, p.display_name, m.kind, m.sticker,
         m.recipient_name, m.recipient_email, m.note, coalesce(p.email_reminders, true)
  from public.mail_requests m
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  where m.status in ('sent', 'on_the_way') and m.notified_at is null
$$;
revoke all on function public.mail_to_notify() from public, anon, authenticated;

-- 4. The person says if it arrived. Only their own sticker, and only once it
--    has been mailed. "Not yet" can be changed to "arrived" later.
create or replace function public.mail_report_arrival(mid uuid, arrived boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  cur text;
begin
  select status into cur from public.mail_requests where id = mid and user_id = auth.uid() for update;
  if cur is null then return 'not_found'; end if;
  if cur not in ('sent', 'on_the_way', 'not_arrived', 'delivered') then return 'not_mailed_yet'; end if;
  update public.mail_requests set status = case when arrived then 'delivered' else 'not_arrived' end where id = mid;
  return 'ok';
end $$;
revoke all on function public.mail_report_arrival(uuid, boolean) from public, anon;
grant execute on function public.mail_report_arrival(uuid, boolean) to authenticated;

-- 5. Admin: every request with its address, newest first.
create or replace function public.admin_mail_requests()
returns table (id uuid, created_at timestamptz, status text, kind text, sticker text, challenge_id text,
               sender_name text, sender_email text, recipient_name text, address_line1 text, address_line2 text,
               city text, region text, postal_code text, country text, note text,
               confirmed_at timestamptz, sent_at timestamptz, on_the_way_at timestamptz,
               delivered_at timestamptz, not_arrived_at timestamptz)
language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'admins_only'; end if;
  return query
    select m.id, m.created_at, m.status, m.kind, m.sticker, m.challenge_id,
           p.display_name, u.email::text, m.recipient_name, m.address_line1, m.address_line2,
           m.city, m.region, m.postal_code, m.country, m.note,
           m.confirmed_at, m.sent_at, m.on_the_way_at, m.delivered_at, m.not_arrived_at
    from public.mail_requests m
    join auth.users u on u.id = m.user_id
    left join public.profiles p on p.id = m.user_id
    order by m.created_at desc
    limit 200;
end $$;
revoke all on function public.admin_mail_requests() from public, anon;
grant execute on function public.admin_mail_requests() to authenticated;

-- 6. Admin: move a request to a step.
create or replace function public.admin_set_mail_status(mid uuid, new_status text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return 'admins_only'; end if;
  if new_status not in ('to_send', 'confirmed', 'sent', 'on_the_way', 'delivered', 'not_arrived') then return 'bad_status'; end if;
  update public.mail_requests set status = new_status where id = mid;
  if not found then return 'not_found'; end if;
  return 'ok';
end $$;
revoke all on function public.admin_set_mail_status(uuid, text) from public, anon;
grant execute on function public.admin_set_mail_status(uuid, text) to authenticated;

-- 7. For the hourly email job only: new addresses Gigi hasn't been emailed
--    about, and where to send that email (every admin).
create or replace function public.mail_admin_to_notify()
returns table (id uuid, created_at timestamptz, kind text, sticker text, sender_name text,
               recipient_name text, address_line1 text, address_line2 text, city text,
               region text, postal_code text, country text, note text)
language sql security definer set search_path = public, auth as $$
  select m.id, m.created_at, m.kind, m.sticker, p.display_name,
         m.recipient_name, m.address_line1, m.address_line2, m.city,
         m.region, m.postal_code, m.country, m.note
  from public.mail_requests m
  left join public.profiles p on p.id = m.user_id
  where m.admin_emailed_at is null
  order by m.created_at
$$;
revoke all on function public.mail_admin_to_notify() from public, anon, authenticated;

create or replace function public.admin_emails()
returns table (email text)
language sql security definer set search_path = public, auth as $$
  select u.email::text from public.profiles p join auth.users u on u.id = p.id
  where p.is_admin and u.email is not null
$$;
revoke all on function public.admin_emails() from public, anon, authenticated;
