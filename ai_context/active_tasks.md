# Active Tasks

Prioritized backlog. This file should describe work that is actually pending in the current codebase, not historical plans that were already implemented.

**Status legend:** `todo` · `in-progress` · `blocked` · `done` (move to `session_log.md` when done)

## P0 — launch blockers

| ID    | Task                                                                                                                                             | Status    | Owner          | Depends on                |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------- | -------------- | ------------------------- |
| L-001 | Verify the production Supabase project is running and all migrations through `018_note_and_mail_emails.sql` plus `007_inventory.sql` are applied | `blocked` | Gigi           | Supabase dashboard access |
| L-002 | Run the full web and account/social smoke test against the current deployed commit                                                               | `todo`    | Gigi / next AI | L-001                     |
| L-003 | Complete App Store/TestFlight metadata, privacy labels, screenshots, and physical-device testing                                                 | `todo`    | Gigi           | Native production build   |
| L-004 | Confirm GitHub branch protection, Actions secrets, Vercel production project, and repository visibility                                          | `todo`    | Gigi           | GitHub/Vercel access      |

## P1 — current product work

| ID    | Task                                                                                                                    | Status        | Owner   | Depends on                                         |
| ----- | ----------------------------------------------------------------------------------------------------------------------- | ------------- | ------- | -------------------------------------------------- |
| P-001 | Add the saved grape profile (color/accessory) and show it in Friends hover/press previews and friend-book titles        | `done`        | Codex / 2026-12-16 | Product palette decision can use suggested palette |
| P-002 | Add remaining physical sticker challenge rules and ensure each challenge description is concise and accurate            | `done`        | Codex / 2026-12-16 | Challenge catalog review                           |
| P-003 | Add missing accessory renderers (bow, scarf, glasses, crown) only when each reward rule and art direction is defined    | `todo`        | next AI | P-002 / art assets                                 |
| P-004 | Add a home “today’s entry” preview so users can find their saved journal content                                        | `todo`        | next AI | None                                               |
| P-005 | Resolve the two pre-existing `EmotionWheel.tsx` type warnings                                                           | `todo`        | next AI | None                                               |
| P-006 | Apply migration `019_feedback_submissions.sql`, deploy `send-feedback`, and configure the Resend secret before launch   | `todo`        | Gigi    | Supabase/Vercel access                             |
| P-007 | Apply migration `020_candle_wishes.sql` and smoke-test anonymous candle creation, message-only reads, and rate limiting | `todo`        | Gigi    | Supabase access                                    |
| P-008 | Add very faint ambient music to the Christmas wish cathedral once an approved audio asset is available; current repo has no audio playback or music asset | `todo` | next AI | Audio asset and Expo audio approach |

## P1 — launch quality and operations

| ID    | Task                                                                                                                                  | Status    | Owner   | Depends on                     |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------- | ------------------------------ |
| O-001 | Add a repeatable automated test suite for auth, earning boundaries, RLS/RPC behavior, and key routes                                  | `todo`    | next AI | Test strategy                  |
| O-002 | Adopt Supabase CLI or another migration ledger so applied production migrations are auditable                                         | `todo`    | next AI | Supabase project setup         |
| O-003 | Confirm the reminder Edge Function is deployed and its Vault secrets are configured, or explicitly remove reminders from launch scope | `todo`    | Gigi    | Supabase dashboard             |
| O-004 | Generate and integrate the final grape PNG assets for the intended hybrid rendering                                                   | `blocked` | Gigi    | External image-generation work |

## P2 — portfolio and discovery

