# Development guide

This is the practical guide for working on Crystal locally. It assumes a macOS shell, but the commands are standard npm/Expo commands.

## 1. Prerequisites

- Node.js and npm.
- Git access to `ggshoo/crystal`.
- A Supabase project and its public URL/anon key.
- Expo Go for physical-device testing, or an iOS/Android emulator.
- Optional: a Vercel project for production web deployment and an Apple Developer account for native distribution.

Check the toolchain before debugging the app:

```bash
node --version
npm --version
npx expo --version
```

## 2. Install and configure

```bash
git clone https://github.com/ggshoo/crystal.git
cd crystal
npm install
cp .env.example .env
```

Set at least:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

PostHog is optional for local development:

```dotenv
EXPO_PUBLIC_POSTHOG_API_KEY=
EXPO_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
```

Never put a Supabase service-role key, database password, PostHog personal API key, or Vault secret in `.env` variables prefixed with `EXPO_PUBLIC_`. Expo bundles public variables into the client.

## 3. Start the app

```bash
npm start
```

Then choose a target from the Expo terminal. Direct commands:

```bash
npm run web
npm run ios
npm run android
```

For a physical phone on another network, Expo may need a tunnel:

```bash
npx expo start --tunnel
```

The web target is the fastest way to inspect route logic and desktop hover behavior. Always do at least one phone-sized test for changes to the reflection flow, sticker editor, or friend interactions.

## 4. Supabase setup

Apply migrations in numeric order using the instructions in [`../supabase/migrations/README.md`](../../supabase/migrations/README.md). The social, reward, reminder, account-deletion, and email features depend on later migrations. A UI can look healthy while a missing migration silently returns an empty result because several helpers fail soft.

After applying SQL, verify:

```sql
select count(*) from public.emotion_categories;
select count(*) from public.emotion_details;
select to_regclass('public.user_inventory');
select to_regclass('public.friendships');
select to_regclass('public.sticker_pages');
```

Use a disposable account to test RLS. Do not use another person’s journal or address as test data.

### Feedback notification deployment

The corner button depends on both the database migration and the Edge Function:

```bash
supabase db push
supabase functions deploy send-feedback
supabase secrets set RESEND_API_KEY=your-resend-key
```

The function defaults to `zhsu@uci.edu` and `Crystal <hello@crystal.gigihsu.com>`. Optional server-only overrides are `FEEDBACK_ADMIN_EMAIL`, `FEEDBACK_FROM`, and `APP_URL`. Do not prefix these with `EXPO_PUBLIC_`; they must never be bundled into the app.

After deployment, submit one test message from a disposable account and confirm the message arrives at the admin inbox. If Resend is unavailable, the submission remains in `feedback_submissions` and the UI says the email is delayed.

## 5. Verification loop

Run the narrowest relevant checks first, then the full local checks:

```bash
npm run typecheck
npm run lint
git diff --check
npx expo export
```

There is currently no automated unit/e2e suite. Manual smoke testing is therefore part of verification:

1. Sign in or start as a guest.
2. Complete a check-in and save a journal response.
3. Reload and confirm history/streak state.
4. If the change touches rewards, confirm the earned boundary and that an unearned item cannot be selected.
5. If it touches social features, test as two separate accounts and verify an unrelated account cannot read the data.
6. Test a narrow mobile viewport and a desktop viewport.

## 6. Debugging patterns

### Empty data

Check environment variables, migration order, current auth user, and RLS before changing UI code. `lib/social.ts` and several other helpers intentionally return empty data on errors to keep the app usable when optional backend features are unavailable.

### Auth redirect loops

Inspect `app/_layout.tsx`, `app/auth-callback.tsx`, and `store/useAuthStore.ts`. The root layout waits for auth initialization before routing. Magic links require the redirect URL configured in Supabase and the `crystal://` scheme for native builds.

### Frozen screen or infinite renders

Inspect Zustand selectors first. Never select a store method that allocates a new array each call. Use the stable `byId` state plus a memoized derived hook, following `useEquippedSlugs`.

### Sticker book mismatch

The sticker book has local and remote copies. Inspect `loadSettings`, `saveSettings`, `fetchBook`, and `pushPage` together. The remote `placed` JSON includes a settings sentinel (`SETTINGS_ID`) alongside placement records; friend reads are filtered through `friend_book`.

### SVG grape face looks inverted

SVG Y coordinates increase downward. For a smile, the curve’s control point must be lower than the endpoints. Check `components/GrapeCompanion.tsx` before changing face paths.

## 7. Adding a feature safely

1. Read the current state and relevant domain modules.
2. Decide whether the feature is client-only, user-owned data, friend-visible data, or server-only.
3. If data is involved, write an idempotent migration with RLS or a constrained RPC before wiring UI.
4. Put reusable rules in `lib/` or `store/`; keep screens focused on composition and interaction.
5. Add or update a decision record when the tradeoff is non-obvious.
6. Verify both success and failure/empty states.
7. Update `docs/`, `ai_context/current_state.md`, `active_tasks.md`, `handoff.md`, and `session_log.md` before ending the session.

## 8. Useful Git checks

```bash
git status --short
git diff --stat
git diff --check
git log --oneline -10
```

Do not reset or discard work you did not create. Do not push until the user explicitly asks for a push in the current session.
