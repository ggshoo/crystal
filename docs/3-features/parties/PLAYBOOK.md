# Sticker party playbook

Dec 28, 2026 · @Gigi Hsu

## How to use this

Start a new party about 6 weeks out. Write its BRD first (BRD template), starting with the vision, since the vision decides the theme, booths and rewards. Then fill in the template below and work down the roadmap. The Christmas 2026 BRD tab is a worked example. The Christmas Sticker Party 2026 ran Dec 26 to 28 with a finale on Dec 29, and every item here comes from something that came up while building or running it.

The short version of what Christmas taught us:

- Lock the games and the points math before invites go out. Most late fixes were points rules (caps, per-game limits, refills).
- Plan surprises (a new booth each day, a snow day) from the start, instead of adding them during the party.
- Build the recap movie data as you build each booth. Every new booth needed a recap scene and a migration later.
- Test on a phone browser, with banners showing, before every publish.

## Party template

Fill in the right column for the next party. The middle column shows what Christmas 2026 used.

| Item | Christmas 2026 | Next party |
| --- | --- | --- |
| Party name and id | Christmas Sticker Party, `christmas-2026` |  |
| Theme and setting | European Christmas market (Vrijthof in Maastricht, a snowy village green) |  |
| Host character | Mayor Vienka (“Ahoj!”) |  |
| Invites go out | Sat Dec 19 |  |
| Secret Santa draw or swap | Wed Dec 23 |  |
| Gift wrap deadline | Sat Dec 26 |  |
| Party days | Sat Dec 26 to Mon Dec 28 (3 days) |  |
| Finale and recap movie | Tue Dec 29 |  |
| Quiet days (no nudges) | Dec 24 and 25 |  |
| Entry rule | You plus 2 friends who said yes, and a check-in that day |  |
| Squares (maps) | Market Square, Village Green |  |
| Booths open day 1 | Soup Kitchen, Gift Tree, Raclette, Glühwein, Skating, Toy Workshop, Trivia, Cathedral, Collectors’ Cabin, Craft |  |
| Surprise booths | Day 2: Sticker Booth, Secret Santa. Day 3: Fondue, Snow Day Slopes |  |
| Day 3 surprise event | Snowstorm movie, free Ski Lift Pass |  |
| Charity | Varick Warming Center, $1 per sticker or 50 points, $15 match goal |  |
| Starting points | 25 |  |
| Game price | 10 points a play |  |
| Daily game limit | First 3 plays full points, then half, up to 100 a game a day |  |
| Physical prize | Top 3 get a real sticker |  |
| Card slots | 9 |  |
| Music | Christmas song and Jingle Bells by the clock |  |

## Roadmap

Each phase ends with a check. Don’t start the next phase until it passes.

### 6 weeks out: plan

- [ ] Write the BRD and agree on the vision, then fill in the party template above
- [ ] Pick the booths, and which ones are surprises on day 2 and day 3
- [ ] Write the points math on paper: start points, price, pay per game, daily limits, max a person can earn
- [ ] Pick the charity and the match goal, and confirm you can pay it
- [ ] Decide the physical prize and how many to make
- [ ] Write the host’s lines for the entry movie, the guide and each surprise
- [ ] Check: can someone with 0 points still play? (Christmas needed a refill later)

### 4 weeks out: build

- [ ] New party row and migrations (see the build checklist)
- [ ] Map art, booth art, hosts and party stickers
- [ ] Each game, with its points rule on the server
- [ ] Each booth’s “Who’s been here” list and its recap scene
- [ ] Admin tools: launch, pretend day, replay movies, test emails
- [ ] Check: play every game on a phone browser and on the web

### 2 weeks out: invites

- [ ] Invite, RSVP, friend links and reminders
- [ ] Emails for invite, nudge, short on friends, gift swap
- [ ] Home card countdown
- [ ] Check: send yourself every test email

### 1 week out: gift swap

- [ ] Secret Santa draw date set in the party row
- [ ] Wrap deadline and reminder emails
- [ ] Check: a test pair draws, wraps and opens

### Party days

- [ ] Run the morning checklist each day
- [ ] Watch the activity board and feedback inbox
- [ ] Fix bugs on `sdk58`, publish with a yes

### Finale day

- [ ] Recap movie plays with real totals
- [ ] Top 3 shown, prize emails sent
- [ ] Host’s closing questions live

