# Data model and Supabase operations

**Last reviewed:** 2026-12-17

The database is intentionally split between private reflection data, relationship-scoped social data, and server-owned operational data. The numbered SQL files in `supabase/migrations/` are the executable source of truth.

## Migration order

| Migration                          | Purpose                                                                                   |
| ---------------------------------- | ----------------------------------------------------------------------------------------- |
| `001_init.sql`                     | Core profiles, check-ins, journals, emotion hierarchy, auth trigger                       |
| `002_rls.sql`                      | Baseline RLS for core tables                                                              |
| `003_seed_smoke.sql`               | Small smoke-test emotion seed                                                             |
| `004_simplify_checkin_emotion.sql` | Simplifies check-in emotion references                                                    |
| `005_seed_plutchik_minimal.sql`    | Minimal emotion taxonomy seed                                                             |
| `006_replace_taxonomy.sql`         | Taxonomy replacement/cleanup                                                              |
| `007_add_plutchik_emotion.sql`     | Plutchik emotion fields and related changes                                               |
| `007_inventory.sql`                | Earned/equipped inventory table; lives at `supabase/` for historical reasons              |
| `008_journal_fields.sql`           | Journal schema additions                                                                  |
| `008_quick_capture.sql`            | Historical/renumbered quick-capture file; do not apply instead of `010_quick_capture.sql` |
| `009_dedupe_daily_checkins.sql`    | Removes duplicate daily check-ins before the invariant is relied on                       |
| `010_quick_capture.sql`            | Adds capture mode and quick-capture fields                                                |
| `011_social_challenges_mail.sql`   | Friends, stats, sticker pages, notes, challenges, mailed stickers                         |
| `012_people_list.sql`              | Discoverability/listing behavior                                                          |
| `013_friend_codes.sql`             | Stable short friend codes                                                                 |
| `014_safety_fixes.sql`             | Secure friend book projection, server challenge completion, constrained updates           |
| `015_guest_limits.sql`             | Prevents guests from using social/account-only operations                                 |
| `016_email_reminders.sql`          | Reminder preferences, candidate selection, unsubscribe, Vault secret access               |
| `017_delete_account.sql`           | Account deletion and analytics-deletion queue                                             |
| `018_note_and_mail_emails.sql`     | Email notification bookkeeping for notes and mailed stickers                              |
| `019_feedback_submissions.sql`     | Insert-only feedback/questions inbox for the admin notification function                  |
| `020_candle_wishes.sql`            | Anonymous Christmas wish cathedral messages with server-owned candle RPCs                 |
| `021_grapes_and_parties.sql`       | Christmas Sticker Party, server-owned scores, points ledger, card, trades, and standings |
| `022_party_emails_and_cabin.sql`   | Party email bookkeeping and Cocoa Cabin trade function                                   |
| `023_party_booth_days.sql`         | Surprise-booth opening days                                                               |
| `024_party_station_flows.sql`      | Donations, trivia entry fees, ornaments, and station-specific server flows               |
| `025_streak_alive_until.sql`       | Server-backed streak grace window                                                         |
| `026_daily_custom_stickers.sql`    | One Christmas Sticker Craft per guest per market day                                      |
| `027_party_donations_repair.sql`   | Safe Soup Kitchen donations: day-keyed sticker ledger, locks, private rows, soup state     |
| `028_party_points_balance.sql`     | Shared 120-point rolling cap, balanced game rewards, and Cocoa Cabin prices                |
| `029_party_daily_sticker_donation.sql` | One sticker donation per guest per market day (applied 2026-12-19) |
| `030_points_donation_one_dollar.sql` | Soup Kitchen points donation is $1 (was $5); old $5 rows stay valid | 
| `031_raclette_sticker_ten_orders.sql` | Raclette sticker needs 10 net orders in one run (applied 2026-12-19) |
| `032_pay_to_play.sql` | Games cost 10 points (party_plays, party_start_game); a sticker donation gives 50 points (applied 2026-12-19) |
| `033_fondue_sticks.sql` | Build-your-own fondue sticks, one per guest per market day (applied 2026-12-19) |

