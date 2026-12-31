# Crystal — Current State (Source of Truth)

> **This file is the authoritative source of truth for the project.**
> If anything in `README.md`, `docs/`, `STATUS.md`, or `LOVABLE.md` contradicts this file, **this file is correct**. Note the discrepancy and surface it in the next session.
>
> Every AI agent must read this file first and update it after meaningful work.

**Last Updated By:** Codex (Christmas wish cathedral)
**Last Updated Date:** 2026-12-16 (anonymous candle cathedral)

---

## Project Summary

**Crystal** is a daily emotional reflection web/mobile app. It guides users through a quick mind/body/heart check-in, then a Roberts wheel emotion picker, then a Plutchik intensity ladder, then optional journal prompts. Over time, users build a personal history of reflections and a "streak" relationship with a grape companion character.

**Live URL:** https://crystal.gigihsu.com
**Owner:** Gigi Hsu (`gigi.hsu@yale.edu`)
**Purpose:** Portfolio headline piece for job search + a personal reflection practice tool.

---

## Current Architecture

```
Expo SDK 54 (React Native + Web)
  └─ Expo Router (file-based routing under app/)
  └─ TypeScript strict mode
  └─ NativeWind 4 (Tailwind for RN, dark mode via media query)
  └─ Zustand (client state — reflection draft, auth, inventory)
  └─ react-native-svg (grape companion, emotion wheel)

Supabase (mtnallsztrulbrmbvbpf.supabase.co)
  └─ Postgres + RLS on every user-owned table
  └─ Anonymous auth (upgradeable to email via updateUser)
  └─ Tables: profiles, daily_checkins, journal_entries,
             emotion_categories/subcategories/details,
             user_inventory (pending migration 007)

Deploy
  └─ GitHub Actions → Vercel on push to main
  └─ Web build via `npx expo export` + `vercel deploy --prebuilt`
  └─ Secrets: VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID
```

Detailed schema and folder map in `docs/4-engineering/ARCHITECTURE.md`.

---

## Features Complete

**Core reflection loop:**

- Welcome (first-time name capture + returning greeting)
- Mind / Body / Heart check-in (3 screens, 1–10 ratings, auto-advance)
- Emotion wheel — Roberts 7 primaries (Plutchik-mapped)
- Secondary + tertiary pickers (variable per primary)
- Plutchik intensity ladder (3 levels per primary)
- Done confirmation
- Journal screen with 6 prompts (optional), educational content per emotion
- One reflection per day per user (upsert pattern)
- Anonymous auth with email upgrade
- History view (expandable cards, journal preview)

**Companion + rewards system:**

- Grape SVG companion with per-emotion face variations + color tint
- Glossy 3D-style rendering (radial gradients, multi-shine)
- Persistent corner grape on flow screens (pathname-aware)
- Journal-content streak counting (not just check-in)
- Day-2 grape unlock on home (first reward milestone)
- Inventory store with reconcile-on-load logic
- Backpack screen with equip/unequip
- Knit beanie ("hat") item unlocks at day 5 — code complete, **needs migration 007 to function**

**Platform polish:**

- Dark mode (system-following via NativeWind media query)
- Mobile-responsive rating row (flex-1 share, not fixed 44px)
- Per-screen FadeIn animations
- CSS keyframe grape float animation (web)
- GitHub Actions auto-deploy
- Persistent corner feedback button with question/feedback form (requires migration `019_feedback_submissions.sql` and Edge Function deployment for admin email notification)
- Christmas wish cathedral at `/wish-booth`: anonymous prayer/wish submission, server-limited candle creation, shared candle wall, and message-only tap-to-read modal (requires migration `020_candle_wishes.sql`)
- Sign-in page grape profile card: grape shown first, four local color choices, earned/equipped sticker adjustment, and “name in color sporting sticker” caption.

---

## Features In Progress

