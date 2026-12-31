# Crystal — Supabase migrations

These SQL files are the database source of truth for Crystal. They create the schema, Row Level Security, relationship-scoped access, server-side validation, reminder operations, account deletion, and email bookkeeping. Read [`../../docs/4-engineering/DATA_MODEL.md`](../../docs/4-engineering/DATA_MODEL.md) for the table and RPC map.

## Applying migrations

Until the Supabase CLI is adopted, run them in the Supabase SQL Editor:

1. Open the Crystal project in the Supabase dashboard.
2. Open **SQL Editor** → **New query**.
3. Paste and run the files in numeric order.
4. Run `supabase/007_inventory.sql` at its historical position in the sequence; it is outside this directory but creates the inventory table used by the app.
5. Verify tables, functions, grants, and RLS policies in the dashboard and with the checks below.

The exact sequence and purpose of every file is documented in [`../../docs/4-engineering/DATA_MODEL.md`](../../docs/4-engineering/DATA_MODEL.md). The sequence has historical numbering quirks, including two files beginning with `007` and two beginning with `008`; do not infer execution order from filenames alone. The feedback table is `038_feedback_submissions.sql` (it was `019_feedback_submissions.sql`, which clashed and was never run). `020_candle_wishes.sql` was never run live either; the party chapel keeps candles in `party_events` instead.

## Re-running

Do not paste an old migration over a production schema casually. Most later migrations are designed to be safe to re-run, but the initial schema files are not fully idempotent. If this is a disposable development project and you need to start over, use a deliberate reset, then re-run from `001`:

```sql
drop table if exists
  public.journal_entries,
  public.daily_checkins,
  public.emotion_details,
  public.emotion_subcategories,
  public.emotion_categories,
  public.profiles
cascade;

drop function if exists public.handle_new_user() cascade;
```

Do not run this reset against production.

## Verification checklist

```sql
select to_regclass('public.profiles');
select to_regclass('public.daily_checkins');
select to_regclass('public.user_inventory');
select to_regclass('public.friendships');
select to_regclass('public.sticker_pages');
select to_regclass('public.feedback_submissions');
select proname from pg_proc where proname in ('friend_book', 'complete_challenge', 'delete_my_account');
```

Then test with a disposable account. Confirm the account can read its own rows, an unrelated account cannot, an accepted friend sees only shared sticker pages, and a guest cannot use social functions. For the Christmas market economy, confirm a new game score uses the shared 120-point rolling cap and that Cocoa Cabin prices match migration `028_party_points_balance.sql`. Migration `029_party_daily_sticker_donation.sql` caps sticker donations at one a day. Migration `030_points_donation_one_dollar.sql` (applied 2026-12-19) makes a Soup Kitchen points donation $1. Keep this file synchronized whenever a new migration is added.

## Edge Function deployment

The feedback notification function is separate from the SQL migration:

```bash
supabase functions deploy send-feedback
supabase secrets set RESEND_API_KEY=your-resend-key
```

The function defaults to notifying `zhsu@uci.edu`. Optional server-only overrides are `FEEDBACK_ADMIN_EMAIL`, `FEEDBACK_FROM`, and `APP_URL`. Never put these in `EXPO_PUBLIC_*` client variables.

- `047_raclette_sticker_five_orders.sql` (2026-12-26): Raclette Rush sticker at 5 orders. Edits the live `party_earn` in place like 036. Run live 2026-12-26.
- `049_party_welcome_25.sql` (2026-12-26): starting points 50 to 25. Run live 2026-12-26.
- `050_party_top3_sticker.sql` (2026-12-26): top 3 party scorers win a physical sticker (hidden award challenge, hourly job). Run live 2026-12-26.
- `051_donate_any_sticker.sql` (2026-12-26): give pack, milestone and party stickers at the Soup Kitchen too. Run live 2026-12-26.
- `052_party_top_scorers.sql` (2026-12-26): the Top 3 board (read-only function). Run live 2026-12-26.
- `053_party_activity.sql` (2026-12-26): today's activity board and the profile opt-out column. Run live 2026-12-26.
- `048_party_welcome_points.sql` (2026-12-26): 50 starting points from Mayor Vienka. Run live 2026-12-26.

- `054_prize_give.sql`: give a won sticker to a friend; the winner gets a surprise (2026-12-26).

- `055_name_changes.sql`: name changes once per 30 days; friends see the old name for 14 days (2026-12-26).

- `056_game_points_per_booth.sql`: per-game daily points (3 full plays, then half, up to 100 a game a day) replacing the shared 120 cap (2026-12-26).

- `057_tree_hangs.sql`: Gift Tree ornaments hung at a spot, one per person per day, daily sets (2026-12-26).

- `058_frites_and_slopes.sql`: two new games, fries (day 2) and ski (day 3), points and booth days (2026-12-26).
- `059_friend_request_note.sql`: an optional note of up to 8 words with a friend request (2026-12-26).
