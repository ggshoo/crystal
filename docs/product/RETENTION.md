# Crystal retention: why people stay or stop

Started 2026-12-20. Goal: find out why people stop using Crystal, where the ones who stay find value, and fix the biggest reason first. Tracked in GitHub milestone [3. Understand retention](https://github.com/ggshoo/crystal/milestone/3).

## The questions
1. Is use really dropping, or is it a few loud days?
2. When do people stop: after day 1, week 1, or after a long streak?
3. What did people who stayed do in their first week that people who left didn't? (friends, notes, journal, reminders, challenges)
4. Did something push them out: a lost streak, too many emails, a guest account they couldn't keep?
5. In their own words: what keeps them coming back, and why did they stop?

Questions 1 to 4 come from data. Question 5 needs us to ask.

## Step 1. Measure (this week, about 30 minutes)
Supabase is the source of truth: every check-in since day one is in `daily_checkins`. PostHog only has events since Dec 9 (web) and from the phone only once [#8](https://github.com/ggshoo/crystal/issues/8) is confirmed.

Open `supabase/analytics/retention.sql` and run each block on its own in the SQL Editor. All of them only read, and only return counts.

| Query | Answers | What to look for |
|---|---|---|
| 1 | People checking in per week | Is the drop real, and when did it start? Does it line up with a change we shipped? |
| 2 | Day 1, week 2, day 30 return by signup week | Day 1 under 40% means the first visit isn't landing. Fine day 1 but low week 2 means the habit isn't forming. |
| 3 | How many days people had before stopping | A big "1 day" group means first-visit problem. A bump at 8-14 means the novelty wears off after stickers. |
| 4 | Stayed vs left, first week | The biggest gap is the best lead. Example: if 60% of stayers had a friend in week 1 and 10% of leavers did, friends are the hook. |
| 5 | Gap before the last check-in | Lots of "missed 2+ days" means a lost streak may make people give up. |
| 6 | Reminders on/off, ignored count | Whether emails bring people back or wear them out. |
| 7 | Run after Dec 26 | Did the party bring quiet people back? |

Write what you find in "Findings" below, with three guesses about why people leave.

## Step 2. Watch (PostHog dashboard)
Build a "Retention" dashboard in PostHog project 447165 ([#15](https://github.com/ggshoo/crystal/issues/15)):
- **Retention:** `checkin_saved` to `checkin_saved`, daily and weekly.
- **Lifecycle:** new, returning, came back, gone quiet, per week. This is the clearest picture of "people stopped".
- **Check-in funnel:** `checkin_started` to `checkin_step` mind, body, heart, feeling, saved. Shows if people quit halfway through.
- **What stayers use:** `sticker_placed`, `note_sent`, `friend_added`, `streak_saved`, `opened_from_reminder`, broken down by retained or not.

Look at it once a week (Monday). Most events already exist; see `ANALYTICS.md`.

## Step 3. Ask
Data says what people do. Only asking says why. Three small asks, each one question with tap answers so it takes 5 seconds. All need your yes before building.

| Ask | Who sees it | Question | Issue |
|---|---|---|---|
| After the 7th check-in | People who are staying | "What keeps you coming back?" the check-in itself, my streak, stickers, friends, the party, something else | [#16](https://github.com/ggshoo/crystal/issues/16) |
| One email after 10 quiet days | People who left (3+ check-ins before) | "Did Crystal stop being useful?" too busy, forgot, not helpful, too many emails, something else | [#17](https://github.com/ggshoo/crystal/issues/17) |
| Delete account | People leaving for good | "Why are you leaving?" | [#18](https://github.com/ggshoo/crystal/issues/18) |

The feedback button stays as the open door for anything else. The party finale's Mayor questions are a fourth source after Dec 29.

You can also just message 5 people who stopped and ask. With a small app, five honest answers can beat any chart.

**Privacy for all of this:** answers go to Supabase (`feedback_submissions`), never into PostHog. Only which button was tapped may go to PostHog. Guests never get emails.

## Step 4. Act
Pick the one biggest reason from steps 1 to 3 and try one fix. Ways it could go:
- **Leave after day 1:** make the first visit shorter or show the reward sooner.
- **Leave after a lost streak:** make streak savers easier to earn or show "start again" kindly.
- **Stayers have friends:** push "invite a friend" in week 1.
- **Reminders ignored:** fewer emails, or a better time of day.

Where possible, test a fix with `experimentVariant()` ([#19](https://github.com/ggshoo/crystal/issues/19)) so we know it helped.

## Weekly routine (15 minutes, Mondays)
1. Run query 1 and 2.
2. Glance at the PostHog Retention dashboard.
3. Read new feedback (query 8 for counts; read messages in the table).
4. Add one line to Findings.

## Findings

### 2026-12-19 (first run, all-time data)
Small numbers, so read these as leads, not proof. Gigi's own account is in them.
- **18 people have ever checked in. 13 of them are guests** (no account).
- **People checking in per week:** 8 (week of Nov 30), 6 (Dec 7), 4 (Dec 14). That is the drop.
- **Most people leave after one check-in.** 13 people have been quiet for 7+ days: 11 checked in once, 1 checked in 2-3 times, 1 checked in 4-7 times.
- **Everyone who left was a guest. Everyone who stayed has an account and a friend.** Of the 14 people who started 14+ days ago: the 11 who left were all guests, with no friends, notes, journal lines or challenges in week 1. The 3 who stayed all have an account and at least one friend, and 2 of 3 joined a challenge.
- **Reminders can't explain it yet.** Guests never get emails, and `reminder_ignored` is 0 for everyone, so we can't tell if emails help.
- **Party:** 2 RSVPs so far. **Feedback:** 0 (the table went live tonight).

**Best guess:** the leak is the first visit. A guest checks in once, has no account, gets no email and has no friends, so nothing brings them back. People who sign up and add a friend stay.

**What to try first:**
1. After the first check-in, ask guests to save their account with an email, so they get the next-day reminder.
2. Make "add a friend" part of week 1 (an invite link to share right after signing up).
3. Check why `reminder_ignored` is always 0 before using it to judge emails.