| Feature                                  | Status      | Owner                 | Notes                                                                                                                                |
| ---------------------------------------- | ----------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| AI-generated PNG grape variants          | designing   | Gigi                  | Decided on Google Nano Banana for character consistency; master prompt written; user needs to generate and drop into `assets/grape/` |
| Hybrid PNG + SVG grape architecture      | not started | Claude (next session) | PNG for home hero, SVG for in-flow corner grape                                                                                      |
| Streak rule decision (lenient vs strict) | open        | Gigi to decide        | See **Open Decisions** below                                                                                                         |
| Phase 3 reward items                     | designed    | unscheduled           | bow tie (day 10), scarf (day 21), glasses (day 30), crown (day 100)                                                                  |
| Home "today's entry" preview card        | proposed    | Gigi to decide        | Show today's journal content on home so user doesn't have to navigate to history                                                     |
| Christmas Market Sticker Booth            | not started | future               | After the fourth photo, ask whether to keep the selected props and expression for the rest of that market day or revert at session end |
| Christmas Market skating pond              | not started | future               | No pond/rink screen exists in the current checkout; only seasonal skating artwork is present. Need the old rink reference before rebuilding the experience. |
| Christmas Market party rewards             | not started | future               | No party card or Cocoa Cabin flow exists yet. Planned bottom “Christmas bag” should show event-earned stickers and explain they also appear in Sticker Collection. |
| Christmas Sticker Party craft station      | not started | future               | New booth requested: visitors make a custom sticker; finished sticker should be an earned event reward shown in the Christmas bag and Sticker Collection. Craft mechanics remain open. |
| Vermont Cheese Melt booth                  | not started | future               | No booth/game exists in the current checkout; only a `cheese-board` sticker asset is present. Needs a complete game concept and reward flow. |
| Chocolate Fondue booth                     | not started | future               | No booth/game exists in the current checkout or Git history. Needs a complete game concept and reward flow. |
| Gift Tree station                          | not started | future               | No station exists yet. Required flow: choose from a persistent ornament box, place an ornament on the community tree, hover to see the hanger’s display name, then open the gift. |
| Varwick Soup Kitchen                       | not started | future               | No booth or points economy exists yet. Requested: 50 earned points → actual $5 donation, donate one owned sticker → $1 donation and remove it, community total, Boxing Day facts, revised instructions, and one daily stew/customer soup bowl sticker craft after donating. |
| Glühwein station                          | not started | future               | No station exists yet. It must look different from the Varwick Soup Kitchen and use purple as its primary color. |
| Trivia Tent                              | not started | future               | No station, question bank, or points-spending flow exists yet. Each game should cost 10 earned points, with at least 30 questions per difficulty level and random selection each time. |
| Toy Workshop                             | implemented | future               | Matching now uses a different same-grape/different-color deck per party day: 8 pairs/60 seconds, 10 pairs/52 seconds, and 12 pairs/45 seconds, making the final day hardest. |
| Christmas Market audio                   | implemented | future               | Shared looping audio is stopped and unloaded whenever navigation leaves `/party`; map-to-booth navigation keeps it active. |

### PM Portfolio track (parallel to product work)

| Feature                                       | Status        | Owner          | Notes                                                                    |
| --------------------------------------------- | ------------- | -------------- | ------------------------------------------------------------------------ |
| North star metric defined                     | ✓ done        | Gigi           | % of WAU hitting 5-day journal streak. See `docs/5-learning/pm_portfolio/README.md` |
| PostHog instrumentation                       | not started   | next AI + Gigi | Wire up north star + 4 input metrics. ~90 min. P0 for portfolio track.   |
| User interview round 1 (5 participants)       | not started   | Gigi           | Playbook in `docs/5-learning/pm_portfolio/user_interviews.md`. Recruiting first.    |
| Day-2 grape A/B test                          | designed      | Gigi to run    | Design in `docs/5-learning/pm_portfolio/ab_testing.md`. Blocked on PostHog.         |
| First case study (day-2 grape) skeleton       | not started   | Gigi           | Frame the hypothesis + design BEFORE the experiment finishes             |
| Public `/roadmap` page on crystal.gigihsu.com | not started   | next AI        | Mirror `docs/2-roadmap/ROADMAP.md` as a route                                      |
| Portfolio site `/process` page                | not started   | Gigi           | Document the AI Generalist workflow as her unfair advantage              |
| Skills mapping tracker                        | ✓ initialized | Gigi maintains | `docs/5-learning/pm_portfolio/skills.md` — update after each milestone              |

