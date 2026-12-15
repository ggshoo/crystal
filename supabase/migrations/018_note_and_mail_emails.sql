-- 018: emails for unread notes and mailed stickers (2026-12-15)
-- Unread notes ride along with the 3 PM email (never a second email that day).
-- When Gigi marks a mailed sticker as sent, the sender hears it's on its way,
-- and so does the person receiving a gift if the sender gave their email.

-- Notes: remember which ones an email already mentioned.
alter table public.notes add column if not exists emailed_at timestamptz;

-- Mailed stickers: optional email for the person getting a gift, and when we told people.
alter table public.mail_requests
  add column if not exists recipient_email text,
  add column if not exists notified_at timestamptz;
alter table public.mail_requests drop constraint if exists mail_requests_recipient_email_ok;
alter table public.mail_requests add constraint mail_requests_recipient_email_ok
  check (recipient_email is null or recipient_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');

-- Stickers already marked sent before today don't get a late email.
update public.mail_requests set notified_at = coalesce(sent_at, now())
where status = 'sent' and notified_at is null;

-- Notes older than a week aren't worth a nudge.
update public.notes set emailed_at = now()
where read_at is null and emailed_at is null and created_at < now() - interval '7 days';

-- When a sticker is marked sent, stamp sent_at if it's missing.
create or replace function public.mail_sent_stamp() returns trigger
language plpgsql as $$
begin
  if new.status = 'sent' and old.status is distinct from 'sent' and new.sent_at is null then
    new.sent_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists mail_sent_stamp on public.mail_requests;
create trigger mail_sent_stamp before update on public.mail_requests
  for each row execute function public.mail_sent_stamp();

-- For the reminder job only: sender email for a mail request.
create or replace function public.mail_to_notify()
returns table (id uuid, user_id uuid, sender_email text, sender_name text, kind text, sticker text,
               recipient_name text, recipient_email text, note text, email_reminders boolean)
language sql security definer set search_path = public, auth as $$
  select m.id, m.user_id, u.email, p.display_name, m.kind, m.sticker,
         m.recipient_name, m.recipient_email, m.note, coalesce(p.email_reminders, true)
  from public.mail_requests m
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  where m.status = 'sent' and m.notified_at is null
$$;
revoke all on function public.mail_to_notify() from public, anon, authenticated;
