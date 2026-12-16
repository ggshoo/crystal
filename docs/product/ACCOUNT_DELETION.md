# Crystal: delete my account

Written 2026-12-15. Code: `supabase/migrations/017_delete_account.sql`, `store/useAuthStore.ts` (`deleteAccount`), `app/sign-in.tsx` (account screen). Supabase project ref `mtnallsztrulbrmbvbpf` (named "krystal" in the dashboard).

## What it does

- A **Delete my account** link on the account screen (the Sign in page once signed in; guests see it under the email box). A confirm box says "Everything you saved is removed for good."
- It calls `delete_my_account()`, which deletes the person's row in `auth.users`. Every table is tied to the account with `on delete cascade`, so this clears check-ins, journal, stickers, inventory, stats, challenge entries, mail requests, notes (sent and received), friendships and the profile (reminder settings live on the profile).
- Then the device signs out, wipes local storage and resets the analytics identity.
- Guests can delete their own account too.

## What stays outside the database

- **PostHog.** The person's ID is added to `private.posthog_deletions`. An hourly job (`crystal-posthog-deletions`, at :23 past the hour) sends the queue to PostHog's bulk delete (US cloud, `us.posthog.com`) with `delete_events=true`. PostHog deletes events in a weekly batch. Needs setup below; until then the queue just waits.
- **Resend** keeps a record of reminder emails it sent (address and subject) for its own retention period. It can't be cleared from the app.
- **Supabase and Vercel** keep basic server logs (IP address, requests) for a short time.

## PostHog setup (Gigi does this)

1. PostHog: account menu, Personal API keys, Create. Name it "Crystal deletions", scope **Person: Write** only.
2. PostHog: Settings, Project, copy the **Project ID** (a number).
3. Supabase: Integrations, Vault, add two secrets: `posthog_personal_api_key` (the key) and `posthog_project_id` (the number). Use the Vault page, not SQL, so the key stays out of query history. Keep the key out of chats, code and git.
4. Test: delete a throwaway guest account, wait for the next :23 past the hour, then `select count(*) from private.posthog_deletions;` should be 0 (PostHog said yes). Rows with a `request_id` that don't clear mean PostHog refused; the job retries.
5. Then update `app/privacy.tsx` (Deleting your account): replace "They aren't erased with your account yet." with "I ask PostHog to delete them too, which can take about a week." Change the date on the page. Do this only after step 4 shows it works, so the page stays true.

To pause: `select cron.unschedule('crystal-posthog-deletions');`

## Status (2026-12-15)

- **Live.** Migration 017 ran in Supabase and the code is on `main` and `sdk58`.
- Live check: a test user created and deleted inside one rolled-back transaction left 0 users, 0 profiles and 1 queue row. Signed-out (anon) callers cannot run `delete_my_account()`.
- The hourly job is scheduled (the extension is named `pg_cron`; the first version of 017 looked for `cron` and skipped the schedule, so it was scheduled by hand and the file was fixed before pushing).
- PostHog Vault secrets are **not added yet**, so nothing is sent to PostHog yet.
- Privacy page live at crystal.gigihsu.com/privacy (`app/privacy.tsx`), linked from the Sign in screen. It says PostHog data is not erased with the account yet; see step 5 above.
- 017 also removes the policy that let friends read each other's whole profile row (it exposed time zone and the reminder unsubscribe token). Friend names still come through `my_friends()`, `invite_name()` and the people list.
