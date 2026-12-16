# Security and privacy guide

Crystal handles emotional reflections and may handle physical mailing addresses. Treat the data as sensitive even when it is not regulated health data.

## Threat model

Protect against:

- An unauthenticated or guest user reading another user’s data.
- A normal authenticated user bypassing the UI to read another person’s private data.
- A friend seeing pages the owner marked private or did not share with them.
- A client forging challenge completion, check-in timestamps, friendship participants, mail status, or note content.
- Public source code accidentally containing production secrets.
- Analytics receiving journal content or direct identifiers unnecessarily.
- The public feedback endpoint being abused to flood the admin inbox.
- Anonymous candle messages being used to reveal identity or flood the shared wish wall.

## Rules for contributors

1. Never commit `.env`, service-role keys, database passwords, PostHog personal API keys, email provider credentials, or Supabase Vault values.
2. Treat every `EXPO_PUBLIC_*` variable as public. It is bundled into the app.
3. Add RLS to every new user-owned table in the same migration that creates it.
4. Prefer constrained SQL RPCs for operations where the client should not choose authoritative values.
5. Use server timestamps for streak/challenge eligibility, not timestamps supplied by the device.
6. Do not log journal text, mailing addresses, auth tokens, or raw profile rows.
7. Do not send journal text, detailed emotion content, friend books, or addresses to analytics.
8. Keep account deletion complete and test it with a disposable account.

## Current protections

- Supabase Auth owns sessions; anonymous sessions can be upgraded to email accounts.
- Core user data is protected by RLS.
- Guests cannot use social/account-only functions after migration `015_guest_limits.sql`.
- Friend books are filtered by `friend_book()` after migration `014_safety_fixes.sql`.
- Challenge completion and check-in timestamps are server-controlled.
- Friend updates, note updates, and mail-request inserts are column-constrained.
- Account deletion is exposed through `delete_my_account()` and includes the analytics deletion queue.
- Analytics is behind a provider abstraction and no-ops without a configured key.
- Feedback submissions are session-authenticated, limited to five per user per hour, stored separately from journal data, and emailed through a server-only Edge Function.

## Release security review

Before a public launch or App Store submission:

- Confirm the GitHub repository visibility and branch protection are intentional.
- Search tracked files for likely secrets:

  ```bash
  git grep -n -I -E 'service_role|sk_live|phx_[A-Za-z0-9]|password=|BEGIN .* PRIVATE KEY'
  ```

- Confirm the production Supabase project has RLS enabled on all user-owned tables.
- Confirm the app build contains only the anon key and public configuration.
- Confirm the Supabase Auth redirect URLs exactly match the deployed web/native URLs.
- Confirm invite/friend/book reads as an unrelated account fail or return no data.
- Confirm guests cannot search people, send requests, send notes, or request mail.
- Confirm private sticker pages are excluded from `friend_book()` responses.
- Confirm deleting an account removes check-ins, journals, inventory, social data, sticker pages, mail requests, and auth access.
- Confirm address fields are not included in analytics or client logs.
- Confirm feedback messages are not sent to PostHog and the Edge Function rate limit is active.
- Confirm the candle wall shows only messages, the client cannot select `user_id`, and the five-per-hour RPC limit rejects rapid submissions.
- Review third-party SDKs and App Store privacy declarations against actual collection.

## Incident response

If a secret is exposed: revoke/rotate it immediately at the provider, remove it from future commits, inspect access logs, and record the incident. Removing the string from the latest commit is not sufficient because Git history may retain it.

If user data may have crossed an RLS boundary: stop the affected feature, preserve logs and migration versions, identify the smallest affected window and accounts, then repair the policy/RPC with a new migration. Do not “fix” production by silently editing an old migration.

## Privacy promises to keep aligned

The privacy page, App Store privacy labels, product copy, analytics event properties, and actual schema must agree. When a feature adds data collection—especially reminders, friends, physical mail, or analytics—update all five surfaces together.
