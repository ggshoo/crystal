# Crystal streaks: seeds and R&R days

Updated 2026-12-15. Code: `lib/streakCare.ts` (app) and `streakOf()` in `supabase/functions/send-reminders/index.ts` (emails). Keep the two in step.

Both are worked out from check-in times every time, on every device. Nothing extra is stored, and both count back through past check-ins.

## Saved seeds
- Earn one for every **7 check-ins in a row**. Hold up to 2.
- A missed day plants one on its own, so the streak keeps going.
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