The sequence has historical numbering quirks. Always follow the repository’s documented order and inspect the SQL comments before applying a file to an existing project.

## Core tables

| Table                       | Ownership                                                        | Purpose                                                                                    |
| --------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `profiles`                  | User’s own row; narrow friend name access through functions      | Name, discoverability, friend code, timezone, reminder preference, email-reminder settings |
| `daily_checkins`            | User only                                                        | One daily reflection/quick-capture record, scores, emotion, capture mode, server timestamp |
| `journal_entries`           | User only                                                        | Optional written reflection linked to a check-in                                           |
| `emotion_categories`        | Public/authenticated reference data                              | Primary emotion catalog                                                                    |
| `emotion_subcategories`     | Public/authenticated reference data                              | Secondary emotion catalog                                                                  |
| `emotion_details`           | Public/authenticated reference data                              | Specific emotions and educational content                                                  |
| `user_inventory`            | User only                                                        | Earned/equipped persistent reward items                                                    |
| `friendships`               | Participants                                                     | Pending/accepted relationship records                                                      |
| `user_stats`                | User writes own stats; friends read                              | Public-to-friends leaderboard values                                                       |
| `sticker_pages`             | User writes own book; friend projection only                     | Serialized placements/settings for sticker books                                           |
| `notes`                     | Sender/recipient                                                 | Friend-to-friend short notes and read state                                                |
| `challenges`                | Readable challenge catalog                                       | Challenge definitions and reward metadata                                                  |
| `challenge_entries`         | User’s own entry                                                 | Participation/completion record; completion is server-decided                              |
| `mail_requests`             | User’s own requests, constrained recipient flows                 | Physical/shareable sticker mailing details and status                                      |
| `feedback_submissions`      | Insert-only for the submitting session; admin/service role reads | Questions and product feedback sent from the in-app corner form                            |
| `candle_wishes`             | Server-owned writes; public RPC returns message only             | Anonymous prayers or wishes displayed on the Christmas candle wall                         |
| `private.posthog_deletions` | Server-only                                                      | Queue for analytics identity deletion after account deletion                               |

## Sensitive fields

Journal text, check-in details, feedback messages, email addresses, physical mailing addresses, reminder unsubscribe tokens, timezones, and raw private sticker-book settings are sensitive. They should not be returned by a broad friend/profile query or sent to PostHog.

## RPC boundaries

Security-sensitive operations are intentionally server-side:

- `my_friends`, `search_people`, `list_people`, and `send_friend_request` enforce social visibility/relationship rules.
- `friend_book(owner)` filters a friend’s private/unshared pages for the current viewer.
- `complete_challenge` decides whether real server-stamped check-ins satisfy a challenge.
- `delete_my_account` deletes the account-owned data and queues analytics deletion.
- Reminder functions read candidates and unsubscribe users without exposing secrets to the client.
- `send-feedback` authenticates the current session, inserts feedback with the service role, rate-limits submissions, and notifies the admin through Resend.
- `light_candle(wish)` owns the user ID server-side, validates the message, rate-limits candles to five per hour per session, and returns only the new candle's ID, message, and timestamp.
- `list_candle_wishes(limit_count)` returns only candle IDs, messages, and timestamps. The underlying `user_id` is never granted to the client, so the wall is anonymous by construction.

When adding an RPC, set an explicit `search_path`, revoke broad execution if appropriate, grant only the needed role, and validate the relationship inside the function rather than trusting the client.

## RLS expectations

Every user-owned table must have RLS enabled. The usual baseline is `auth.uid() = user_id`, but social tables need relationship-aware policies and friend books need server filtering. A passing UI test is not enough; verify with a second account or SQL impersonation/test role where possible.

## Applying and verifying migrations

See [`../supabase/migrations/README.md`](../../supabase/migrations/README.md). After applying a migration:

1. Check that the expected table/function/column exists.
2. Check policies and grants where the migration changes access.
3. Test the client path with a real account.
4. Test the denied path with a different account or guest.
5. Record the migration in the release notes or handoff.

Never edit an already-applied migration to change production behavior. Add a new numbered migration.
