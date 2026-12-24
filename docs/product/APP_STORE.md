# Crystal: App Store launch notes

Started 2026-12-11. Things to have in place when Crystal moves from Expo Go testing to the Apple App Store.

## Sign-in (decided by Gigi, 2026-12-11)
- **Sign in with Apple.** People sign in with their Apple account.
- **Hide My Email.** Apple's private relay address must work as the account email. The app shouldn't ask for the real email afterwards.
- **Phone number.** People can sign in or sign up with a phone number and a texted code.
- Today the web app uses email sign-in through Supabase. Supabase supports both Apple and phone (SMS) sign-in, so these are additions, not a rebuild.

## Sign-in as built (2026-12-21, on sdk58)
- The sign-in screen offers Sign in with Apple (iPhone only), Continue with Google, email and password, and "Email me a code" (also the forgot-password path). Code is in `app/sign-in.tsx` and `lib/socialAuth.ts`.
- Accounts made with a code, Apple or Google have no password. With the password box empty, the main button says "Email me a code" (2026-12-21), so code-only users are never stuck. Right after a code sign-in, if the account has no password (`user_metadata.has_password`), the screen offers to add one ("Not now" skips). Signed in, "Set a password" / "Change password" is on the account screen.
- Google is another company's login, so Sign in with Apple must stay on the iPhone screen (Apple rule 4.8).
- This adds native code (`expo-apple-authentication`, `usesAppleSignIn` in `app.json`), so it needs a new `eas build`. An EAS Update alone won't add it.
- A guest keeps their entries with every way in (2026-12-21): email adds the email to the guest account, and Apple or Google are linked to it (`linkIdentity`). If that email, Apple or Google account already has a Crystal account, the person signs into that one and the guest's entries stay behind. Apple and Google linking needs "Allow manual linking" on in Supabase (Authentication → Sign In / Providers). While it's off, Apple and Google start a new account for guests, as before.
- Phone number sign-in is not built yet (needs a paid SMS service).
- Setup in Supabase (Authentication → Sign In / Providers):
  - Email: password sign-in is on by default. "Confirm email" on means a new password account gets a code first.
  - Apple: turn on, and put `com.gigihsu.crystal,host.exp.Exponent` in Client IDs (the second is for Expo Go). No secret key is needed for the iPhone sign-in.
  - Google: turn on with a Web client ID and secret from Google Cloud (APIs & Services → Credentials, "Web application", redirect URI `https://mtnallsztrulbrmbvbpf.supabase.co/auth/v1/callback`).
  - URL Configuration → Redirect URLs: add `exp://**` to test Google in Expo Go. `crystal://auth-callback` and the website are already there.
- Hide My Email: Apple relay addresses only receive mail from domains registered in the Apple Developer account (Certificates, IDs & Profiles → Services → Sign in with Apple for Email Communication). Done 2026-12-21: `crystal.gigihsu.com`, `send.crystal.gigihsu.com` and `hello@crystal.gigihsu.com` are registered. Only `send.` passes Apple's SPF check (it is Resend's return path). The other two show a red SPF mark because `crystal.gigihsu.com` is a CNAME to Vercel and can't hold an SPF record; mail still carries DKIM for `crystal.gigihsu.com`. Google sign-in (2026-12-21): Google Cloud project "Crystal", web client "Crystal Supabase", published to production.

## To check before building
- Apple's rule: an app that offers another third-party sign-in (like Google) must also offer Sign in with Apple.
- Phone codes need an SMS provider set up in Supabase (for example Twilio), which costs per text.
- Decide how an existing email account links to an Apple or phone sign-in, so people don't end up with two accounts.
- Friends and notes show a display name, never the email or phone number.

