# Crystal streaks: seeds and R&R days

Updated 2026-12-15. Code: `lib/streakCare.ts` (app) and `streakOf()` in `supabase/functions/send-reminders/index.ts` (emails). Keep the two in step.

Both are worked out from check-in times every time, on every device. Nothing extra is stored, and both count back through past check-ins.

## Saved seeds
- Earn one for every **7 check-ins in a row**. Hold up to 2.
- A missed day plants one on its own, so the streak keeps going.
- Icon: a small brown seed (`components/SeedIcon.tsx`), not the 🌱 sprout emoji.

## R&R days (rain and rest) 🌦️
- Earn one for every **7 check-ins in total**, in a row or not (changed 2026-12-15; it used to be one free per week). Hold up to 2.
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
