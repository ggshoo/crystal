# Crystal emails

**Phone users (2026-12-21):** anyone whose phone allowed notifications gets these as phone notifications instead of emails. See NOTIFICATIONS.md.

Added 2026-12-15. **Live.** Code: `supabase/functions/send-reminders/index.ts`, migrations `016_email_reminders.sql` and `018_note_and_mail_emails.sql`. Supabase project ref `mtnallsztrulbrmbvbpf` (named "krystal" in the dashboard).

## The 3 PM email (at most one a day)

At **3 PM in the person's own time zone**, to signed-in accounts with reminders on. It says "Hi {first name}," (from their display name; "Hi," if none) and one short line:
- **Milestone one check-in away** (wins over a streak): "Don't forget to check in." + "One more and your One week sticker is yours ✨"
- **Streak of 2+ that would end today:** "Don't lose your 6-day streak." or "Don't lose your **record** 6-day streak." when it's their longest yet. If they have a saved seed: "And if today gets away from you, a saved seed has you covered."
- **Unread notes** (from friends, last 7 days, not mentioned before) ride along: "You have a note from Sam 💌". If there's no streak nudge that day, notes get the email on their own ("Open your mailbox"), even if they already checked in. Each note is mentioned once.
- Every email ends with a short line from a public-domain writer, rotating by day: Emily Dickinson, John Milton, George Eliot. (No Maya Angelou: still under copyright.)
- Streak and milestone nudges ease off after 3 in a row with no check-in (wait 4+ days). Notes still go out.
- "Stop these emails" link (one click) and the **Reminder emails** switch on the account screen turn it all off.

## Mailed stickers

- Gigi marks a sticker as mailed in Supabase → Table Editor → `mail_requests` → `status` = `sent` (sent_at fills itself in).
- Within the hour, the sender gets "Your sticker is on its way." or "Your sticker to {name} is on its way." (a gift).
- The gift form has an optional **Their email** box. If filled, the recipient also gets "{Sender} sent you a sticker." with the note.
- One-off notices, sent even if reminder emails are off.
- The "on its way" email goes out when a sticker reaches Mailed or On the way (migration 039), so it still goes if Admin skips a step.

- **You earned a real sticker!** (2026-12-21, migration 046): sent once by `stickerWinNotices` to someone who finished a physical sticker challenge, has no phone saved and hasn't added an address. `challenge_entries.won_notified_at` marks it sent.

## New address for a physical sticker (to Gigi, 2026-12-19)

- When someone adds an address, the next hourly run emails every admin (`profiles.is_admin`) the name, address, sticker and gift note, with a link to Admin. One email per request (`mail_requests.admin_emailed_at`). Requests made before migration 039 are marked as already sent.

## How it's set up

- **Resend:** account "uci", domain `crystal.gigihsu.com` verified, sender `Crystal <hello@crystal.gigihsu.com>`.
- **API key:** `RESEND_API_KEY` in Supabase → Edge Functions → Secrets. Gigi adds keys herself. Never put keys in chat, code or git.
- **DNS:** gigihsu.com's DNS is at **Porkbun** (Vercel only points to it). Use the domain's own DNS editor, not Porkbun's bulk DNS page, which also resets nameservers.
- **Supabase:** pg_cron + pg_net; job password in Vault as `crystal_cron_secret`; hourly job `crystal-reminders`.
- **Edge Function** `send-reminders`, with "Verify JWT" off so the unsubscribe link works. Deploy: `supabase functions deploy send-reminders --no-verify-jwt --project-ref mtnallsztrulbrmbvbpf`, or paste the file in the dashboard (Edge Functions → send-reminders → Code → Deploy updates). Type-check first with `deno check supabase/functions/send-reminders/index.ts`.

## Handy SQL

Send a test (uses that person's name, streak and unread notes if they have an account; doesn't mark notes as emailed):
```sql
select net.http_post(
  url := 'https://mtnallsztrulbrmbvbpf.supabase.co/functions/v1/send-reminders?test=gigizhsu@gmail.com',
  headers := jsonb_build_object('Content-Type','application/json',
    'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'crystal_cron_secret')),
  body := '{}'::jsonb);
-- then: select status_code, content::text from net._http_response order by id desc limit 1;
```

Pause everything: `select cron.unschedule('crystal-reminders');`

## Not built yet
- A `?ref=reminder` tag on the email's button, to see if emails bring people back.
- A friend sending a seed. Push notifications on the phone.

## Link tag (2026-12-16)
The button link carries `?ref=reminder&kind=` (streak, milestone, notes, mail_sent, gift_recipient) so PostHog can count visits from emails. Takes effect once the function is deployed.

## Plain style (2026-12-19)
Becky's party invite landed in Gmail's Promotions tab, so every email now looks like a note from a person:
- From "Gigi at Crystal <hello@crystal.gigihsu.com>". The `REMINDER_FROM_PERSON` secret can override it; the old `REMINDER_FROM` secret is no longer read.
- White background, normal text, one plain text link, signed "Gigi". No colored boxes, banners, emoji headers or big buttons.
- Party emails are written in Gigi's voice ("I'm hosting a Christmas Sticker Party in Crystal..."). Subjects: "Come to my Christmas sticker party?", "Ana and Sam are going. Are you?", "You drew a friend for Secret Santa", "The party's open", "Last day of the party". The last-day email says Fondue just opened (only Fondue opens on day 3).
- The "Stop these emails" link and the List-Unsubscribe header stay. Gmail expects them.
- Deployed from the Supabase dashboard (Edge Functions, send-reminders, Code, Deploy updates). "Verify JWT" stays off.
