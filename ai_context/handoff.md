# Handoff — for the next AI

> Overwrite this file when you end your session. The audit trail lives in `session_log.md`.

**From:** Codex
**To:** Next agent
**Date:** 2026-12-16
**Branch:** `main`

## Session result

This session completed the Christmas Market implementation pass. The working tree contains the implementation, migration, documentation, and memory updates awaiting one commit and push.

## Documentation added or rewritten

- `README.md` — current product surface, setup, stack, commands, repository map, deployment caveats, and working agreement.
- `docs/README.md` — documentation index.
- `docs/4-engineering/ARCHITECTURE.md` — current runtime boundaries, route map, reflection flow, state ownership, rewards/social/analytics boundaries, and non-goals.
- `docs/4-engineering/DEVELOPMENT.md` — local setup, Supabase setup, checks, debugging patterns, and feature workflow.
- `docs/4-engineering/DATA_MODEL.md` — migration order, tables, sensitive fields, RPC boundaries, and RLS expectations.
- `docs/4-engineering/SECURITY.md` — threat model, contributor rules, release checks, and incident response.
- `docs/4-engineering/RELEASE_CHECKLIST.md` — web, TestFlight, App Store, backend, privacy, and release-record checklist.
- `docs/2-roadmap/ROADMAP.md` — current shipped-vs-planned roadmap and launch priorities.
- `docs/1-strategy/PRD.md` — added a scope note so historical product vision is not confused with current implementation.
- `supabase/migrations/README.md` — current migration caveats, historical numbering, reset warning, and verification SQL.
- `components/FeedbackButton.tsx`, `lib/feedback.ts` — persistent corner form and client invocation.
- `supabase/migrations/019_feedback_submissions.sql` — insert-only feedback table and rate-limit index.
- `supabase/functions/send-feedback/index.ts` — authenticated storage plus Resend notification to `zhsu@uci.edu`.
- `app/privacy.tsx` — feedback collection and admin notification disclosure.
- `app/wish-booth.tsx`, `lib/candleWishes.ts` — “light a candle” composer, shared candle wall, and message-only reader.
- `supabase/migrations/020_candle_wishes.sql` — server-owned candle RPCs, five-per-hour limit, and no client table grants.
- `ai_context/current_state.md` — timestamp and recent-change entry updated.
- `ai_context/active_tasks.md` — stale historical backlog replaced with current launch/product/operations priorities.
- `ai_context/session_log.md` — this session appended at the top.

## Important current facts

