# Crystal architecture

**Status:** living document · **Last reviewed:** 2026-12-16

This document describes the code that exists today. The roadmap and PRD describe desired behavior; they are not proof that a route or backend capability is shipped.

## 1. System shape

```mermaid
flowchart LR
  Client[Expo / React Native / Web]
  Router[Expo Router screens]
  Stores[Zustand stores]
  Local[AsyncStorage and browser storage]
  SupabaseAuth[Supabase Auth]
  SupabaseDB[(Postgres + RLS)]
  RPC[Security-sensitive SQL RPCs]
  Analytics[PostHog abstraction]
  Feedback[Feedback form + Edge Function]
  Email[Reminder Edge Function / email provider]

  Client --> Router
  Router --> Stores
  Stores --> Local
  Router --> SupabaseAuth
  Router --> SupabaseDB
  Router --> RPC
  Router --> Analytics
  Router --> Feedback
  Feedback --> SupabaseDB
  Feedback --> Email
  Email --> SupabaseDB
```

There is no custom Node, Ruby, Go, Java, Python, or C++ backend in this repository. The application client is TypeScript. Server-side behavior is SQL functions, Supabase configuration, and one TypeScript Supabase Edge Function for reminders.

## 2. Runtime boundaries

### Client

The `app/` routes render UI, collect input, coordinate local state, and call domain helpers. The client contains only the Supabase URL and public anon key. It must never contain a service-role key or a PostHog personal API key.

### Local storage

AsyncStorage/browser storage is used for:

- Supabase session persistence.
- In-progress or recently used local product state where explicitly implemented.
- Sticker-book settings and placements while the remote copy is synchronized.
- Mail-seen markers and other non-sensitive convenience state.

Local storage is not a security boundary. A user who clears their browser/device storage can lose anonymous-only local state, and any data kept locally should be treated as readable by the device owner.

### Supabase

Supabase owns authentication, the relational data model, RLS, server timestamps, friend access checks, challenge completion checks, account deletion, reminder candidate selection, and the secure friend sticker-book projection.

## 3. Route map

| Route                                    | Responsibility                                                         | Access                                     |
| ---------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------ |
| `/`                                      | Home, streak, grape companion, entry points                            | Session required by root auth gate         |
| `/sign-in`                               | Email magic-link sign-in and guest entry                               | Public                                     |
| `/auth-callback`                         | Completes magic-link deep link                                         | Public callback                            |
| `/welcome`                               | First-name/profile setup in the reflection flow                        | Session                                    |
| `/check-in/mind`, `/body`, `/heart`      | Mind/body/heart scores                                                 | Session                                    |
| `/emotion/primary`, `/emotion/intensity` | Emotion and intensity choices                                          | Session                                    |
| `/done`                                  | Save/check-in confirmation and next action                             | Session                                    |
| `/journal`                               | Optional journal prompts and save                                      | Session                                    |
| `/quick-capture`                         | Quick-capture entry point; currently redirects into the available flow | Session                                    |
| `/history`                               | Previous check-ins, journal previews, streak calendar                  | Session                                    |
| `/stickers`                              | Sticker collection and sticker-book editor                             | Session                                    |
| `/backpack`                              | Compatibility redirect to the stickers experience                      | Session                                    |
| `/friends`                               | Friend requests, people, stats, challenges, shared books               | Authenticated account                      |
| `/friend/[id]`                           | A friend’s permitted sticker-book view and notes                       | Accepted friends                           |
| `/invite/[id]`                           | Friend invite acceptance flow                                          | Public entry; account required to complete |
| `/mail`                                  | Physical/shareable sticker mail requests                               | Authenticated account                      |
| `/reminders`                             | Reminder preferences                                                   | Authenticated account                      |
| `/privacy`                               | Privacy information                                                    | Public                                     |
| `/feeling/[slug]`                        | Emotion detail content                                                 | Session                                    |

