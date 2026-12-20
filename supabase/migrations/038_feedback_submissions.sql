-- 038: in-app feedback and questions (2026-12-16)
-- Was 019_feedback_submissions, which clashed with 019_sticker_gifts and was
-- never run live. Renumbered and run live on 2026-12-19; send-feedback deployed the same day.
-- The client may submit a message for the signed-in or anonymous Supabase
-- session. Only the server-side feedback function can read the full inbox;
-- users do not get a broad read policy for other people's messages.

create table if not exists public.feedback_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('feedback', 'question')),
  message text not null check (char_length(btrim(message)) between 1 and 4000),
  created_at timestamptz not null default now()
);

alter table public.feedback_submissions enable row level security;

drop policy if exists "feedback_insert_own" on public.feedback_submissions;
create policy "feedback_insert_own" on public.feedback_submissions
  for insert to authenticated
  with check (auth.uid() = user_id);

revoke all on public.feedback_submissions from anon, authenticated;
grant insert (user_id, kind, message) on public.feedback_submissions to authenticated;

create index if not exists feedback_submissions_created_at_idx
  on public.feedback_submissions (created_at desc);

create index if not exists feedback_submissions_user_created_at_idx
  on public.feedback_submissions (user_id, created_at desc);
