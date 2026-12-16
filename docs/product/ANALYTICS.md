# Crystal analytics: what we track

Set up 2026-12-09. Tool: PostHog (account under zhsu@uci.edu, US region). All events go through `lib/analytics.ts`; nothing calls PostHog directly.

## Privacy rule
Send what people do, never what they feel or write. No journal text, no feeling names, no Mind/Body/Heart scores, no note text. Steps, counts and which button only.

## Turning it on
Analytics stays off until `EXPO_PUBLIC_POSTHOG_API_KEY` (starts with `phc_`) is set:
- Website: Vercel → Crystal project → Settings → Environment Variables, then redeploy.
- Phone app: the `.env` file in the repo folder on Gigi's Mac.
`EXPO_PUBLIC_POSTHOG_HOST` can stay blank (defaults to https://us.i.posthog.com).

## Events
Check-in funnel (drop-off):
- `checkin_started` {another}
- `checkin_step` {step: mind, body, heart, feeling, feeling_detail, journal_1 … journal_5, saved; skipped; edit}
- `checkin_saved` {capture_mode, is_edit, another}
- `journal_saved` {filled_field_count, has_content, is_edit}
- `celebration_seen` {new_milestones}

Sticker book:
- `sticker_placed` {kind, from: drag / place_all / note}
- `sticker_resized` {how: buttons / handle / pinch}
- `pages_added` {pages}, `background_changed` {background}
- `pack_viewed` {pack, unlocked, from}, `pack_unlocked` {pack}

Friends and notes:
- `friend_added`, `note_sent` {length_bucket}, `mailbox_opened` {unread}, `note_opened`

Navigation:
- `screen_viewed` {path}, `tab_tapped` {tab} (phone app)
- `streak_snapshot` on each home load

Not tracked yet (added after Dec 9): pick 1 of 3, decor and letters, arrange pages, saved seeds and R&R days, the home slot, friends tabs, Patterns, reminder emails and the Reminder emails switch.

## PostHog views to build
- Funnel: checkin_started → checkin_step mind → body → heart → feeling → journal_1 → saved.
- Retention: first event checkin_saved, return event checkin_saved, daily (day 1, day 7).
- Trends: stickers placed, notes sent, packs unlocked per week.

## A/B tests
`experimentVariant(flag)` returns the person's variant (or undefined with no key / flags not loaded, so fall back to the current design). Candidate first tests:
- "All done" line: nearest goal vs. "Tomorrow's sticker is a surprise" → day-1 return.
- Farm pack: 3 vs. 5 check-ins to unlock → day-7 return.
- Mind/Body/Heart: one row vs. two rows → step completion.