### The week after

- [ ] Ship the physical stickers
- [ ] Pay the charity and share the total
- [ ] Run the read-only retention queries
- [ ] Add what you learned to this playbook

## Build checklist

Work through these for every booth. A booth isn’t done until every box is ticked.

### Database

- [ ] New `parties` row with dates, `booth_days`, `santa_on`, `wrap_by`
- [ ] Every migration can run twice safely (`if not exists`, `create or replace`)
- [ ] Points and score rules checked on the server, never only in the app
- [ ] Each points function takes the per-guest lock, so double taps can’t pay twice
- [ ] Admins left out of top 3 and leaderboards
- [ ] Test each migration on the local Postgres copy before running it live
- [ ] Update CLAUDE.md with each migration once it’s run

### Each booth

- [ ] Opens on the right day (`booth_days`) and shows on the map (`onMap`, `SCREENS`)
- [ ] Host, one-line greeting, how-to behind the (i)
- [ ] Price on the button, your points under it
- [ ] Arrow keys work on the web, touch works on phones
- [ ] Clear message when you lose, saying why
- [ ] “Who’s been here” list and a line on the activity board
- [ ] Card sticker and any booth sticker
- [ ] Recap totals, award and scene for this booth

### Points

- [ ] Write down the max a person can earn and check it after each change
- [ ] Refill path for people who run out
- [ ] One place for the points rule text (`POINTS_RULE`), matching the server

### Art and words

- [ ] Booth art doesn’t cover another booth, tree or label on the map
- [ ] Every sticker has a name (shows in the sticker book)
- [ ] Fewest words that work: no repeated perks, no long descriptions

### Before each publish

- [ ] `npx tsc --noEmit`, iOS export on `sdk58`, web export on `main`
- [ ] Look at the screen on a phone-width browser with every banner showing
- [ ] Ask Gigi before pushing to `main`

## Launch day and each morning

### Launch day

- [ ] Press Launch on the admin page
- [ ] Open the market as a normal guest on a phone: doors, entry movie, guide, map
- [ ] Starting points landed for everyone who said yes
- [ ] Phone update sent (check Expo build minutes first; they ran out at Christmas)
- [ ] Clear your own test plays so they don’t count in the real party

### Each morning of the party

- [ ] Today’s surprise booth opens and shows on the map
- [ ] Any surprise movie plays once (replay it from admin to check)
- [ ] Migrations for today’s booths were run
- [ ] Activity board shows yesterday’s and today’s events
- [ ] Top 3 looks right (no admins)
- [ ] Read the feedback emails and fix what’s broken
- [ ] Check the charity total and the match goal banner

## Lessons from Christmas 2026

| What happened | What to do next time |
| --- | --- |
| Points rules changed 5 times during the party (shared cap, per-game limits, refill, starting points 50 to 25, no limit on the last day) | Settle the points math in the plan phase and test it with fake players |
| Belgian Frites and the first Slopes game were pulled as not fun | Play a rough version of each game a week out and cut what isn’t fun |
| The Slopes booth vanished when Frites was removed | Keep each booth’s map, page and open-day wiring in one list, and check it after removing anything |
| The snow day and Slopes were added on day 2 for day 3 | Plan each day’s surprise before launch; use the post-mortem to judge whether surprises brought people back |
| “Who’s been here”, the activity board and the charity match were added during the party | Build these with the first booth, not mid-party |
| The Mayor’s banner covered the activity board on phones | Check every screen at phone width with banners showing |
| Recap scenes and migrations were added late for new booths | Add a booth’s recap scene as part of building the booth |
| Phone updates stopped when Expo build minutes ran out | Check the build minutes before launch, or use the GitHub action |
| Admin test plays counted in the real party | Test with a separate account, or clear test rows before launch |
| Labels showed on placed stickers until hovered | Hide labels by default, show on tap |

## Ideas parking lot

Ideas to weigh for a future party. Nothing here is decided.

- Reuse the market engine for other holidays: Lunar New Year, Valentine’s, a summer fair
- A new surprise event per party, like the snowstorm (a heat wave, a parade, fireworks)
- Team goals beyond the charity match, where everyone unlocks something together
- Bring back the best games (Raclette Rush, Snow Day Slopes, Glühwein) in new skins
- Let friends play the same game together or race each other
- A “last year” sticker for people who came to Christmas 2026
