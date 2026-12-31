# Crystal analytics: what we track

Set up 2026-12-09. Tool: PostHog (account under zhsu@uci.edu, US region). All events go through `lib/analytics.ts`; nothing calls PostHog directly.

## Privacy rule
Send what people do, never what they feel or write. No journal text, no feeling names, no Mind/Body/Heart scores, no note text. Steps, counts and which button only.

## Turning it on
Analytics stays off until `EXPO_PUBLIC_POSTHOG_API_KEY` (starts with `phc_`) is set:
- Website: Vercel → Crystal project → Settings → Environment Variables, then redeploy.
- Phone app: the `.env` file in the repo folder on Gigi's Mac (set 2026-12-20; restart Expo with `npx expo start -c` after changing it). App Store builds read it from expo.dev's production environment variables instead.

Status (2026-12-20): the website sends events and the phone key is set. Confirm phone events show in PostHog Activity with `$lib` = `posthog-react-native` (issue #8).
`EXPO_PUBLIC_POSTHOG_HOST` can stay blank (defaults to https://us.i.posthog.com).

## Events
Check-in funnel (drop-off):
- `checkin_started` {another}
- `checkin_step` {step: mind, body, heart, feeling, feeling_detail, journal_1 … journal_5, saved; skipped; edit}
- `checkin_saved` {capture_mode, is_edit, another}
- `journal_saved` {filled_field_count, has_content, is_edit}
- `celebration_seen` {new_milestones}

Sticker book:
- `sticker_placed` {kind, from: drag / place_all / note / tap}
- `sticker_resized` {how: buttons / handle / pinch}
- `pages_added` {pages}, `background_changed` {background}
- `pack_viewed` {pack, unlocked, from}, `pack_unlocked` {pack}, `pack_sticker_picked` {pack}

Friends and notes:
- `friend_added`, `note_sent` {length_bucket}, `mailbox_opened` {unread}, `note_opened`

Navigation:
- `screen_viewed` {path}, `tab_tapped` {tab} (phone app)
- `streak_snapshot` on each home load

Added 2026-12-16:
- `sticker_pick_shown`, `sticker_picked` {choice_index 0-2, is_days_own, is_decor}
- `sticker_placed` {kind: decor, from: tap, decor_type: letter / digit / shape}. Never which letter.
- `pages_arranged` {moves}, sent when the Arrange pages sheet closes
- `streak_saved` {by: seed / rain}, `seed_earned`, `rr_day_earned`, `streak_care_opened` {from: header / slot}. Worked out on the device by comparing with the last visit; the first visit only sets a starting point.
- `home_slot_seen` / `home_slot_tapped` {kind: rr_day, keep_streak, mail_goal, gift, sticker_gift, daily_sticker, saver_earned, sticker_won, getting_started}
- `leaderboard_tab` {tab}
- `patterns_shown` {count}: how many pattern lines showed, never what they say
- `strategy_opened` {kind: personal | general, id for general only}: a What helps you item opened; a personal one never says which word
- `help_line_tapped`: the 988 line on Patterns was tapped
- `helps_offer` {action: shown | open | dismiss}: the offer on the done screen after a hard check-in
- `reminder_toggle` {channel: email / push, on}
- `account_linked`: a guest signed up
- `guest_nudge` {where: home / done, action: shown / tapped / closed}: the "Save your check-ins" card guests see
- `opened_from_reminder` {kind: streak, milestone, notes, mail_sent, gift_recipient}: from the `?ref=reminder&kind=` tag on email links. The tag is removed from the address right away.

Added 2026-12-21:
- `push_enabled` {from: first_checkin / reminders}: phone notifications allowed and saved
- `opened_from_push` {kind}: opened by tapping a server notification

## Addresses are cleaned
`screen_viewed` sends route patterns (`/friend/[id]`, `/invite/[id]`, `/feeling/[slug]`), so no IDs, invite codes or feeling names. PostHog's own pageview is off, and the page address PostHog adds to every event is rewritten the same way, with the query string dropped (`lib/posthogClient.ts`, `before_send`).

## PostHog views to build
- Funnel: checkin_started → checkin_step mind → body → heart → feeling → journal_1 → saved.
- Retention: first event checkin_saved, return event checkin_saved, daily (day 1, day 7).
- Trends: stickers placed, notes sent, packs unlocked per week.

## A/B tests
`experimentVariant(flag)` returns the person's variant (or undefined with no key / flags not loaded, so fall back to the current design). Candidate first tests:
- "All done" line: nearest goal vs. "Tomorrow's sticker is a surprise" → day-1 return.
- Farm pack: 5 vs. 7 check-ins to unlock → day-7 return.
- Mind/Body/Heart: one row vs. two rows → step completion.

## Retention
The plan for finding out why people stay or stop is in `RETENTION.md`. Read-only queries are in `supabase/analytics/retention.sql`.