---

## Known Issues

| #   | Severity | Issue                                                                                                                           | Notes                                                   |
| --- | -------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 1   | medium   | Streak counts journal-content days but History shows all check-in days — they diverge confusingly                               | User-facing confusion. See Open Decisions.              |
| 2   | low      | Pre-existing TS warnings in `components/EmotionWheel.tsx` (lines 138, 154) about `style` on `Path`/`Text` from react-native-svg | Works at runtime; harmless type complaint.              |
| 3   | low      | Vercel rewrite uses `:path*` (not negative lookahead) — works but limits future routing complexity                              | See `vercel.json`.                                      |
| 4   | low      | Anonymous auth keys posted in chat (Supabase anon key is public-safe but worth rotating)                                        | Anon JWTs are designed for client exposure; not urgent. |
| 5   | infra    | Sandbox bash sometimes leaves `.git/index.lock` behind. User has to `rm -f .git/index.lock` before pushing.                     | Workaround documented; not a code bug.                  |

Full list and tech debt in `docs/4-engineering/known_issues.md`.

---

## Current Priorities

In order:

1. **Run Supabase migration `007_inventory.sql`** to unlock the hat/backpack feature (code is shipped-ready but inert without the table).
2. **Decide streak rule** (strict journal-content vs lenient check-in) — Gigi to pick. See Open Decisions.
3. **Generate AI grape PNG assets** using the master prompt in `docs/3-features/design/grape_image_prompts.md` (Gigi's job — external tool). Then refactor `components/GrapeCompanion.tsx` for hybrid PNG/SVG.
4. **Push pending commits.** Code in folder includes infinite-re-render fix, backpack system, day-2 unlock, mobile rating fix, journal prompt rename. None of it is in production yet.
5. **Verify deployed site after push** (Cmd+Shift+R hard refresh). User reported "nothing loads" before fix — root cause was `equippedSlugs()` returning fresh array every render. Now fixed via `useEquippedSlugs` memoized hook.

---

## Active Branches

| Branch | Purpose                             | Status                                                |
| ------ | ----------------------------------- | ----------------------------------------------------- |
| `main` | Production. Auto-deploys to Vercel. | Behind local — has uncommitted backpack + grape fixes |

No feature branches active. All work happens on `main` with direct commits.

---

## Open Decisions

These need a human decision before a future AI can confidently proceed.

### D-001 · Streak rule: strict or lenient? — RESOLVED 2026-07-05

**Decision:** Lenient (any day with a check-in counts toward the "N days in a row" on home). Strict journal-content streak is retained as the north star measurement in PostHog. Two streaks now coexist: one for user motivation (lenient, on home), one for portfolio analytics (strict, in PostHog).

**Applied in:** `app/index.tsx` — now uses `computeStreak` for display; `computeJournalStreak` still available and fires alongside as `streak_snapshot.journal_streak`.

**Reversible by:** swap `computeStreak` back to `computeJournalStreak` in `app/index.tsx` if user data shows motivation drops when the strict rule is applied.

### D-002 · Grape rendering: SVG-only, PNG-only, or hybrid?

**Question:** The current SVG grape can't match the glossy 3D AI-rendered look of the reference images Gigi wants.

**Trade-off:**

- SVG: small, dynamic tinting, smooth crossfade. Looks cartoony.
- PNG: photorealistic glossy look. No dynamic tinting. Need 8+ assets.
- Hybrid: PNG for high-visibility surfaces (home), SVG for small dynamic ones (flow corner).

**Recommendation in code:** Hybrid. Gigi agreed verbally; awaiting PNG assets.

**Decided by:** Gigi (verbal). Awaiting assets.
**Action when assets land:** refactor `GrapeCompanion.tsx` to load PNG for size ≥ 80, SVG otherwise.

### D-003 · Image generation model

**Question:** Which image-gen model for consistent grape variants?

**Recommendation:** Google Nano Banana (Gemini 2.5 Flash Image) — free, strong character consistency.

**Decided by:** Gigi (verbal: "lets go with option 3" = hybrid + Nano Banana).
**Action:** Gigi generates PNGs externally and drops into `assets/grape/`.

---

## Next Recommended Tasks

For the next AI agent to pick up, ordered by impact:

1. **Read this file + `START_HERE.md` + `handoff.md`** before doing anything else.
2. **Help Gigi push pending code.** Tell her the exact command (`rm -f .git/index.lock && git add . && git commit -m "..." && git push`). She has the bug-fix + backpack + day-2-unlock all queued locally.
3. **Confirm migration 007 ran.** If not, walk Gigi through pasting `supabase/007_inventory.sql` into Supabase SQL editor.
4. **Pick up D-001** — ask Gigi to choose strict vs lenient streak, then apply the change.
5. **If Gigi delivers PNG grape assets**, refactor `GrapeCompanion.tsx` per D-002.
6. **Tackle the home "today's entry" preview** if Gigi mentions it again — she expressed confusion that her journal doesn't appear on home.

---

## Recent Changes

Newest first. See `ai_context/session_log.md` for full history.

| Date       | Change                                                                                                                                                                                                                                               | Files                                                                                                                                                                                                                                               |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-16 | Rebuilt human-facing documentation with current route, architecture, data model, security, development, migration, release, and roadmap guidance; added a documentation index and marked the PRD as vision/history rather than implementation truth. | `README.md`, `docs/README.md`, `docs/4-engineering/ARCHITECTURE.md`, `docs/4-engineering/DEVELOPMENT.md`, `docs/4-engineering/DATA_MODEL.md`, `docs/4-engineering/SECURITY.md`, `docs/4-engineering/RELEASE_CHECKLIST.md`, `docs/2-roadmap/ROADMAP.md`, `docs/1-strategy/PRD.md`, `supabase/migrations/README.md`                              |
| 2026-12-16 | Added a corner feedback/question form, insert-only feedback table, rate-limited Edge Function, and Resend notification to `zhsu@uci.edu`.                                                                                                            | `components/FeedbackButton.tsx`, `lib/feedback.ts`, `app/_layout.tsx`, `app/privacy.tsx`, `supabase/migrations/019_feedback_submissions.sql`, `supabase/functions/send-feedback/index.ts`                                                           |
| 2026-12-16 | Added the anonymous Christmas wish cathedral: “light a candle” composer, shared candle wall, message-only reader, and server-side privacy/rate-limit RPCs.                                                                                             | `app/wish-booth.tsx`, `lib/candleWishes.ts`, `app/stickers.tsx`, `supabase/migrations/020_candle_wishes.sql`, `app/privacy.tsx`                                                                                                                     |
| 2026-12-16 | Captured the Sticker Booth completion decision: after four photos, visitors choose whether their props and expression last for the market day or revert at session end. | `docs/2-roadmap/ROADMAP.md`, `ai_context/active_tasks.md` |
| 2026-12-16 | Audited the skating pond request; no current pond/rink screen or older implementation was found in the checkout or Git history. | `ai_context/active_tasks.md`, `ai_context/handoff.md` |
| 2026-12-16 | Captured the Christmas Market reward presentation: event stickers such as Cocoa Cabin rewards appear in a bottom Christmas bag on the party card and are explained as added to Sticker Collection. | `docs/2-roadmap/ROADMAP.md`, `ai_context/active_tasks.md` |
| 2026-12-16 | Added the Christmas Sticker Party craft station requirement: make a custom sticker at a dedicated booth, then award it to the Christmas bag and Sticker Collection. | `docs/2-roadmap/ROADMAP.md`, `ai_context/active_tasks.md` |
| 2026-12-16 | Audited the Vermont Cheese Melt request; no booth or game exists in the checkout or Git history, so a full concept is needed rather than a small tuning pass. | `docs/2-roadmap/ROADMAP.md`, `ai_context/active_tasks.md` |
| 2026-12-16 | Audited the Chocolate Fondue request; no booth or game exists in the checkout or Git history, so it is tracked as a full build. | `docs/2-roadmap/ROADMAP.md`, `ai_context/active_tasks.md` |
| 2026-12-16 | Captured the Gift Tree station requirement, including persistent ornaments, display-name hover labels, gift unlocking, and the requested station copy. | `docs/2-roadmap/ROADMAP.md`, `ai_context/active_tasks.md` |
| 2026-12-16 | Captured the Varwick Soup Kitchen requirements and flagged the real-money donation ledger, charity authorization, and payment/funding flow as launch-critical dependencies. | `docs/2-roadmap/ROADMAP.md`, `ai_context/active_tasks.md`, `ai_context/handoff.md` |
| 2026-12-16 | Captured the Glühwein station visual requirement: distinct from Varwick Soup Kitchen and purple-led. | `docs/2-roadmap/ROADMAP.md`, `ai_context/active_tasks.md` |
| 2026-12-16 | Captured Trivia Tent requirements: 10 earned points per game and randomized banks of at least 30 questions per difficulty level. | `docs/2-roadmap/ROADMAP.md`, `ai_context/active_tasks.md` |
| 2026-12-16 | Updated Toy Workshop with day-specific grape-color matching decks and a harder final day. | `components/party/Games.tsx`, `docs/2-roadmap/ROADMAP.md`, `ai_context/active_tasks.md` |
| 2026-12-16 | Added route-level cleanup so Christmas Market sound stops when the user exits the market. | `app/_layout.tsx`, `lib/partySound.ts` |
| 2026-12-16 | Added the sign-in grape profile card with local color choices, earned sticker controls, and live appearance caption. | `app/sign-in.tsx`, `components/GrapeCompanion.tsx`, `lib/grapeProfile.ts` |
| 2026-12-15 | Sticker book now derives one earned daily sticker per check-in day; unearned catalog items are no longer presented as owned, and placed stickers support stable daily IDs.                                                                           | `app/stickers.tsx`, `lib/stickers.ts`, `lib/stickerBook.ts`                                                                                                                                                                                         |
| 2026-11-30 | Matched the journal saved screen to the opening glass card and button.                                                                                                                                                                               | `app/(flow)/journal.tsx`                                                                                                                                                                                                                            |
| 2026-11-30 | Combined the journal outcome and similar words into one screen with a sequential reveal.                                                                                                                                                             | `components/JournalIntro.tsx`, `app/(flow)/journal.tsx`                                                                                                                                                                                             |
| 2026-11-30 | Standardized text on Roboto and bundled the weighted font files for web.                                                                                                                                                                             | `app/_layout.tsx`, `tailwind.config.js`, app screens                                                                                                                                                                                                |
| 2026-11-30 | The journal intro emotion path fades from left to right in under a second.                                                                                                                                                                           | `components/JournalIntro.tsx`, `app/(flow)/journal.tsx`                                                                                                                                                                                             |
| 2026-11-30 | Feelings wheel fades in and slices lift slightly on mouse hover. Softer fills and rounded dividers.                                                                                                                                                  | `app/(flow)/emotion/primary.tsx`, `components/FeelingsWheel.tsx`                                                                                                                                                                                    |
| 2026-07-05 | v2.0 positioning: ICP locked (busy early-career, therapy-adjacent), dual-mode capture (Quick + Deep), multi-surface roadmap (PWA → SMS → iOS → Watch), reminders framework, user-facing rename to "crystal"                                          | `docs/1-strategy/PRD.md`, `app.json`, `app/index.tsx` (wordmark + grape message)                                                                                                                                                                               |
| 2026-07-05 | Post-hiatus reboot: PostHog wired end-to-end; interview recruit copy drafted; grape generation checklist drafted; D-001 resolved (lenient)                                                                                                           | `lib/analytics.ts`, `app/_layout.tsx`, `app/(flow)/done.tsx`, `app/(flow)/journal.tsx`, `app/index.tsx`, `app/backpack.tsx`, `package.json`, `.env.example`, `docs/5-learning/pm_portfolio/recruit_copy.md`, `docs/5-learning/pm_portfolio/grape_generation_checklist.md` |
| 2026-06-12 | PM portfolio track stood up: north star metric, user interview playbook, A/B testing guide, skills tracker                                                                                                                                           | `docs/pm_portfolio/*` (4 files)                                                                                                                                                                                                                     |
| 2026-06-12 | AI Generalist extension: prompt library (`ai_prompts.md`) + constitution-style START_HERE                                                                                                                                                            | `ai_context/ai_prompts.md`, `ai_context/START_HERE.md`, `ai_context/communication_protocol.md`                                                                                                                                                      |
| 2026-06-12 | AI collaboration framework scaffolded (`ai_context/`, `.ai/`, this file)                                                                                                                                                                             | `ai_context/*`, `.ai/*`, `README.md`                                                                                                                                                                                                                |
| 2026-06-12 | Fixed infinite re-render in inventory store. Added `useEquippedSlugs` memoized hook.                                                                                                                                                                 | `store/useInventoryStore.ts`, all GrapeCompanion consumers                                                                                                                                                                                          |
| 2026-06-12 | Backpack system built (Phase 2): migration, inventory store, backpack screen, hat SVG on grape                                                                                                                                                       | `supabase/007_inventory.sql`, `store/useInventoryStore.ts`, `app/backpack.tsx`, `components/GrapeCompanion.tsx`, `lib/inventory.ts`                                                                                                                 |
| 2026-06-12 | Day-2 grape unlock + day-5 hat foreshadow + day-1 "welcome" copy + streak switched to journal-content basis                                                                                                                                          | `app/index.tsx`, `lib/history.ts`, `lib/inventory.ts`                                                                                                                                                                                               |
| 2026-06-12 | Mobile rating row fix: flex-1 share instead of fixed 44px (1-10 buttons cut off on phone)                                                                                                                                                            | `components/CheckInStep.tsx`                                                                                                                                                                                                                        |
| 2026-06-12 | Journal prompt rename: "What do you need?" → action-oriented agency prompt                                                                                                                                                                           | `app/(flow)/journal.tsx`, `app/history.tsx`                                                                                                                                                                                                         |
| 2026-06-11 | Dark mode infrastructure + dark variants across all screens                                                                                                                                                                                          | `tailwind.config.js`, `app/_layout.tsx`, `app/(flow)/_layout.tsx`, all screens                                                                                                                                                                      |
| 2026-06-11 | Default grape rendering: pleasant closed smile (was rendering as frown — SVG Y-axis flipped)                                                                                                                                                         | `components/GrapeCompanion.tsx`                                                                                                                                                                                                                     |
| 2026-06-11 | Home grape always shows default — was mirroring today's emotion which read as "creepy" to Gigi                                                                                                                                                       | `app/index.tsx`                                                                                                                                                                                                                                     |
| 2026-06-11 | Grape moved above title on home (centered) + persistent corner grape across flow                                                                                                                                                                     | `app/index.tsx`, `app/(flow)/_layout.tsx`                                                                                                                                                                                                           |
| 2026-06-10 | GitHub Actions auto-deploy + Vercel project link via env vars                                                                                                                                                                                        | `.github/workflows/deploy.yml`, `vercel.json`                                                                                                                                                                                                       |

---

## Maintenance Note

When updating this file:

- Bump **Last Updated By** and **Last Updated Date** at the top.
- Move stale "In Progress" items to "Complete" or remove them.
- Move stale "Recent Changes" items to `ai_context/session_log.md` (keep last 10 here).
- Don't grow the "Known Issues" table forever — when a row is fixed, delete it (the fix lands in commit history).
- Anything that requires a human decision belongs in **Open Decisions**, not buried in prose.
