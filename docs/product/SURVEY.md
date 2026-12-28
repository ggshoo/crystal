# Survey

Built 2026-12-28 (migration 069). Survey id `dec-2026`, opens Dec 31, 2026.

## What people see
- From Dec 31 (their own date), a pop-up on the home screen each time Crystal opens, until they answer. "Later" hides it until the next open: a fresh start, or coming back after 15 minutes away (`components/SurveyPrompt.tsx`).
- Five questions, one a screen (`lib/survey.ts`): how often they open Crystal, the main reason if less, what they like most (pick any), whether they look at the leaderboards, and one free-text "what would make you come back each day" (optional, 500 characters).
- Answering gives the Helping Hand sticker (`survey:dec-2026`), shown in the sticker book under "💜 Thank you". Guests get it too.

## Reaching people who don't open the app
- `send-reminders`, at the usual 3 PM in their time zone, from Dec 31: one phone notification and one email to anyone who hasn't answered. It takes the place of that day's reminder. Each channel goes once (`survey_nudges`). Guests never get the email. People who turned reminders off get neither.

## Data and privacy
- `survey_responses`: one row per person per survey; people can add and read only their own. Answers never go to PostHog.
- `survey_results('dec-2026')` returns counts per answer and the written answers with no names, for admins only. Run it in the SQL editor while signed in as an admin, or ask Claude.
- Both tables are deleted with the account (`on delete cascade`).
