# Crystal: notes for Claude Code

Crystal is Gigi's daily emotional check-in app: Mind/Body/Heart, a feelings wheel, optional journal, then streaks, a sticker book, friends and notes. Expo Router + NativeWind + react-native-svg, Supabase for data and auth. Website: crystal.gigihsu.com. Phone: Expo Go.

Last updated 2026-12-20. Keep this file current when the way we work changes.

## Read first
- Docs are in five folders under `docs/` (index: `docs/README.md`). `1-strategy/`: PRODUCT_BRIEF (vision, north star, inputs, guardrails), PRD, DECISIONS. `2-roadmap/ROADMAP.md`: what comes next, each item linked to a GitHub issue; update it when you finish one. `3-features/`: one doc per feature (STICKER_BOOK, STREAKS, PATTERNS, EMAILS, NOTIFICATIONS, SURVEY, STICKER_PARTIES, ACCOUNT_DELETION), party BRDs, roadmaps and post-mortems in `3-features/parties/`, art references in `3-features/design/`. `4-engineering/`: architecture, data model, security, APP_STORE, ANDROID, release. `5-learning/`: ANALYTICS, RETENTION, research. When you change a feature, update its doc in the same commit. Git is the home for these docs; edit them here.
- `ai_context/` is the older agent guide. `current_state.md` there was last fully updated Nov 30, so use it for background and trust the code and `docs/` when they disagree.

## How Gigi works (follow these)
- **Ideas are not tasks.** "Maybe", "what if", "help me think about" means discuss or mock up, never build or push. Build only when she says to. If unsure, ask in one line.
- **Ask before publishing.** Pushing to `main` puts it on the live website. Ask every time, as the last line of your reply, on its own, naming the action and target (for example: "Publish the gift form change to crystal.gigihsu.com?"). A yes covers that one publish only.
- **Secrets:** never ask her to paste API keys or passwords in chat, and never put them in code or git. Tell her where to add them (Supabase secrets or Vault, Vercel env vars) and she does it.
- **Writing style for anything she reads or users see:** plain and specific, short words, no em dashes, no filler, few "not X but Y" lines or lists of three.
- When done, say what changed in a few lines. Don't recap every step.

## Branches
- **`sdk58`**: Expo SDK 58, the phone version she tests in Expo Go. Do all work here first. Pushing to `sdk58` is fine without asking.
- **`main`**: SDK 54, the website. Vercel deploys every push to `main` to crystal.gigihsu.com in about 2 minutes.
- The two branches have different `package.json` / `node_modules`. After switching branches, run `npm ci`.
- **Android settings go in `app.config.js`, not `app.json`.** A change to `app.json` stops updates from reaching the iPhone build. See `docs/4-engineering/ANDROID.md`.
- **To publish** (only after she says yes): `git fetch origin`, make a branch from `origin/main`, cherry-pick the new commits from `sdk58`, `npm ci`, run the checks below, then push it to `main`. Other Claude sessions also push to both branches, so always fetch first and never force-push.

## Checks before you say it's done
1. `npx tsc --noEmit` (errors in the old EmotionWheel file are known; ignore those only)
2. `npx expo export --platform ios --output-dir /tmp/ios-out` on `sdk58`
3. `npx expo export --platform web --output-dir /tmp/web-out` on the branch you publish
4. For the email function: `deno check supabase/functions/send-reminders/index.ts`
5. Look at the screen you changed when you can (Expo Go on her phone, or the web build).

