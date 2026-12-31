# Release checklist

Use this checklist for a public web release, TestFlight build, or App Store submission. Check the target column mentally or copy this document into a release issue.

## 1. Scope and version

- [ ] Confirm the release goal and target platform: web, iOS internal, TestFlight, App Store, or Android.
- [ ] Confirm all advertised features exist in the target build.
- [ ] Separate shipped behavior from roadmap/prototype behavior in release copy.
- [ ] Record migrations, environment changes, and known limitations.
- [ ] Decide whether the release is a patch, feature release, or launch candidate.

## 2. Code and dependency checks

```bash
npm install
npm run typecheck
npm run lint
git diff --check
npx expo export
```

- [ ] Review `git status --short` and `git diff`.
- [ ] Confirm no user data, `.env`, credentials, generated dumps, or debug logs are staged.
- [ ] Confirm package versions are Expo-compatible.
- [ ] Confirm the app starts from a clean install, not only from a warm Metro cache.

## 3. Backend and migrations

- [ ] Apply all required numbered migrations in Supabase.
- [ ] Verify tables, columns, functions, grants, and RLS policies.
- [ ] Confirm reminder Edge Function deployment and Vault secrets if reminders are in scope.
- [ ] Apply migration `019_feedback_submissions.sql`, deploy `send-feedback`, configure `RESEND_API_KEY`, and test delivery to `zhsu@uci.edu`.
- [ ] Confirm PostHog deletion secrets if account deletion must remove analytics identities.
- [ ] Test as a new user, a returning account, a guest, a friend, and an unrelated account.
- [ ] Confirm production database backups/restore process is understood.

## 4. Functional smoke test

- [ ] Open the app signed out and read the privacy page.
- [ ] Start as a guest and complete a check-in.
- [ ] Upgrade a guest to a real email account and confirm the same user data remains.
- [ ] Complete Deep Reflection and at least one journal prompt.
- [ ] Complete Quick Capture and confirm it is represented as the correct capture mode.
- [ ] Confirm duplicate same-day submission behavior is intentional.
- [ ] Review history and analytics.
- [ ] Earn a daily sticker; verify unearned stickers cannot be placed.
- [ ] Pick/place a sticker and reload; verify the book persists.
- [ ] If social features are in scope, test request/accept/remove, friend book sharing, notes, and challenges with two accounts.
- [ ] Open the corner feedback button as a guest and email account; submit both a question and feedback message.
- [ ] Apply `020_candle_wishes.sql`; as a guest, light a prayer or wish, confirm the candle appears, tap it, and verify only the message is visible.
- [ ] Confirm the candle RPC rejects a sixth submission within one hour and that a second session cannot query `user_id` through the client.
- [ ] If mail is in scope, verify eligibility and never use real addresses during testing.
- [ ] Sign out/in and verify state isolation.
- [ ] Use account deletion on a disposable account and verify data removal.

## 5. Visual and accessibility test

- [ ] Test a narrow phone viewport and a desktop viewport.
- [ ] Test light and dark mode.
- [ ] Check keyboard navigation and hover states on web.
- [ ] Check press/long-press alternatives on touch devices.
- [ ] Confirm text does not clip at large font sizes.
- [ ] Confirm loading, empty, error, and offline-ish states are understandable.
- [ ] Confirm the app never uses guilt/shame copy for missed streaks.

## 6. Security and privacy

- [ ] Run the checks in [`SECURITY.md`](SECURITY.md).
- [ ] Confirm public repository settings, branch protection, and GitHub Actions secrets.
- [ ] Confirm production URLs and Auth redirect URLs.
- [ ] Confirm the App Store privacy answers match actual SDKs and data fields.
- [ ] Confirm support/contact, privacy policy, and account deletion instructions are reachable without a broken route.

## 7. Web release

- [ ] Push the approved commit to the intended branch.
- [ ] Verify the GitHub workflow completes.
- [ ] Verify the Vercel deployment is the expected commit.
- [ ] Open the live URL in a private browser window.
- [ ] Hard-refresh and test the main path, auth callback, privacy page, and deep links.
- [ ] Record the deployed commit, time, and any rollback instruction.

## 8. iOS/TestFlight/App Store

- [ ] Confirm bundle identifier, app name, version, build number, icon, splash, and launch behavior.
- [ ] Create a production EAS build with production environment variables.
- [ ] Install on a physical iPhone and test a clean install plus upgrade.
- [ ] Confirm email magic-link and deep-link behavior on device.
- [ ] Complete App Store metadata: description, keywords, screenshots, support URL, privacy policy URL, age rating, and review notes.
- [ ] Complete App Store privacy nutrition labels.
- [ ] Provide account deletion from inside the app and explain it in review notes if requested.
- [ ] Check permission prompts and notification/reminder disclosures.
- [ ] Submit to TestFlight first; collect at least one real-device pass before App Store review.

## 9. Release record

Record:

- Version/build number:
- Commit SHA:
- Supabase migration through:
- Vercel/EAS build URL:
- Tester accounts/platforms:
- Known issues accepted for release:
- Rollback or hotfix plan:
