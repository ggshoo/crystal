# Crystal: App Store launch notes

Started 2026-12-11. Things to have in place when Crystal moves from Expo Go testing to the Apple App Store.

## Sign-in (decided by Gigi, 2026-12-11)
- **Sign in with Apple.** People sign in with their Apple account.
- **Hide My Email.** Apple's private relay address must work as the account email. The app shouldn't ask for the real email afterwards.
- **Phone number.** People can sign in or sign up with a phone number and a texted code.
- Today the web app uses email sign-in through Supabase. Supabase supports both Apple and phone (SMS) sign-in, so these are additions, not a rebuild.

## To check before building
- Apple's rule: an app that offers another third-party sign-in (like Google) must also offer Sign in with Apple.
- Phone codes need an SMS provider set up in Supabase (for example Twilio), which costs per text.
- Decide how an existing email account links to an Apple or phone sign-in, so people don't end up with two accounts.
- Friends and notes show a display name, never the email or phone number.
