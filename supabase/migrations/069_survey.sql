-- 069 (2026-12-28, Gigi): the Crystal survey, launching Dec 31.
-- One answer per person per survey. Answers stay in Supabase, never in PostHog.
-- survey_nudges remembers the one phone notification and one email on launch day.
-- Safe to run twice.

create table if not exists public.survey_responses (
  survey_id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  answers jsonb not null,
  created_at timestamptz not null default now(),
  primary key (survey_id, user_id)
);
alter table public.survey_responses enable row level security;

drop policy if exists "survey: add my answer" on public.survey_responses;
create policy "survey: add my answer" on public.survey_responses
  for insert to authenticated
  with check (user_id = auth.uid() and pg_column_size(answers) < 4000);

drop policy if exists "survey: read my answer" on public.survey_responses;
create policy "survey: read my answer" on public.survey_responses
  for select to authenticated
  using (user_id = auth.uid());

-- Only the email job (service role) reads or writes this one.
create table if not exists public.survey_nudges (
  survey_id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  channel text not null check (channel in ('push', 'email')),
  sent_at timestamptz not null default now(),
  primary key (survey_id, user_id, channel)
);
alter table public.survey_nudges enable row level security;

-- Results for admins: counts per answer, and the written answers with no names.
create or replace function public.survey_results(p_survey text)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  out jsonb;
begin
  if not coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false) then
    raise exception 'admins_only';
  end if;
  select jsonb_build_object(
    'answered', (select count(*) from public.survey_responses r where r.survey_id = p_survey),
    'counts', coalesce((
      select jsonb_object_agg(q, counts) from (
        select q, jsonb_object_agg(v, n) as counts from (
          select kv.key as q, x.v, count(*) as n
          from public.survey_responses r,
               jsonb_each(r.answers) kv,
               lateral (
                 select jsonb_array_elements_text(kv.value) as v where jsonb_typeof(kv.value) = 'array'
                 union all
                 select kv.value #>> '{}' where jsonb_typeof(kv.value) = 'string' and kv.key <> 'comeback'
               ) x
          where r.survey_id = p_survey
          group by kv.key, x.v
        ) c group by q
      ) g), '{}'::jsonb),
    'comeback', coalesce((
      select jsonb_agg(r.answers ->> 'comeback' order by random())
      from public.survey_responses r
      where r.survey_id = p_survey and coalesce(trim(r.answers ->> 'comeback'), '') <> ''), '[]'::jsonb)
  ) into out;
  return out;
end;
$$;
revoke all on function public.survey_results(text) from public, anon;
grant execute on function public.survey_results(text) to authenticated;

notify pgrst, 'reload schema';
