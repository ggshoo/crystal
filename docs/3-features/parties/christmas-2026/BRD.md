# Christmas Sticker Party 2026 BRD

The first party, written up after the fact as a worked example of the template.

## Crystal’s vision, and how the party serves it

**Crystal’s vision (from the PRD):** help busy young adults answer “how am I actually feeling?” in the 30 seconds they can spare, so a daily check-in grows into emotional fluency over time.

Gigi’s goal for the party was more engagement: bring people back to check in with their emotions, give them a reason to, and get them interested in Patterns. Stickers are there to drive engagement too. This table was written after the party; the goal wasn’t tied to features before building (see the post-mortem).

| Crystal’s goal | How the Christmas party relates to it | What to watch |
| --- | --- | --- |
| A daily check-in habit | The market door opens only after you check in that day | Does the party bring check-ins up, or do people skip the check-in and leave? |
| A small reward for showing up | Party stickers land in the same sticker book as daily stickers | Do party stickers crowd out the daily sticker? |
| Friends who cheer each other on | Entry needs 2 friends who said yes; Secret Santa ends with a thank-you note | Does the 2-friend rule keep people out? |
| Privacy for feelings | Friends and other guests see names and actions, never feelings or check-in content | Every new booth and list must keep this |
| Short, calm sessions | Each game is about a minute | Do games pull time away from the check-in? |

## Party vision

**This party is about giving.** Guests give to friends, to people in need and to the whole market, and leave feeling part of something warm.

| Part of the party | How it served giving |
| --- | --- |
| Theme and setting | A European Christmas market, the classic place to buy gifts and share warm drinks |
| Host | Mayor Vienka welcomes everyone and rallies the town around the donor match |
| Entry rule | You get in by bringing 2 friends, so the first gift is an invite |
| Varick Soup Kitchen | Give a sticker or 50 points and Crystal gives $1 to the Varick Warming Center in New Haven |
| Donor match | A generous donor matches the town if it raises $15 together |
| Secret Santa | Wrap a sticker for a friend, open theirs, send a thank-you note |
| Prize giving | Give your prize to a friend and get a surprise back |
| St. Christmas Cathedral | Light a candle with a wish for someone |
| Who gave lists | Soup Kitchen donors, Collectors’ Cabin buyers and booth visitors are named, so giving is seen |
| Recap movie | Opens with dollars raised and candles lit, before anyone’s score |

**What we left out:** anything that let players pay or give real money. Crystal pays the charity; players give points and stickers.

## Audience and scope

- **Invited:** everyone with a Crystal account. Guests without an account were asked to save one first.
- **Entry:** you plus 2 friends who said yes, and a check-in that day.
- **Dates:** invites Dec 19, Secret Santa draw Dec 23, party Dec 26 to 28, finale Dec 29.
- **Out:** Belgian Frites and the first Slopes game, cut on Dec 26 because they weren’t fun.

## Requirements as built

| ID | Requirement | Serves | Priority |
| --- | --- | --- | --- |
| R1 | Give a sticker or points at Varick; Crystal donates $1 each | Giving to people in need | Must |
| R2 | Secret Santa draw, wrap, open and thank-you note | Giving to friends | Must |
| R3 | Entry needs 2 friends who said yes | Giving an invite | Must |
| R4 | $15 donor match with Mayor Vienka’s banner | Giving as a town | Should |
| R5 | Named lists of who gave and who visited each booth | Giving is seen | Should |
| R6 | Give your prize to a friend | Giving to friends | Could |
| R7 | Games that earn points to give | Something to give | Must |
| R8 | A new surprise each day (Sticker Booth, Fondue, Snow Day Slopes) | Reason to come back | Should |
| R9 | Recap movie leads with what the town gave | Celebrates the vision | Must |

## Platforms: web, phone app, and web on a phone

The party had to work in three places, and each one needed its own setup and testing. They share code, but they are built from two branches and behave differently.

|  | Website on a computer | Phone app | Website on a phone |
| --- | --- | --- | --- |
| Where | crystal.gigihsu.com | iPhone app (TestFlight, then the App Store) | crystal.gigihsu.com in Safari or Chrome |
| Built from | `main` branch, Expo SDK 54 | `sdk58` branch, Expo SDK 58 | `main` branch, same as the website |
| How updates go out | Vercel deploys about 2 minutes after a push | EAS Update over the air; needs Expo build minutes | Same as the website |
| Map | Wider square (up to 1040 wide), bigger booths and hosts | Square fills the screen, slim top bar | The square fits the phone; other screens, like the sticker book, keep the website layout unless the phone layout is on (?phone=1) |
| Controls | Mouse, hover for names, arrow keys in games | Touch, haptics, swipe | Touch, but on website code paths |
| Sound | Starts on the first click | Plays even with the ring switch on silent | Starts on the first tap |
| Problems found during the party | None known | Updates stopped when build minutes ran out | A banner covered the activity board; the sticker book is clunky because the phone app’s sticker book never reached the website |

![Mockup of the party on a computer, in the phone app and on a phone browser](images/platforms-mockup.png)

