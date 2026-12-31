# Crystal

Crystal is a daily emotional-reflection app. A user can make a quick capture or complete a deeper mind/body/heart reflection, choose an emotion, optionally write about it, and return later to review history, patterns, streaks, and earned stickers.

The product is built as a cross-platform Expo application with a Supabase backend. The web deployment is live at [crystal.gigihsu.com](https://crystal.gigihsu.com).

## Documentation map

Start with the document that matches the job:

| Need                                      | Document                                                         |
| ----------------------------------------- | ---------------------------------------------------------------- |
| Understand the product and current scope  | [`docs/1-strategy/PRD.md`](docs/1-strategy/PRD.md)                                     |
| Understand the code and request/data flow | [`docs/4-engineering/ARCHITECTURE.md`](docs/4-engineering/ARCHITECTURE.md)                   |
| Set up a local development environment    | [`docs/4-engineering/DEVELOPMENT.md`](docs/4-engineering/DEVELOPMENT.md)                     |
| Understand tables, migrations, and RLS    | [`docs/4-engineering/DATA_MODEL.md`](docs/4-engineering/DATA_MODEL.md)                       |
| Review privacy and security boundaries    | [`docs/4-engineering/SECURITY.md`](docs/4-engineering/SECURITY.md)                           |
| Prepare a web or App Store release        | [`docs/4-engineering/RELEASE_CHECKLIST.md`](docs/4-engineering/RELEASE_CHECKLIST.md)         |
| Apply Supabase SQL safely                 | [`supabase/migrations/README.md`](supabase/migrations/README.md) |
| See known bugs and technical debt         | [`docs/4-engineering/known_issues.md`](docs/4-engineering/known_issues.md)                   |
| See product and engineering priorities    | [`docs/2-roadmap/ROADMAP.md`](docs/2-roadmap/ROADMAP.md)                             |
| Review non-obvious technical decisions    | [`docs/1-strategy/DECISIONS.md`](docs/1-strategy/DECISIONS.md)                         |
| Onboard an AI coding agent                | [`ai_context/START_HERE.md`](ai_context/START_HERE.md)           |

## Current product surface

The current app includes:

- Anonymous try-first access plus email magic-link account upgrade.
- A deeper reflection flow; the historical `/quick-capture` route remains as a compatibility redirect, and older quick-capture records remain readable.
- Mind, body, and heart scores; Roberts-style emotion selection; Plutchik intensity selection; optional journal prompts.
- History, analytics, streaks, reminder preferences, privacy information, and account deletion.
- An earned sticker collection and sticker-book editor. Daily stickers are earned from eligible check-in days; special physical stickers are handled separately.
- Friends, friend codes, friend requests, shared sticker-book pages, notes, challenges, mailed-sticker requests, and a friends leaderboard.
- A grape companion whose face responds to the reflection context and whose persistent accessories are earned through the reward system.
- PostHog event instrumentation that fails closed when no analytics key is configured.
- A persistent feedback button for questions and product feedback, with admin email notification through a Supabase Edge Function.
- A Christmas wish cathedral where users anonymously light candles for prayers or wishes; visitors can tap a candle to read only its message.

Features in planning documents are not automatically implemented. Before describing a feature as shipped, verify the route, source code, and required Supabase migration all exist.

## Tech stack

- **Language:** TypeScript with strict checking.
- **App:** Expo SDK 54, React Native, React 19, Expo Router.
- **Web:** React Native Web and Expo web export.
- **Styling:** NativeWind 4, Tailwind CSS, project tokens in `tailwind.config.js`.
- **Client state:** Zustand stores under `store/`.
- **Local persistence:** AsyncStorage, including Supabase auth persistence and sticker-book/reward data.
- **Backend:** Supabase Auth, Postgres, SQL functions/RPCs, and Row Level Security.
- **Analytics:** `posthog-js` for web and `posthog-react-native` for native, behind `lib/analytics.ts`.
- **Email operations:** Supabase Edge Function code under `supabase/functions/send-reminders/` plus database functions and Vault secrets.
- **Deployment:** GitHub Actions to Vercel for web; EAS is the intended path for native distribution.

## Quick start

Requirements:

- Node.js compatible with Expo SDK 54.
- npm.
- A Supabase project, or access to the project configured for Crystal.
- Expo Go for device testing, or a browser for web testing.

```bash
cd /path/to/crystal
npm install
cp .env.example .env
npm run web
```

Fill `.env` before using any server-backed feature:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
EXPO_PUBLIC_POSTHOG_API_KEY=
EXPO_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
```

Other useful commands:

```bash
npm start                 # Expo dev server
npm run web               # Expo web target
npm run ios               # iOS simulator, if configured
npm run android           # Android emulator, if configured
npm run typecheck         # TypeScript verification
npm run lint              # Expo ESLint configuration
npx expo export           # Production web export
```

If the app opens but server-backed features are empty, check the environment variables and whether the migrations have been applied. See [`docs/4-engineering/DEVELOPMENT.md`](docs/4-engineering/DEVELOPMENT.md) for the full setup and troubleshooting path.

## Repository layout

```text
app/                 Expo Router screens and route layouts
components/          Shared visual components and interaction primitives
lib/                 Supabase access, domain logic, analytics, stickers, history
store/               Zustand stores for auth, reflection, reminders, and inventory
supabase/            Numbered SQL migrations and Edge Function source
docs/                Human-facing product, engineering, security, and release docs
ai_context/          Persistent AI-agent project memory and handoff protocol
assets/              App icons, splash assets, and visual source material
```

## Deployment

Pushing to `main` triggers the repository's configured GitHub/Vercel deployment path. Do not assume a successful Git push means a successful production deployment: verify the GitHub workflow, Vercel build, and live smoke test separately.

Before pushing, run:

```bash
npm run typecheck
npm run lint
git diff --check
git status --short
```

Database migrations are not deployed by a web build. Apply them in Supabase first, in order, and record the migration in the release notes. Do not commit `.env`, service-role keys, PostHog personal API keys, Supabase Vault secrets, or user data.

See [`docs/4-engineering/RELEASE_CHECKLIST.md`](docs/4-engineering/RELEASE_CHECKLIST.md) before a public or App Store release.

## Working agreement

- Read `ai_context/START_HERE.md`, `ai_context/current_state.md`, `ai_context/handoff.md`, and `ai_context/active_tasks.md` before making a change.
- Keep user-owned data protected by RLS and expose sensitive friend data through narrowly scoped RPCs.
- Use the existing domain modules instead of duplicating Supabase queries in screens.
- Preserve the lowercase, gentle product voice.
- Make the smallest reversible change that satisfies the request.
- Update project memory and relevant documentation when behavior, schema, or release status changes.

## License

MIT