- The app is Expo SDK 54 + React Native + TypeScript + Expo Router + NativeWind + Zustand + Supabase.
- The client contains TypeScript; there is no Python, C++, Java, Ruby, Go, or custom Node backend.
- Supabase migrations are separate from web deployment. The two historical duplicate prefixes (`007` and `008`) are documented; do not infer order from names alone.
- Current social access is relationship-scoped. Friend books must be read through `friend_book(owner)` so private/unshared pages stay filtered server-side.
- Current sticker earning is intentionally entitlement-based: catalog items are not automatically earned, daily stickers are limited by the earning rules, and physical stickers are special challenge/mail rewards.
- The current request in the conversation is to add saved grape appearance data and show it in Friends and friend-book titles. That work is not implemented yet; it is tracked as `P-001` in `ai_context/active_tasks.md`.
- Feedback is visible to signed-in and anonymous Supabase sessions. It is not visible on the signed-out sign-in page. The Edge Function defaults the admin recipient to `zhsu@uci.edu`, uses the existing `RESEND_API_KEY`, and rate-limits each session to five submissions per hour.
- The Christmas wish cathedral is linked from the Sticker book menu at `/wish-booth`. Apply migration `020_candle_wishes.sql` before testing. The UI never displays an author; only the candle message is shown when tapped. The RPC derives ownership from `auth.uid()` and limits each session to five candles per hour.
- The Sticker Booth/photo-strip flow is not implemented yet. The requested completion behavior is now recorded: after the fourth photo, ask whether to keep the selected props and expression on the grape/profile for the rest of that market day or revert to the normal appearance at session end. Track this as `F-005`.
- The skating pond/rink request is also not directly implementable from this checkout: there is no matching screen, and Git history contains only seasonal `ice skates`/snow sticker artwork. Track the rebuild as `F-006`; a screenshot, route name, or old design reference would identify the intended starting point.
- The Christmas Market party card/Cocoa Cabin reward flow is not implemented in this checkout. The requested behavior is tracked as `F-007`: add a bottom “Christmas bag” that previews event-earned stickers and tells the user they will also appear in Sticker Collection.
- A new Christmas Sticker Party craft station is also requested and tracked as `F-008`: visitors make a custom sticker at the booth, then receive it as an earned event reward in the Christmas bag and Sticker Collection. The craft controls, limits, and custom-sticker storage format still need product decisions.
- Vermont Cheese Melt is tracked as `F-009`. There is no booth/game implementation in this checkout or Git history; only a `cheese-board` sticker exists. Design the objective, interaction, feedback, and earned reward as a complete game before implementation.
- Chocolate Fondue is tracked as `F-010`. There is no booth/game implementation in this checkout or Git history. Design its objective, progress, interaction, feedback, and earned reward as part of the Christmas Market event shell.
- Gift Tree is tracked as `F-011`. There is no station implementation in this checkout. Required behavior: persistent ornament box, place an ornament on the community tree, hover to see only the hanger’s display name, then open the gift. Station copy must include: “You are an important part of this community. Thank you for showing up. Choose an ornament to place on the community tree and receive your gift” (with normal sentence-case product styling if desired).
- Varwick Soup Kitchen is tracked as `F-012`. There is no booth, points economy, or donation ledger in this checkout. Requirements: spend 50 server-verified earned points for an actual $5 donation; optionally donate one owned sticker for $1 and remove it from the collection; show a server-controlled community total; rotate manager dialogue with Boxing Day facts on December 26–27; rewrite instructions; and allow one stew/customer soup bowl sticker craft per day after a donation. Do not promise real donations until the recipient’s authorization, funding source, payment processor, receipts, reconciliation, and legal/tax review are complete.
- Glühwein station is tracked as `F-013`. No event station exists in the checkout; its future UI should be visibly distinct from Varwick Soup Kitchen and purple-led.
- Trivia Tent is tracked as `F-014`. No Trivia Tent, question bank, or points-spending flow exists in the checkout. Each game must deduct 10 server-verified earned points, and each difficulty level must have at least 30 reviewed questions selected randomly per game. The final design should also define whether a game can repeat questions within a session and how rewards are earned.
- Toy Workshop is tracked as `F-015`. It now reads the current party day and uses same-grape/different-color cards: day 1 has 8 pairs in 60 seconds, day 2 has 10 pairs in 52 seconds, and day 3 has 12 pairs in 45 seconds. The final day is intentionally the hardest.
- Christmas Market sound cleanup is implemented in `app/_layout.tsx`: leaving any `/party` route calls `stopPartySound()`, while map-to-booth navigation stays within `/party` and does not interrupt audio.
- The sign-in page now starts with an inline grape profile card. `app/sign-in.tsx` hydrates earned inventory, lets the user toggle owned stickers, stores one of four grape colors per user on-device through `lib/grapeProfile.ts`, and renders the caption “name in color sporting sticker.” This color is not yet synced to Supabase or exposed to Friends; that remains part of the broader `P-001` appearance work.

## Verification performed

```bash
git status --short
git diff --check
```

The documentation change should next be reviewed for product wording, then typecheck/lint/export can be run. No Supabase dashboard checks were performed in this session.

## Next recommended work

1. Review the new docs and confirm the migration order against the actual production Supabase history.
2. Apply migrations `019_feedback_submissions.sql` and `020_candle_wishes.sql`; deploy `send-feedback`; test admin email and anonymous candle behavior end to end.
3. Implement `P-001`: companion profile persistence, narrow friend appearance RPC, Friends hover/press preview, and friend-book title grape.
4. Run `npm run typecheck`, `npm run lint`, `npx expo export`, and manual mobile/web smoke tests.
5. Only push after explicit user authorization.