| ID     | Task                                                                             | Status        | Owner | Depends on                          |
| ------ | -------------------------------------------------------------------------------- | ------------- | ----- | ----------------------------------- |
| PM-001 | Create/configure the PostHog project and production key                          | `todo`        | Gigi  | PostHog account                     |
| PM-002 | Build the north-star dashboard and verify event properties with real test events | `todo`        | Gigi  | PM-001                              |
| PM-003 | Recruit and conduct five user interviews; synthesize findings                    | `in-progress` | Gigi  | `docs/5-learning/pm_portfolio/recruit_copy.md` |
| PM-004 | Run the day-2 grape experiment after analytics is verified                       | `blocked`     | Gigi  | PM-002                              |

## P3 — future ideas

| ID    | Task                                                          | Status | Owner  | Depends on                                 |
| ----- | ------------------------------------------------------------- | ------ | ------ | ------------------------------------------ |
| F-001 | Data export for the user’s own reflections                    | `todo` | future | Product/privacy design                     |
| F-002 | PWA/offline queue improvements                                | `todo` | future | Reliability review                         |
| F-003 | SMS, watch, and widget surfaces                               | `todo` | future | Native/product scope                       |
| F-004 | Christmas Market sticker-gallery submission/voting experience | `todo` | future | Product specification and event operations |
| F-005 | Build the Sticker Booth/photo-strip flow, including the end-of-session choice to keep props and expression for the market day or revert | `done` | Codex / 2026-12-16 | Booth route, camera flow, prop/expression state design |
| F-006 | Rebuild the skating pond as a playful interactive Christmas Market experience and restore the preferred old skating-rink visual language | `todo` | future | Identify the missing/current screen and recover a reference screenshot or design |
| F-007 | Build the Christmas Market party card’s bottom Christmas bag, preview event-earned stickers, and explain that they are added to Sticker Collection | `done` | Codex / 2026-12-16 | Party card/event reward model and Cocoa Cabin flow |
| F-008 | Build a Christmas Sticker Party craft station where a visitor makes a custom sticker that is awarded into the Christmas bag and Sticker Collection | `done` | Codex / 2026-12-16 | Event shell, craft rules, custom-sticker data model |
| F-009 | Design and build a coherent, playful Vermont Cheese Melt booth game with clear instructions, satisfying interaction, and an earned sticker reward | `todo` | future | Event shell, game concept, reward rules |
| F-010 | Design and build the Chocolate Fondue booth game with clear progress, playful interaction, and an earned sticker reward | `todo` | future | Event shell, game concept, reward rules |
| F-011 | Build the Gift Tree station with a persistent ornament box, community-tree placement, display-name hover labels, and gift opening after placement | `done` | Codex / 2026-12-16 | Event shell, ornament/gift data model, display-name privacy decision |
| F-012 | Build the Varwick Soup Kitchen with server-verified $5 point donations, $1 sticker donations, community total, Boxing Day dialogue, revised instructions, and one daily post-donation soup-bowl sticker craft | `done` | Codex / 2026-12-16 | Event shell, points ledger, charity authorization/payment flow, donation ledger |
| F-013 | Build the Glühwein station with a distinct layout from the Varwick Soup Kitchen and a purple visual identity | `done` | Codex / 2026-12-16 | Event shell, station design system, game concept |
| F-014 | Build the Trivia Tent with a 10-point entry fee and randomized question banks of at least 30 questions per level | `done` | Codex / 2026-12-16 | Event shell, server-side points ledger, question bank/content review, anti-replay rules |
| F-015 | Make the Toy Workshop matching deck change each day with same-grape/different-color cards and a hardest final day | `done` | Codex / 2026-12-16 | Daily party state, grape-color card art, difficulty tuning |
| F-016 | Stop Christmas Market audio when the user exits the `/party` routes | `done` | 2026-12-16 | Root pathname cleanup calls `stopPartySound`; party map and booths remain continuous |

## Maintenance

- When starting a task, change its status and owner.
- When finishing a task, record it in `session_log.md` and remove it from this list.
- If a task is discovered while working, put it in the smallest appropriate priority bucket.
- Keep this file aligned with `current_state.md`; do not preserve obsolete “todo” rows merely for history.