## Supabase
- Project ref `mtnallsztrulbrmbvbpf` (named "krystal" in the dashboard). Separate from KYNW's project.
- Migrations live in `supabase/migrations/` and are run by hand in the SQL Editor. The latest is `071`, so the next one is `072`. `071_party_close_time` (Christmas stays open until Dec 29, 2 PM Pacific; finale held) was run 2026-12-28. `070_gift_any_sticker` (give any sticker but notes, milestones and decor; server checks ownership) was run 2026-12-28. `069_survey` (the Dec 31 survey: answers, launch-day nudges, admin results) was run 2026-12-28 (checked: the tables exist). send-reminders with the survey nudge was deployed 2026-12-28 and skips the survey until the tables exist. `068_activity_slopes_yesterday` (Slopes runs on the activity board; yesterday's latest when today is empty) was run 2026-12-28. `067_recap_slopes` (Slopes scene in the recap movie: runs, finishes, Top skier) and `066_ski_no_limit` (Snow Day Slopes pays full points every run, no daily limit) were run 2026-12-28. `065_lift_pass` (Ski Lift Pass: free rides at Snow Day Slopes) was run 2026-12-27. `064_gluhwein_level3` (Glühwein Level 3, opens market day 3) was run 2026-12-27. `063_soup_amounts` ($ raised in the Varick history and activity) was run 2026-12-27. `062_booth_log` (Who's been here list in every booth, a fuller activity board, and the same naming rules for the 060/061 boards) was run 2026-12-27. `061_party_who_gave` (Soup Kitchen donors, Collectors' Cabin buyers, Secret Santa thank-you note) was run 2026-12-27. `060_gluhwein_board` (who passed each Glühwein test, read only) was run 2026-12-27. `058_frites_and_slopes` (Belgian Frites opens day 2, Snow Day Slopes day 3: game checks, points, booth_days) and `059_friend_request_note` (an 8-word note with a friend request) were run 2026-12-26. `057_tree_hangs` (hang ornaments where you tap on the big Gift Tree, a new set each day) was run 2026-12-26. `056_game_points_per_booth` (full points for 3 plays a day per game, then half, up to 100 a day per game; replaces the shared 120 cap) was run 2026-12-26. `055_name_changes` (30-day name change limit, friends see old name for 14 days) was run 2026-12-26. `054_prize_give` (give your prize to a friend, get a surprise) was run 2026-12-26. `052_party_top_scorers` and `053_party_activity` were run 2026-12-26. `050_party_top3_sticker` and `051_donate_any_sticker` were run 2026-12-26 (send-reminders still needs a deploy for the top 3 message). `049_party_welcome_25` (starting points 50 to 25), `048_party_welcome_points` and `047_raclette_sticker_five_orders` were run 2026-12-26. `046_sticker_win_notice` (tells people they earned a physical sticker) was run 2026-12-21, and send-reminders was deployed after it. `045_push_tokens` (phone notifications) was run 2026-12-21, and send-reminders with phone notifications is deployed. `044_blocks` (Block and Report, for App Review) was run 2026-12-21. Applied live through `044` (2026-12-21). `038_feedback_submissions` was the clashing 019; it and `039_mail_tracker` were run on 2026-12-20, and `send-feedback` is deployed. `040_raclette_points` was run 2026-12-20. `041_party_recap` (recap movie totals and awards) was run 2026-12-20. `042_soup_refill` (out-of-points two-sticker refill) was run 2026-12-20. `043_party_two_friends` (2-friend entry, Secret Santa on Dec 23, invite reminders) was run 2026-12-21. `020_candle_wishes.sql` was never run and isn't needed: candle wishes are `party_events` rows. Old numbering clashes are listed in `supabase/migrations/README.md`. Write them so they can be run twice safely (`if not exists`, `create or replace`).
- Ask before any change that deletes or rewrites data. For analytics, read-only aggregate queries only.
- Edge Function `send-reminders` (emails; last deployed 2026-12-28 from the dashboard Code tab, adding the Dec 31 survey nudge): deploy with `supabase functions deploy send-reminders --no-verify-jwt --project-ref mtnallsztrulbrmbvbpf`. Keep `--no-verify-jwt`; the unsubscribe link needs it.
- Edge Function `send-feedback` emails Gigi when someone uses the feedback button (needs the `feedback_submissions` table from 038).
- Read-only retention queries: `supabase/analytics/retention.sql` (see `docs/5-learning/RETENTION.md`).
- Hourly jobs (pg_cron): `crystal-reminders` (emails) and `crystal-posthog-deletions`.

## Privacy rules
- Analytics (`lib/analytics.ts`, PostHog) records what people do, never what they feel or write: no journal text, feeling names, Mind/Body/Heart scores or note text.
- Friends see display names and what pages people share, never emails, time zones or check-in content.
- Guests (anonymous accounts) never get emails.

## Other services
- **Resend** sends email from `hello@crystal.gigihsu.com`.
- **DNS** for gigihsu.com is at Porkbun. Use the domain's own DNS editor there, not the bulk DNS page.
- **GitHub:** `ggshoo/crystal` (the old name `ggshoo/krystal` redirects).
