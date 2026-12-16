# Crystal roadmap

**Status:** living planning document · **Last reviewed:** 2026-12-16

The codebase is further along than the original bootstrap roadmap. This document separates shipped foundations from work that still requires implementation, backend verification, product decisions, or external assets.

## Current release reality

### Implemented in code

- Expo/React Native/TypeScript app with web support.
- Supabase anonymous sessions, email magic-link upgrade, auth callback, privacy page, and account deletion.
- Deep reflection flow: welcome → mind/body/heart → emotion selection → intensity → done → optional journal.
- History, analytics summaries, streaks, dark mode, reminders settings, and a reusable grape companion.
- Earned daily sticker rules, sticker collection, sticker-book editor, page sharing controls, and friend-book viewing.
- Friends, friend codes, requests, leaderboard stats, notes, challenges, physical/shareable mail requests, and email bookkeeping.
- PostHog abstraction and event instrumentation, subject to environment configuration.

### Exists as compatibility or infrastructure, not a complete feature

- `/quick-capture` is retained for old links but currently redirects into the available flow. Historical quick-capture rows remain supported by the schema/history model.
- `/backpack` redirects to the sticker-book experience because the backpack became part of the sticker system.
- Native App Store distribution is configured as a target, but a production/TestFlight launch still needs release preparation and physical-device verification.

## Priority 0 — launch readiness

1. Verify the production Supabase project and migration history through migration `018`, including the separately located `supabase/007_inventory.sql`.
2. Run a two-account RLS/social test: own data, friend data, private sticker pages, guest restrictions, notes, challenges, and mail eligibility.
3. Complete the App Store/TestFlight checklist: identifiers, icon/splash, metadata, screenshots, privacy labels, support URL, account deletion, and review notes.
4. Run a clean install and upgrade test on a physical iPhone, then verify the production web deployment independently.
5. Add a repeatable automated test suite for the highest-risk boundaries: auth, earning, RLS/RPC access, and account deletion.

## Priority 1 — active product work

### Companion profile

Add a saved grape appearance profile with a small curated color palette and earned/equipped accessories. Show it in Friends hover/press previews and next to a friend’s sticker-book title. Store the profile server-side and expose it to accepted friends through a narrow relationship-checked RPC.

### Sticker earning clarity

Keep the rule explicit in both UI and code: every ordinary sticker is earned, a person receives one eligible daily sticker, and special physical stickers come from their own challenge/reward paths. Add missing physical challenge definitions only after the copy and earning condition are clear.

### Remaining reward art

Add bow, scarf, glasses, and crown only when each has an explicit unlock rule, catalog entry, persistence path, rendering case, and verification step. An accessory name in a planning note is not an earned item.

### Home comprehension

Add a compact “today’s entry” preview so users can find the journal content they just saved without navigating to History.

## Priority 2 — reliability and operations

- Adopt a migration ledger/CLI workflow so production schema state is auditable.
- Confirm the reminder Edge Function, Vault secrets, scheduling, unsubscribe path, and failure monitoring—or remove reminders from launch scope.
- Resolve the two known `EmotionWheel.tsx` type warnings.
- Add end-to-end coverage for web auth callbacks, account deletion, daily earning, and friend privacy.
- Verify PostHog configuration and dashboard definitions before using analytics for product decisions.
- Generate final grape image assets and complete the planned hybrid PNG/SVG rendering only after visual QA.

## Priority 3 — future surfaces

- Data export for a user’s own reflections.
- PWA/offline queue improvements.
- SMS check-in, home-screen widget, Apple Watch, and other low-friction surfaces.
- Christmas Market sticker-gallery submissions, two-page snapshots, title/author/year/art cards, voting, and award stickers. This should be a separate event workflow with immutable pre-market submissions rather than a live view of editable friend books.
- Sticker Booth/photo-strip experience: after the fourth photo, let the visitor choose whether to keep the selected props and expression on their grape/profile for the rest of that market day, or return to their normal appearance when the session ends.
- Skating pond/rink experience: restore the preferred rink visual language and make the pond interactive/playful once the intended screen or reference is available.
- Christmas Market party card rewards: add a bottom “Christmas bag” section that previews stickers earned at event locations such as the Cocoa Cabin, with copy explaining that earned stickers will also appear in the user’s Sticker Collection.
- Christmas Sticker Party craft station: add a dedicated booth where visitors assemble and make a custom sticker, with the finished sticker becoming an earned event reward and appearing in the Christmas bag and Sticker Collection.
- Vermont Cheese Melt booth: redesign the game so its objective, interaction, feedback, and reward are immediately understandable and genuinely fun; the current checkout has no implementation to tune yet.
- Chocolate Fondue booth: design and build a playful, understandable fondue game with satisfying interaction, clear progress, and an earned sticker reward tied to the Christmas bag and Sticker Collection.
- Gift Tree station: add a persistent ornament box, let each visitor place an ornament on the community tree, show only the hanger’s display name on hover, and unlock the gift after the ornament is placed.
- Varwick Soup Kitchen: add server-verified 50-point/$5 donations, optional $1 sticker donations that remove the sticker from the user’s collection, a community donation total, rotating Boxing Day manager facts for December 26–27, revised station instructions, and a once-daily post-donation stew/customer soup bowl sticker craft.
- Glühwein station: give it a visibly different layout/visual identity from the Varwick Soup Kitchen and use purple as its primary color.
- Trivia Tent: charge 10 server-verified earned points for each game, with at least 30 questions in every difficulty level and random question selection for each play.
- Toy Workshop: make the matching deck change every party day using the same grape image in different colors; increase the pair count and tighten the clock each day so the final day is hardest.
- Christmas Market audio: stop and unload the shared market sound immediately when navigation leaves the `/party` routes.

## Definition of done for a launch candidate

A launch candidate is not just a successful web build. It has:

- A known commit and migration version.
- A verified clean install and returning-account path.
- Tested privacy boundaries with at least two accounts and a guest.
- Working account deletion and aligned privacy/App Store disclosures.
- No staged secrets or user data.
- A recorded production smoke test and rollback/hotfix plan.