## Version 1.0 plan (2026-12-19)
- Ship with email sign-in (a typed code, or the link) and "try it without an account". Sign in with Apple and phone sign-in move to 1.1. Apple only requires Sign in with Apple when an app offers another company's login.
- App name "Crystal", version 1.0.0, bundle id `com.gigihsu.crystal`. The icon is 1024 x 1024 with no transparency.
- `crystal://auth-callback` is in Supabase's redirect list, so the sign-in link opens the installed app. Typing the code works too.
- The App Store build is made on Expo's servers and can't see the Mac's `.env`. They are added (2026-12-20): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_POSTHOG_API_KEY` and `EXPO_PUBLIC_POSTHOG_HOST` are in the production and preview environments of @ggshoo/crystal on expo.dev. If a key in `.env` changes, change it there too.
- Soup Kitchen wording: players give points and stickers, never money, and the copy says Crystal adds the dollars.

## Build and submit (set up 2026-12-20)
- Expo project: @ggshoo/crystal (https://expo.dev/accounts/ggshoo/projects/crystal). The id is in `app.json` under `extra.eas.projectId`.
- `eas.json` production builds take the build number from Expo's servers and add 1 each time, so `buildNumber` in `app.json` is ignored.
- `react-native-worklets` is installed because Reanimated needs it outside Expo Go.
- **EAS Update (added 2026-12-21):** `expo-updates` is in the app, so JS and asset changes reach the installed app without a new build. After a change is checked in Expo Go, run `eas update --channel production --platform ios --environment production --message "what changed"`. The app picks it up the next time it is closed and opened again. Once Crystal is live on the App Store, this reaches every user, not only TestFlight. A new build (and Apple review for the store) is only needed for a new native package, an `app.json` change, or a new app version. Updates only reach builds with the same native fingerprint (iOS runtime policy `fingerprint`). Use `--platform ios`: an Android run can add an Android runtimeVersion to `app.json`, which changes the iOS fingerprint so the update reaches no build. Put `app.json` back if that happens. Build 1 (Dec 20) was made before this, so it can't get updates.
- Steps, from `~/crystal` on `sdk58`:
  1. `eas build --platform ios --profile production`. Sign in to Apple when it asks and let EAS make the certificate and profile. About 20 minutes.
  2. `eas submit --platform ios --latest`. It makes the app in App Store Connect if it isn't there and uploads the build. Apple then processes it for 10 to 30 minutes.
  3. Install it from TestFlight on the phone and try sign-in, a check-in and the party screen.
  4. In App Store Connect, fill in the listing, App Privacy and age rating from this file, add screenshots (6.9 inch iPhone, 1320 x 2868), pick the build, and submit for review.

## App Store Connect status (2026-12-21)
- App id 6850008644. Listing, 10 screenshots (6.3 inch, 1206 x 2622), build 5, copyright, review notes, sign-in not required, price Free, all 175 countries.
- Age rating came out 13+ (alcohol references from the Glühwein Station and Vineyard pack, contests from the party). Not sold in Afghanistan or Morocco because of the alcohol answer.
- Content rights: yes, third-party content with rights (Pixabay party audio, see `assets/audio/party/CREDITS.md`).
- App Privacy: 7 data types filled in, none used for tracking. Gigi publishes them (it's an attestation).
- Safety for App Review (2026-12-21): a friend's page has Unfriend, Block and Report. Block (`044_blocks`) ends the friendship and hides both people from each other's search, requests and notes. Report emails Gigi through `send-feedback`. Incoming requests also have Block.
- Updates use `runtimeVersion: fingerprint`, so an update only reaches builds with the same native code. Build 5 can't get updates made after Sign in with Apple was added.
- Submitted for review 2026-12-20 9:13 PM CST with build 7 (Report, Block, password sign-in). China mainland removed from availability (needs a security assessment and AIGC filing). Declared not a regulated medical device.
- Demo account for App Review: `review@crystal.gigihsu.com` (display name "Apple Review", hidden from search), friends with Gigi and Becky, password set by Gigi and stored in App Store Connect only. Leave it out of retention numbers.

## Store listing (in `store.config.json`; send with `eas metadata:push`)
- **Name:** Crystal: Stick With Yourself ("Crystal" alone was taken; Gigi picked this 2026-12-21)
- **Subtitle (30):** A daily check-in for your mood
- **Category:** Health & Fitness. Second: Lifestyle.
- **Keywords (100):** mood,journal,feelings,check-in,emotions,diary,stickers,streak,reflection,self-care,friends,gratitude
- **Privacy policy URL:** https://crystal.gigihsu.com/privacy
- **Support URL:** https://crystal.gigihsu.com/privacy (it has the contact email)
- **Promotional text:** We believe that with clarity about your emotions, you bring your best self every day.

**Description:**

We believe that with clarity about your emotions, you bring your best self every day.

Crystal is a small daily check-in. Rate your mind, body and heart, pick what you feel on the feelings wheel, and write a line if you want to. It takes a minute.

Each check-in earns a sticker for your sticker book. Decorate pages, unlock sticker packs, and keep your streak going. Miss a day? Streak savers keep it safe.

Add friends to see their sticker books, send notes, and cheer each other on. Friends see your name and the pages you share. They never see your feelings or what you write.

Look back on your week and month to see patterns in how you feel.

Finish a real-sticker challenge and we'll mail you a sticker you can hold.

Crystal is not a medical app and doesn't give medical advice.

## Phone notifications for 1.0 (decided 2026-12-21)
Reminders, friend notes and party news come as phone notifications instead of emails once someone allows them (NOTIFICATIONS.md). Before `eas build`: run migration 045, deploy send-reminders, run `eas init`, and say yes to the Push Notifications key on the first build. Texts wait for 1.1.

## Review notes (paste into "Notes" for App Review)
You can use the whole app without an account. On the first screen, tap "or try it without an account" at the bottom.

You can sign in with Apple, Google, or an email and password. To make a test account, tap "New here? Create an account", enter any email you can read and a password, then type the code we email you.

The Christmas Sticker Party is a seasonal event. It is closed until December 26, so its screen says "The doors aren't open yet." The Soup Kitchen booth uses in-game points and stickers only. Users never pay or donate money in the app.

There are no purchases, ads or tracking.

## App Privacy answers (App Store Connect → App Privacy)
Tracking: **No.** Nothing is shared with data brokers or used for ads.

Data collected (all **linked to the user**, none used for tracking):
- **Contact info → Email address:** app functionality (sign-in, reminder emails).
- **Contact info → Physical address:** app functionality, only when someone claims a mailed sticker.
- **Contact info → Name:** app functionality (display name that friends see).
- **Health & fitness → Health:** app functionality. The mood check-ins (mind, body, heart, feelings) are the closest fit. Declaring them here is the safe choice.
- **User content → Other user content:** app functionality (journal lines, notes to friends, sticker pages, feedback messages).
- **Identifiers → User ID:** analytics and app functionality (PostHog gets the account id, never feelings or writing).
- **Usage data → Product interaction:** analytics (which screens and features are used).

Not collected: location, contacts, photos, payment info, browsing history, diagnostics.

## Age rating answers
- Violence, mature themes, gambling, drugs, horror: **None.**
- Messaging between users: **Yes** (notes between friends only, no strangers).
- User-generated content: **Yes**, limited to friends.
- Unrestricted web access: **No.**
- Medical or treatment info: **No.** Crystal is a mood check-in, not a medical app.
Apple works out the age from these answers.

## TestFlight public link (2026-12-21)
- External group "Friends", build 7, link https://testflight.apple.com/join/2qqS1xMf, limit 50 testers. Build 7 was sent to Beta App Review on Dec 21; the link works once it's approved. New builds must be added to the group by hand.
- Test Information (description, feedback email, review contact, demo sign-in) is filled in under TestFlight > Test Information.


## Phone updates without a terminal (2026-12-24)
`.eas/workflows/phone-update.yml` runs `eas update` (channel production, iOS, production environment) on Expo's servers every time something is pushed to `sdk58`. The GitHub repo ggshoo/crystal was linked to the project on expo.dev on 2026-12-24 (Project settings > GitHub; the Expo GitHub app is installed on Gigi's account). After that, TestFlight users get each sdk58 push the next time they open Crystal twice; nobody has to run the command on a Mac. Running it by hand still works.
