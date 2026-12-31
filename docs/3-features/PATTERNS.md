# Patterns (the tab once called History)

Screen: `app/history.tsx` (the address stays `/history`). Tab label, title and back links say Patterns since 2026-12-31. Cards: `components/Analytics.tsx`, `components/Patterns.tsx` and `components/WhatHelps.tsx`.

## What helps you (2026-12-31)
`components/WhatHelps.tsx`, under What I notice. General strategies and the hard-score line are in `lib/strategies.ts`.

- Up to 2 suggestions from the words in "what gave you life" answers (the same words as "Gave you life" below): "**Walk** gave you life on 4 days. Want to make room for that today?" Tap to see the check-ins behind it.
- Then 4 small things anyone can try (Breathe for a minute, Move your body, Name 3 good things, Reach out). Tap to see 3 short steps. Called "Small things to try" when there are no personal ones yet.
- Last, a line to real help: "A hard stretch? Talk to someone now: call or text 988." Tapping it opens the phone's dialer.
- After a hard check-in (Heart or Body 4 or lower), the done screen offers "Want one small thing before you go?" with "See what helps you" (goes to Patterns) and "Not now". Hidden while picking a sticker.
- Voice: an invitation, never an order. Analytics: only that an item was opened (see ANALYTICS).

## What I notice (renamed from Patterns 2026-12-31; updated 2026-12-21)
- Looks at the last 60 days, so it stays the same when you switch between Week and Month.
- Tap the "What I notice" heading to hide the section, and again to show it. It stays hidden until the app is closed or the page is reloaded.
- Tap a line or a word to see where it came from: how it was worked out, the numbers, and the check-ins behind it. Journal words show the sentence they came from. One opens at a time.
- Keep words few. No "tap to see" line; the arrow on each row says it (2026-12-21).
- Voice: the way a licensed clinical social worker would say it to a client. Warm, plain, noticing, never a verdict. No scores in the lines; numbers go in the evidence. Key words are bold.

| Line | Shows when |
|---|---|
| Feeling named most | It came up in 2 or more check-ins |
| Lightest and heaviest weekday | 3 or more weekdays have 2 or more check-ins, and the best and worst differ by 0.5 out of 10 |
| Doing best / needs care | Mind, Body and Heart each have 3 or more scores, and the highest and lowest averages differ by 1 |
| Time of day | 5 or more check-ins, with 60% in the morning or evening |
| Gave you life / Weighed on you | A journal word is in 2 or more check-ins |
| Low body | A feeling was picked 2 or more times when Body was 4 or lower |
| Fuller heart | Heart averages 1 or more higher when a "gave you life" word comes up |

## Feelings
A donut of the core feelings for the week or month on screen, with the number of check-ins in the middle. Tap a slice or its name to open that feeling's page.

In Week view the week before sits beside it (`components/Feelings.tsx`): two donuts, then a dot per check-in for each feeling, with the earlier week on the left. A sentence says the biggest change when both weeks have 3 or more check-ins and a feeling's share moved by 20 points or more. With nothing the week before, it shows the single donut.

## Mind · Body · Heart
Tap the card on History to open a closer look (`app/mind-body-heart.tsx`, worked out in `components/MindBodyHeart.tsx`). It covers the last 60 days, in the same voice as Patterns, and each line taps open to its evidence.

- One smooth line for each, drawn from weekly averages, with a dot on the latest. Keep these quiet: no grid, no dot per check-in. The History card uses the same line (daily in Week view, weekly in Month view) with one average beside it.
- How the last 30 days compare with the 30 before (4 or more scores in each, 0.7 apart).
- Its easiest and hardest weekday (3 or more weekdays with 2 or more scores, 1 apart).
- The feelings that go with its high and low days (2 or more check-ins each, 1 apart).
- The journal words that go with better and harder days (2 or more check-ins with and without, 1 apart).
- How they go together: when one is at 4 or lower and another averages 1 or more lower than usual, and which one moves around most.

The framework came from Gratitude Alliance, now [Healing Together](https://www.wearehealingtogether.org/our-work). The page credits and links to them at the bottom. Don't suggest they made or endorse Crystal.

## Week by week (month view)
`components/WeekByWeek.tsx`. Shows every week that touches the month on screen, Sunday to Saturday. Weeks are named "This week", "1 week ago", with short dates like 12/13-12/19.

- On top, the shape of the weeks: a point per week from the average of Mind, Body and Heart, in the color of the feeling picked most. "Lightest" and "hardest" only show when they are 0.7 out of 10 apart.
- Under it, each week gets its seven days in color, one sentence, and a journal word that gave life or weighed on you if it came up on 2 or more days.
