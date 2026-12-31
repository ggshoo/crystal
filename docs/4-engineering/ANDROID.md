# Crystal on Android

Started 2026-12-21, so an Android friend can have the app before the party opens on December 26.

## How it's shared
- An installable file (APK) built on Expo's servers. Expo gives a link; the person opens it on their Android phone and installs it. No Google account or Play Store listing is needed.
- Android asks them to allow installs from their browser the first time, because the app isn't from the Play Store.
- Same code, accounts and Supabase data as the iPhone app and the website. Someone who signs in with the same email sees their own sticker book and streak.

## Build
From `~/crystal` on `sdk58`:

`eas build --platform android --profile android`

The first build makes a signing key, which Expo keeps. Always use that key: an app signed with a different one can't install over the old one.

## Update without a new build
`CRYSTAL_ANDROID=1 eas update --channel production --platform android --environment production --message "what changed"`

Run it separately from the iPhone update (`--platform ios`, without `CRYSTAL_ANDROID`). The app picks it up the next time it is closed and opened again.

## Settings
- `app.config.js` adds the Android-only settings when `CRYSTAL_ANDROID=1`. The `android` profile in `eas.json` sets it. Keep Android settings out of `app.json`: changing it gives the iPhone app a new fingerprint, and updates stop reaching the iPhone build.
- To check: `npx expo-updates fingerprint:generate --platform ios` prints the same hash before and after an Android change.

## What's different from iPhone
- No Sign in with Apple button. Google, email and password, and the emailed code are there.
- The root layout makes room for the keyboard (`lib/androidKeyboard.ts`). iPhone does it on each screen.
- Daily reminders work, because the phone schedules them itself. Notifications sent from the server need a Firebase project, which isn't set up, so Android people keep getting emails.

## Play Store (not started)
- Needs a Google Play developer account ($25 once).
- A new personal account must run a closed test with at least 12 people for 14 days in a row before the app can be public (Google's rule, checked 2026-12-21). Internal testing has no such wait.
- The Play Store wants an AAB file, not an APK, so it needs its own build profile.