**For the next party:** decide up front which of the three is the main one, and test every screen on all three before each publish. The phone layout for the website exists but is off by default.

## Booths

Two squares, 15 booths. Every booth has a grape host, one line of greeting, and the how-to behind an (i).

**Market Square** (website on a computer, Dec 28):

![Market Square with booths around the Gift Tree, the elf band and Mayor Vienka's donor match banner](images/market-square.jpg)

**Village Green** (website on a computer, Dec 28), with Snow Day Slopes and the mountain at the back:

![Village Green with the Skating Pond in the middle and booths on the ring](images/village-green.jpg)

| Booth | Square | What you do | Opens | Points |
| --- | --- | --- | --- | --- |
| Varick Soup Kitchen | Market Square | Give a sticker or 50 points; Crystal gives $1 | Day 1 | +50 for a sticker |
| Gift Tree | Market Square | Hang an ornament, open your gift | Day 1 |  |
| Secret Santa | Market Square | Open your gift, send a thank-you | Day 2 |  |
| Collectors’ Cabin | Market Square | Buy collectible ornament stickers | Day 1 | Costs points |
| Vermont Raclette | Market Square | Raclette Rush: fill orders in a minute | Day 1 | 10 to play |
| Glühwein Station | Market Square | Recipe test, 3 levels | Day 1 (Level 3 on day 3) | +30 a level |
| Fondue Fountain | Market Square | Build a fondue stick sticker | Day 3 |  |
| Toy Workshop | Village Green | Ornament Match memory game | Day 1 | 10 to play |
| Trivia Tent | Village Green | 10 questions, Easy or Hard | Day 1 | 10 to play |
| Skating Pond | Village Green | Rink Run | Day 1 | 10 to play |
| Sticker Craft | Village Green | Make your own sticker | Day 1 |  |
| Sticker Booth | Village Green | 4-photo strip with props | Day 2 |  |
| St. Christmas Cathedral | Village Green | Light a candle with a wish | Day 1 |  |
| Community Center | Village Green | Start here; fill your card for a prize | Day 1 |  |
| Snow Day Slopes | Village Green | Ski a green, blue or black run | Day 3 | 10 to play; free with the Lift Pass |

Belgian Frites was built for day 2 and cut on day 1.

Inside a booth: the host and booth on the night sky, then a cream sheet with one line and one main button.

![Varick Soup Kitchen booth: host, greeting, stickers to give and the Give button](images/soup-kitchen.jpg)

![Snow Day Slopes booth: green, blue and black run buttons with trail signs](images/slopes.jpg)

## Music and sound

- **Crowd:** market crowd and kids loop the whole time (`lib/partySound.ts`).
- **Songs by the clock:** each hour, a Christmas song plays from :00 to :29, only the crowd from :30 to :44, and Jingle Bells from :45 to :59. A song starts from the top when its slot begins.
- **Elf band:** one elf on day 1, two on day 2, three on day 3. They bop while music plays; tap the band to turn music off or on.
- **Cathedral:** music drops to very faint and the crowd goes quiet.
- **Controls:** a speaker button on the squares. Browsers need a first tap before any sound plays.
- **Phone app:** plays with the ring switch on silent and mixes with other audio.

## Experience

- **Story arc:** invites and friend links (Dec 19), Secret Santa draw (Dec 23), three market days (Dec 26 to 28), finale and recap movie (Dec 29).
- **Host:** Mayor Vienka, who greets everyone with “Ahoj!”, gives the tour, strolls the square and announces the donor match.
- **Places:** Market Square (the Vrijthof in Maastricht) and Village Green (snowy, under Fort Sint Pieter).
- **Day 2 surprise:** Sticker Booth photo strips and Secret Santa opening.
- **Day 3 surprise:** a snowstorm movie, a free Ski Lift Pass, Snow Day Slopes, Fondue Fountain and Glühwein Level 3.
- **Finale:** recap movie leading with dollars raised, then top 3 with awards and the Mayor’s closing questions.

The day 3 snowstorm movie playing over Market Square:

![Snow falling over Market Square during the snow day movie](images/snow-day.jpg)

## Economy and rewards

- 25 starting points; each game costs 10 to play.
- Per game, per day: first 3 plays pay full points, then half, up to 100. Snow Day Slopes has no limit on day 3.
- Glühwein pays 30 per level, 3 levels, outside the game limit.
- Out of points: give 2 daily stickers at Varick for 50 points, once a day.
- Varick: a sticker or 50 points becomes $1 from Crystal. Players never pay.
- Top 3 by game points (admins left out) win a real sticker.

## Rules that can’t change

- Players never pay or give real money; Crystal pays the charity.
- Friends see display names, never emails, time zones or check-in content.
- Guests without an account get no emails and can’t enter.
- Block and Report work on every friend page.

## Results

Fill in after the finale on Dec 29 from the recap totals and the retention queries.

| Goal | Result |
| --- | --- |
| Dollars raised for the Varick Warming Center |  |
| Donor match reached ($15) |  |
| Secret Santa gifts opened |  |
| Guests who entered the market |  |
| Guests who came on 2 or more days |  |
| New friends made during invite weeks |  |
| Candles lit |  |
