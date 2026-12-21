# Crystal roadmap

Last updated 2026-12-21 (evening). This is the one page that says where Crystal stands and what comes next. Each line links to a GitHub issue, where the details and progress live.

**On GitHub:** [Milestones](https://github.com/ggshoo/crystal/milestones) show progress for each stage. [Open issues](https://github.com/ggshoo/crystal/issues) can be filtered by label: [Gigi's task](https://github.com/ggshoo/crystal/labels/Gigi%27s%20task), [needs a decision](https://github.com/ggshoo/crystal/labels/needs%20a%20decision), [idea](https://github.com/ggshoo/crystal/labels/idea).

## How to read this
- **Stages** run in order: Party week, App Store 1.0, Understand retention, Later. Each stage is a GitHub milestone with a date.
- **Gigi's task** means only you can do it (accounts, keys, your phone). **Needs a decision** means it waits on your yes. **Idea** means it is not agreed yet and won't be built until you say so.
- New idea? Add it to "Ideas inbox" at the bottom, or open an issue with the `idea` label. Once a week, move the good ones into a stage.

## Where things stand today

| Part | State |
|---|---|
| Daily check-in (Mind, Body, Heart, feelings wheel, journal) | Live on web and phone |
| Stickers, sticker book, packs | Live |
| Streaks and streak savers (seeds, R&R days) | Live |
| Friends, notes, leaderboard, Block and Report | Live (044 run Dec 21) |
| Sign-in | Email code or password, Sign in with Apple, Google |
| Reminder and party emails (Resend, hourly) | Live, restyled Dec 19. They now land in Gmail's Updates tab, not Promotions (seen Dec 20 and 21) |
| Phone notifications | 045 run, send-reminders deployed Dec 21. Reaches iPhones once the app has the new code |
| Feedback button | Live (038) |
| Physical sticker tracker | Live on web and phone (039, 046) |
| Christmas Sticker Party | Invites out Dec 19. Secret Santa drawn Dec 23. Opens Dec 26 to 28, finale Dec 29 |
| Analytics (PostHog) | Website sends events. Phone: check after the TestFlight update ([#8](https://github.com/ggshoo/crystal/issues/8)) |
| App Store | Build 7 in App Review since Dec 20, 9:13 PM. TestFlight is live |
| Database | Applied live through 046 |
| Website vs phone | Match, except phone-only pieces (notifications, Android, App Store settings) |

## 1. Party week (Dec 20 to 29)
Goal: a party that works on every booth, on web and phone.

| # | What | Who | State |
|---|---|---|---|
| [#6](https://github.com/ggshoo/crystal/issues/6) | Full party dry run on phone and web | Claude + Gigi | To do before Dec 26 |
| [#8](https://github.com/ggshoo/crystal/issues/8) | Confirm phone events reach PostHog | Gigi + Claude | After the TestFlight update |
| [#9](https://github.com/ggshoo/crystal/issues/9) | Is the "are you going" email in Gmail Primary? | Gigi | Gigi's own Crystal emails land in Updates. Ask a friend who got the Dec 21 email |
| Done | Migrations 034 to 046, feedback (#7), physical sticker tracker (#5, #27), party publishes (#4) | | Done Dec 19 to 21 |

## 2. App Store 1.0
Goal: Crystal: Stick With Yourself, version 1.0.0, live on the App Store.

| # | What | Who | State |
|---|---|---|---|
| Review | Apple's decision on build 7 | Apple | Waiting. Holiday reviews can take longer |
| [#13](https://github.com/ggshoo/crystal/issues/13) | Clean install test on a real iPhone | Gigi + Claude | With TestFlight |
| [#28](https://github.com/ggshoo/crystal/issues/28) | Phone notifications instead of emails | Claude | Server side done Dec 21. Reaches iPhones with the next update or build |
| Done | Apple Developer account (#10), Expo settings (#11), screenshots (#12) | Gigi | Done Dec 20 |

## 3. Understand retention (January)
Goal: know why people stop using Crystal and where they find value, then fix the biggest reason. Full plan: [docs/product/RETENTION.md](product/RETENTION.md).

| # | What | State |
|---|---|---|
| [#14](https://github.com/ggshoo/crystal/issues/14) | Run the retention queries, write up findings | Ready (queries written) |
| [#15](https://github.com/ggshoo/crystal/issues/15) | PostHog retention dashboard | To do |
| [#16](https://github.com/ggshoo/crystal/issues/16) | Ask one question after the 7th check-in | Idea, needs your yes |
| [#17](https://github.com/ggshoo/crystal/issues/17) | "We miss you" email with one-tap reasons | Idea, needs your yes |
| [#18](https://github.com/ggshoo/crystal/issues/18) | Ask why on account deletion | Idea, needs your yes |
| [#19](https://github.com/ggshoo/crystal/issues/19) | First A/B test on day-1 return | Idea, after findings |

## 4. Later
| # | What |
|---|---|
| [#20](https://github.com/ggshoo/crystal/issues/20) | Sign in with Apple and phone sign-in (1.1) |
| [#21](https://github.com/ggshoo/crystal/issues/21) | Show today's entry on home |
| [#22](https://github.com/ggshoo/crystal/issues/22) | Grape accessories you earn |
| [#23](https://github.com/ggshoo/crystal/issues/23) | Automated tests for the risky parts |
| [#24](https://github.com/ggshoo/crystal/issues/24) | Keep track of which migrations ran live |
| [#25](https://github.com/ggshoo/crystal/issues/25) | Let people download their own check-ins |
| [#29](https://github.com/ggshoo/crystal/issues/29) | Texts (SMS) for reminders (1.1) |
| [#1](https://github.com/ggshoo/crystal/issues/1) | Web app on a phone screen is cut off |
| [#2](https://github.com/ggshoo/crystal/issues/2) | Rename Krystal to Crystal in docs and scripts |

## Ideas inbox
Not planned yet. Write one line each; move the good ones into a stage or an issue.
- Home screen widget, Apple Watch, SMS check-in.
- Offline check-ins that sync later.
- Next sticker party after Christmas (Valentine's? Spring?), reusing the market.
- Christmas Market gallery: vote on friends' sticker pages.

## Done recently
- Dec 21: cleaner party screens (sdk58): new Market Square and Village Green, Elvis elves, one frame for all booths and the invitation.
- Dec 21: phone notifications for launch (045, sdk58): nudges, notes and party news go to the phone instead of email.
- Dec 20 (evening): Glühwein recipe game, Easy and Advanced (035, 037); Sticker Booth takes the 4 photos itself with a 5-second countdown and two named friends jump in; elf band inside the market square and a wider web map; physical sticker tracker (039, sdk58 only); feedback table renumbered to 038.
- Dec 19-20: every game costs 10 points; Soup Kitchen sticker gives 50 points and $1 to the Varwick Warming Center; Raclette Rush, Chocolate Fondue, Trivia deck (8 of 10 for the sticker), Toy Workshop, elf band, Sticker Craft; emails restyled; phone fixes; App Store listing.
- Dec 16-18: the Christmas Sticker Party (map, booths, Mayor Vienka, candles, points economy); streak savers; grapes on the leaderboard.
- Dec 9-16: PostHog analytics, sticker picks, R&R days, Christmas package seed.
