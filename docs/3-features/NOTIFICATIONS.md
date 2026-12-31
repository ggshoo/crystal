# Crystal phone notifications

Decided by Gigi 2026-12-21: for the App Store launch, phone users get reminders as phone notifications instead of emails. Texts (SMS) wait for version 1.1 (issue #29).

## Two kinds
- **Daily check-in reminder (on the phone itself).** Set on the Reminders screen (`app/reminders.tsx`, `lib/notifications.ts`). The phone schedules it at the time picked. Works with no server.
- **Server notifications (new, migration 045).** The hourly `send-reminders` job sends the same things it emails: the 3 PM streak or milestone nudge, unread notes from friends, and party news. If the person has a phone saved, they get a phone notification and no email. With no phone saved, they get the email as before.

- **Physical sticker win (migration 046).** One notification, "You earned a real sticker!", in the next hourly run after someone finishes a physical sticker challenge, 9 AM to 9 PM their time. Skipped if they already added an address. No phone saved means an email instead. Tapping it opens `/mail`. It goes out even if reminders are off and doesn't count as the day's one reminder.

## How a phone gets saved
- After the first saved check-in, the done screen asks the phone for permission once (`askForPushOnce` in `lib/push.ts`), about 2.5 seconds after the screen shows.
- Turning on "Remind me daily" also saves the phone.
- Every app start saves the token again if notifications are already allowed.
- Signing out removes that phone from the account (`forget_push_token`).
- Tokens live in `push_tokens` (token, user, ios/android). Only server functions touch it: `save_push_token`, `forget_push_token`.
- If Apple or Google says a phone is gone (`DeviceNotRegistered`), the job deletes that token.

## Who gets them
- Signed-in people with reminders on (`profiles.email_reminders`, the same switch and unsubscribe link as emails).
- Guests with a saved phone also get them (`push_guest_candidates`). Guests still never get emails.
- Still at most one a day, at 3 PM in their time zone, with the same ease-off after 3 ignored nudges.

## Tapping a notification
Opens the screen it is about: `/` to check in, `/friends` for notes, the party page for party news (`listenForPushTaps`, `app/_layout.tsx`). PostHog gets `opened_from_push {kind}`; saving a phone after the prompt sends `push_enabled {from}`.

## Status (2026-12-21)
Done: 045 run, send-reminders deployed, `eas init` done (project id in app.json), and the iOS Push key (9YTZ38BBB9) is on expo.dev. The phone code reaches iPhones with the next iOS `eas update`. Android needs a Firebase project first (ANDROID.md), so Android people keep getting emails.

## Setup (Gigi, once)
1. Run `supabase/migrations/045_push_tokens.sql` in the SQL Editor.
2. Deploy `send-reminders` (`supabase functions deploy send-reminders --no-verify-jwt --project-ref mtnallsztrulbrmbvbpf`).
3. `eas init` on the Mac. It writes the project id into `app.json`; without it the app can't get a token and quietly skips this.
4. On the first `eas build`, say yes when it offers to set up the Push Notifications key. EAS keeps the key.
5. Optional: if you turn on "enhanced push security" on expo.dev, add the access token as the `EXPO_ACCESS_TOKEN` secret in Supabase Edge Functions. Never paste it in chat.

## Testing
Expo Go on a real iPhone can get a token once `eas init` has run. Check in once, allow notifications, then in the SQL Editor:
`select platform, updated_at from push_tokens;`
A test send needs the 3 PM hour, or use Expo's push tool (expo.dev/notifications) with the token.

## Not in 1.0
- Texts (SMS): needs a phone number with a clear opt-in, a texting service (Twilio) and US carrier registration (A2P 10DLC). Issue #29.
- A separate on/off switch for phone vs email.
- Sending a note notification right away instead of at 3 PM.