Route groups in parentheses are organizational and do not appear in URLs. Root auth handling lives in `app/_layout.tsx`; the reflection flow adds its own guard in `app/(flow)/_layout.tsx`.

## 4. Reflection data flow

```mermaid
sequenceDiagram
  participant User
  participant Screen
  participant Draft as Zustand reflection store
  participant DB as Supabase Postgres
  participant Analytics as PostHog abstraction

  User->>Screen: Choose scores, emotion, intensity
  Screen->>Draft: Save draft fields in memory
  User->>Screen: Submit check-in
  Screen->>DB: Upsert daily_checkins
  DB-->>Screen: Saved row / server timestamp
  Screen->>Analytics: Track checkin_saved
  User->>Screen: Optionally fill journal prompts
  Screen->>DB: Upsert journal_entries
  Screen->>Analytics: Track journal_saved
  Screen->>Draft: Reset completed draft
```

The draft is intentionally held in Zustand until a meaningful save boundary. This prevents incomplete emotion paths and half-written journal rows from becoming durable records. Daily check-ins use a one-per-day invariant enforced by the application and cleanup migration; server-stamped timestamps are used for challenge and streak logic.

Quick Capture and Deep Reflection share the `daily_checkins` table. `capture_mode` distinguishes them, and Quick Capture may leave deep-reflection fields empty. A Quick Capture note is not a journal entry and does not satisfy the strict journal-content metric.

## 5. State ownership

| State                              | Owner                                  | Persistence                                    | Notes                                                            |
| ---------------------------------- | -------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------- |
| Auth session/user                  | `useAuthStore` + Supabase client       | Supabase/AsyncStorage                          | Anonymous sessions can be upgraded to email accounts             |
| Reflection draft                   | `useReflectionStore`                   | In memory                                      | Reset after save/account switch                                  |
| Inventory ownership/equipped items | `useInventoryStore`                    | Supabase `user_inventory` plus local hydration | Ownership is earned; equip state is user choice                  |
| Reminders                          | `useReminderStore`                     | Local state plus profile fields                | Email reminders are opt-in and account-only                      |
| Sticker book                       | `lib/stickerBook.ts` + stickers screen | AsyncStorage and `sticker_pages`               | Remote payload stores placements plus a settings sentinel object |
| Friend/social data                 | `lib/social.ts`                        | Supabase                                       | Fetch per screen; server RPCs enforce relationship boundaries    |

When selecting Zustand state, do not select a method that creates a fresh array/object on every render. Use stable selectors and memoized derived values; this previously caused an infinite render loop.

## 6. Domain modules

- `lib/emotions.ts`, `lib/plutchik.ts`, and `lib/plutchikContent.ts`: emotion catalog and educational copy.
- `lib/history.ts`: history reads and derived streak/calendar data.
- `lib/stickerBook.ts`: placements, settings, page normalization, and local persistence.
- `lib/book.ts`, `lib/stickers.ts`, `lib/stickerArt.ts`: sticker catalog, earned/daily selection rules, and art metadata.
- `lib/inventory.ts`: the reward catalog and unlock thresholds.
- `lib/social.ts`: friend, stats, sticker-page, notes, invites, and sharing operations.
- `lib/challenges.ts`: challenge participation/completion and mail eligibility.
- `lib/analytics.ts`: single event vocabulary and provider boundary.
- `lib/supabase.ts`: browser-safe Supabase client initialization.
- `lib/authLinking.ts`: email upgrade and deep-link support.

Screens should call these modules when a helper exists. This keeps server policy, fallbacks, and data normalization out of large UI files.

## 7. Sticker and reward architecture

The product has three distinct concepts:

1. **Catalog:** all known sticker IDs and art definitions.
2. **Earned inventory:** the set a user is entitled to see/use, derived from completed check-ins, streak rules, challenges, and special physical rewards.
3. **Placed art:** the stickers a user has chosen to place in their book.

