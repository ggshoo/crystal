# Crystal streaks: seeds and R&R days

Updated 2026-12-18. Code: `lib/streakCare.ts` (app) and `streakOf()` in `supabase/functions/send-reminders/index.ts` (emails). Keep the two in step.

Seeds and R&R days are worked out from check-in times on every device. They are collected to cover missed check-ins; a covered day keeps the streak alive but does not increase its count.

## Saved seeds
- Earn one for every **7 check-ins in a row**. Hold up to 2.
- After any available R&R day is used, a missed day uses one saved seed, if available.
- Icon: a small brown seed (`components/SeedIcon.tsx`), not the 🌱 sprout emoji.

## R&R days (rain and rest) 🌦️
- Earn one for every **7 days you check in**, in a row or not. Two check-ins on the same day count as one day (changed 2026-12-15; it used to be one free per week). Hold up to 2.
- If you miss a day and check in **before noon the next morning**, the missed day counts and uses one.
- Until noon, the home page shows an "R&R day" card when one can still save yesterday.

## Order when a day is missed
1. R&R day, if one is saved and the next check-in came before noon.
2. Otherwise a saved seed, if there is one.
3. Otherwise the streak resets.

A covered day keeps the streak alive but doesn't add to the count.

## Where it shows
- Seeds beside the streak on home; tap the streak for the popup: this week (covered days marked), seeds and days to the next, R&R days and check-ins to the next.
- Evening card ("Keep your N-day streak") after 5 PM if you haven't checked in.
- Reminder emails mention a saved seed when you have one.

## Christmas package 🎁 (2026)
- Every user (guests too) sees "A Christmas package" on home from **Dec 22** through **Dec 26** (`lib/gifts.ts`, gift id `xmas-2026`).
- Tapping it opens the box, then reveals a seed: "A seed for you 🎄". "Later" leaves it for another time; after Dec 26 it's gone.
- The seed lands the day it's opened and can go one over the usual limit (up to 3), so it's never wasted.
- Opened gifts are saved in the book settings (`gifts`), which sync across devices; the reminder emails read them too.

## Friends see a lost streak as 0 (2026-12-17)
`user_stats.current_streak` is saved when someone opens the app, so on its own it can be stale. Each save now also stores `streak_alive_until` (migration 025): the last check-in day, plus one day of grace, plus one day per saved seed. The friends list and leaderboard show 0 once that day has passed (`liveStreak` in `lib/social.ts`). Rows saved before this use the day they were saved plus one.

## Grape descriptions on the friends list (2026-12-17)
"Audrey in rose sporting scarf" no longer sits under the name. It shows in a small bubble when you hover a friend's grape on the web, or tap it on a phone.

## R&R days next to the streak (2026-12-17)
Saved R&R days show as small 🌦️ next to the streak number on the home page, one per saved day (up to 2), beside any saved seeds. Tapping still opens the streak panel.

## Streak savers (2026-12-18)
Seeds and R&R days are called **streak savers** in the app.
- The header shows "N streak savers" under the streak when you have any.
- No popups (2026-12-21). Earning one shows a quiet home notice ("You earned a seed" / "You earned an R&R day") until it is tapped (AsyncStorage `crystal.saverNotice.<user>`). Tapping opens the streak panel, which has the how-to pictures.
- The old one-time "Meet your streak savers" popup is gone.
- The streak panel's old 7-day strip is gone. Each saver has a card (`components/StreakSavers.tsx`) with a picture of how to earn it (seven joined dots for a seed, seven loose dots for an R&R day), what it does, how many are saved, and dots that fill in toward the next one.

## Streak celebration right after the check-in (2026-12-20, moved before the journal 2026-12-21)
As soon as a check-in saves, the done screen shows the streak going up (`components/StreakCelebration.tsx`).
- Yesterday's number rolls up and out, today's rolls in, in today's feeling color.
- A thin ring breathes out once and six small dots drift off. One success haptic on the phone. No sound or confetti.
- Under it, one kind note about the practice of checking in, not the streak, in a warm therapist's voice (`lib/checkinNotes.ts`). One note a day from a list of 14, plus 3 more about writing when something was journaled. Day one has its own note.
- A second check-in the same day shows the number with no animation, and the same note.
- Reduced motion shows the end state with no movement.

## After a check-in (2026-12-21)
- The journal is part of the check-in (2026-12-22, Gigi's call): after "How intense?" the check-in saves, then the journal opens, then the done screen shows feeling, streak and sticker with "Put it in my sticker book" and "Done for today". The check-in is saved before the journal, so it counts for the streak even if someone skips or closes the journal. Skip goes on to the celebration. (From Dec 21 to 22 the done screen came first and writing was an optional button.)
- Saving clears the "pick up where you left off" spot. Opening the journal sets it again, so home offers "Finish your journal" only to people who started writing.
- On phones, "Skip" in the journal sits left of the ✕ (they overlapped before, so Skip sent people home).
- Home, first week only: a "Getting started" list after today's check-in (`components/GettingStarted.tsx`): check in, put your sticker in your book, add a friend (not for guests), come back tomorrow. It goes away when all are ticked or after 7 days.
- Home, before the first check-in: says what a check-in is, and the button says "Start my first check-in".

- The "You earned a seed / R&R day" home notice shows for 7 seconds, then hides (2026-12-26; it used to stay until tapped).
