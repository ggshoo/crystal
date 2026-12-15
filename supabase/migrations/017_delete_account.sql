-- 017: Delete my account (2026-12-15), and friends can't read each other's
-- profile rows.

-- Removes the signed-in person and everything of theirs. Every table is tied
-- to the account with "on delete cascade", so one delete clears it all:
-- check-ins, journal, stickers, stats, friends, notes, mail requests, profile.
-- The person's ID is also queued so analytics (PostHog) can drop it too.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.posthog_deletions (
  id          bigserial primary key,
  distinct_id text not null,
  queued_at   timestamptz not null default now(),
  request_id  bigint,
  sent_at     timestamptz
);
alter table private.posthog_deletions enable row level security;
revoke all on private.posthog_deletions from public, anon, authenticated;

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'not signed in'; end if;
  insert into private.posthog_deletions (distinct_id) values (u::text);
  delete from auth.users where id = u;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Sends the queued IDs to PostHog so it deletes those people and their events.
-- Needs two secrets in Vault: posthog_personal_api_key (a PostHog personal API
-- key with the person:write scope) and posthog_project_id. Until both are
-- there it does nothing and the queue just waits. A request is kept in the
-- queue until PostHog answers with success; failures are tried again.
create or replace function private.send_posthog_deletions()
returns void language plpgsql security definer set search_path = '' as $$
declare
  key text; proj text; ids text[]; rid bigint;
begin
  select decrypted_secret into key  from vault.decrypted_secrets where name = 'posthog_personal_api_key';
  select decrypted_secret into proj from vault.decrypted_secrets where name = 'posthog_project_id';
  if coalesce(key, '') = '' or coalesce(proj, '') = '' then return; end if;

  -- Requests PostHog accepted are done: drop them from the queue.
  delete from private.posthog_deletions d using net._http_response r
   where d.request_id = r.id and r.status_code between 200 and 299;
  -- Requests that failed, or whose answer is gone, go back to waiting.
  update private.posthog_deletions d set request_id = null
    from net._http_response r
   where d.request_id = r.id and not (coalesce(r.status_code, 0) between 200 and 299);
  update private.posthog_deletions set request_id = null
   where request_id is not null and sent_at < now() - interval '3 hours';

  select array_agg(distinct_id) into ids from (
    select distinct_id from private.posthog_deletions
     where request_id is null order by id limit 500) w;
  if ids is null then return; end if;

  select net.http_post(
    url     := 'https://us.posthog.com/api/projects/' || proj || '/persons/bulk_delete/?delete_events=true',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || key),
    body    := jsonb_build_object('distinct_ids', to_jsonb(ids), 'delete_events', true)
  ) into rid;

  update private.posthog_deletions set request_id = rid, sent_at = now()
   where distinct_id = any(ids) and request_id is null;
end;
$$;
revoke all on function private.send_posthog_deletions() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('crystal-posthog-deletions', '23 * * * *', 'select private.send_posthog_deletions()');
  end if;
end $$;

-- Friends only ever need each other's name, and the app gets it through
-- my_friends(), invite_name() and the people list. Reading the whole profile
-- row also showed a friend's time zone and their unsubscribe link token, so
-- the friend read is removed. Everyone still reads their own row.
drop policy if exists "profiles_select_friends" on public.profiles;