An item being present in the catalog must not make it earned. The current reward code gives one eligible daily sticker per day, while special physical stickers use challenge/mail flows. Persistent grape accessories are also earned and then remain available; equipping does not award anything.

`GrapeCompanion` is a reusable SVG component. It receives emotion/face context, size, optional message, and equipped items. Keep rendering changes compatible with both home and small flow-corner surfaces.

The sign-in screen now places an inline grape profile card before the authentication content. It renders the user's current earned/equipped inventory, offers four local color choices, and captions the result as “name in color sporting sticker.” Color choice is stored in device-local AsyncStorage per user through `lib/grapeProfile.ts`; the existing earned/equipped sticker state remains backed by `user_inventory` and `useInventoryStore`.

## 8. Social access model

The friends feature is not a public social feed. Access is relationship-scoped:

- People discovery is opt-in/visibility-controlled and account-only.
- Friend requests are accepted through constrained server/table policies.
- Stats are readable for the user and accepted friends.
- Friend sticker books are returned through `friend_book(owner)`, which filters private/unshared pages on the server.
- Notes require a friend relationship; the recipient can mark a note read but cannot rewrite its sender/body.
- Guests retain their own reflection experience but cannot use social features.

If a new friend-visible field is added, do not add broad profile-row access. Prefer a narrow RPC that returns only the field and checks `auth.uid()` against the owner/friend relationship.

## 9. Analytics boundary

UI code calls named functions in `lib/analytics.ts`; it should not call a PostHog SDK directly. Analytics must never receive journal text, private sticker pages, addresses, reminder tokens, or raw sensitive emotion detail. Missing keys disable analytics without blocking the app. Account deletion also queues analytics identity deletion through the server-side deletion process when the required Vault secrets are configured.

## 10. Feedback boundary

The root layout renders a small corner `feedback` button for authenticated Supabase sessions, including anonymous guest sessions. The form accepts either feedback or a question and a message up to 4,000 characters. `lib/feedback.ts` invokes `send-feedback`; it does not know the admin address or email-provider credentials.

The Edge Function validates the session, rate-limits each user to five submissions per hour, stores the message in `feedback_submissions`, and sends an email to `zhsu@uci.edu` through Resend. If Resend is unavailable, the message remains stored and the user sees that the email is delayed. The admin email and sender are configurable through server-only secrets, with the requested admin address as the default.

## 11. St. Christmas Cathedral

`app/wish-booth.tsx` is the anonymous candle wall for St. Christmas Cathedral. A visitor writes a prayer or wish and presses `light a candle`; each saved row becomes a candle that another visitor can tap to read. The route intentionally has no friend recipient, author label, profile link, or author-facing metadata in the UI.

`lib/candleWishes.ts` calls two Supabase RPCs. `light_candle(wish)` derives ownership from `auth.uid()`, validates the message, and applies a five-candles-per-hour limit. `list_candle_wishes(limit_count)` returns only `id`, `message`, and `created_at`. RLS remains enabled on `candle_wishes`, broad table access is revoked, and the security-definer RPCs use an explicit `search_path`. This keeps ownership available for rate limits and account deletion without exposing it to the shared wall.

## 11. Build and deployment

The web app is exported from Expo and deployed to Vercel through the repository’s automation. Supabase migrations are a separate operational step. Native distribution is configured as an intended EAS path but must be treated as a distinct release target with its own credentials, bundle metadata, privacy declarations, and device testing.

Before changing dependencies, use the Expo-compatible versions in `package.json` and prefer `npx expo install` for Expo packages. Before releasing, run typecheck, lint, `git diff --check`, a production export, and a manual smoke test.

## 12. Architectural non-goals

There is no GraphQL layer, custom API server, microservice fleet, real-time collaboration channel, ML inference service, or service-role key in the client. Introduce one only when a concrete requirement cannot be solved within Expo, Supabase RPC/RLS, or the existing domain modules, and record the decision in `docs/1-strategy/DECISIONS.md`.
