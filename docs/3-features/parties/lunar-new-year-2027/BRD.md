# Lunar New Year 2027 BRD

2026-12-28 · Gigi Hsu

A 7-day party, Jan 30 to Feb 5, 2027, in the week before Lunar New Year, when people go home for the holiday. Built from the BRD template; filled from Gigi’s answers on Dec 28, 2026.

## 1. Crystal’s vision, and how this party serves it

**Crystal’s vision (from the PRD):** help busy young adults answer “how am I actually feeling?” in the 30 seconds they can spare, so a daily check-in grows into emotional fluency over time.

1. **Which Crystal goals?** More daily check-ins, more people coming back, and more use of patterns.
2. **How does the party bring people back to the check-in?** You need that day’s check-in to get in, every day for 7 days. A week of daily check-ins builds the habit.
3. **How do rewards connect to the sticker book, streaks and patterns?** Party stickers go in the sticker book and in red envelopes. Party days count toward streaks. A movie of your year in colors (nice to have) leads into History.
4. **What number will show it worked?** Guests keep checking in after the party and come back to History and insights, because the habit makes their patterns worth looking at.

## 2. Party vision

**This party is about a fresh start and family.** The week before Lunar New Year is when people clean house, travel home and sit down with family. The party follows that week. It speaks of New Year blessings, never luck. There is no charity.

| Part of the party | How it serves the party vision |
| --- | --- |
| Theme and setting | Going home for the new year: a village where families live, and a busy city square |
| Host | Grandma Grape, who opens the door when you get home |
| Booths | New Year customs from Chinese, Korean, Vietnamese and other cultures, with food everywhere |
| Team goal | Family dinner: everyone brings a dish to one shared table |
| Red envelopes | Blessings given to anyone, strangers too, picked up when you visit their home |
| Fresh start | Spring cleaning on day 1, and a look back at your year in colors |
| Recap movie | Envelopes, visits, family dinner and your gallery page |

## 3. Goals and measures

Every measure is a count of actions. None reads what people feel or write.

| Goal | How we measure it | Target |
| --- | --- | --- |
| More daily check-ins | Share of party guests who check in on at least 5 of the 7 party days | 80% |
| More daily check-ins | Guests who check in, and party-day check-ins in total | Count both |
| More people coming back | Share of guests who still check in during the 2 weeks after the party | Beat Christmas (set from the read-only retention query on Christmas guests) |
| More use of patterns | Share of guests who open History in the week after the party | Open |
| More use of patterns | Share of guests who open insights again after Feb 5 | Open |
| Party vision: giving | Share of guests who give at least one red envelope | 70% |
| Party vision: family | Homes visited per guest | 5 |

## 4. Dates and entry

Lunar New Year’s Eve is Fri Feb 5, 2027, and New Year’s Day is Sat Feb 6. The party runs the week before, since people are busy with the real holiday.

| Setting | Christmas 2026 | This party |
| --- | --- | --- |
| Party id | `christmas-2026` | `lunar-new-year-2027` |
| Invites go out | Dec 19 | Fri Jan 22 |
| Gallery pages open | None | Jan 22, with the invites |
| Gift swap draw | Dec 23 | None: red envelopes replace the gift swap |
| Party days | Dec 26 to 28 (3 days) | Sat Jan 30 to Fri Feb 5 (7 days) |
| Finale and recap | Dec 29 | Thu Feb 4 |
| Quiet days (no nudges) | Dec 24 and 25 | Open: Feb 6 onward? |
| Entry rule | You plus 2 friends who said yes, and a check-in that day | Anyone, no friends needed. A check-in that day, and one sticker page sent to the gallery |

**Getting in with a gallery page.** Guests send one page from their sticker book before they enter the first time. They get in right away. Gigi’s approval only decides whether the page shows in the gallery. Any page counts, even one with a single sticker, so new users can enter too.

## 5. Systems to reuse

### Platforms

Same as Christmas: `main` for the website, `sdk58` for the phone app. Test on all three (computer, phone app, phone browser) before each publish.

### Map

| Setting | Christmas 2026 | This party |
| --- | --- | --- |
| Squares | 2: Market Square, Village Green | 2: the Village and the City Square |
| Look of each square | Vrijthof in Maastricht; snowy green under Fort Sint Pieter | Village: courtyard homes, calm. City: a busy Chinese city square in the spirit of Shanghai, and a Beijing market by the water (like Shichahai) |
| Center of each square | Gift Tree; Skating Pond | Village: Grandma Grape’s house. City: the square where crowds dance tai chi |
| Moving between squares | A short walk movie | Same |
| Life on the map | Strolling grapes, the host’s walk, snow, a sleigh | Grapes in hanbok and ao dai and other New Year dress, sebae bows, food stalls filling up day by day |

### Homes and visits (new)

Every guest has a party house in the village. Strangers never see a guest’s real sticker book, so the friends-only rule for books stays.

- **Inside:** your gallery page hangs on the wall, with your decor stickers and a tray of food on display.
- **What visitors do:** pick up red envelopes left for them, leave a blessing from a list, sign the guest book.
- **Finding homes:** walk the village streets; friends’ houses sit closest to yours; a door glows when an envelope waits for you.
- **Block** works here too: a blocked person can’t visit or leave you anything.
- **Blessing list** in several languages, for example Xin nian kuai le (Chinese), Saehae bok mani badeuseyo (Korean), Chuc mung nam moi (Vietnamese).

### Booths

Same booth frame as Christmas. One new booth opens each day, mixing the two squares. Points per booth are set on paper before building (see Points).

| Booth | Square | What you do | Opens | Culture |
| --- | --- | --- | --- | --- |
| Spring cleaning | Village (your home) | Sweep out the old year to make room for the new | Day 1, Sat Jan 30 | Chinese, shared by many |
| Zodiac matching | City | Match the 12 zodiac animals; the Golden Goat card pays extra (2027 is the Year of the Goat); a hard level in Great Race order | Day 2, Sun Jan 31 | Chinese |
| Dumpling folding | Village | Fold dumplings with Grandma before the clock runs out | Day 3, Mon Feb 1 | Chinese; Korean mandu |
| Tai chi in the square | City | Follow the moves in time with the crowd | Day 4, Tue Feb 2 | Chinese |
| Yut nori | Village | Korean stick-throwing board game | Day 5, Wed Feb 3 | Korean (Seollal) |
| Banh chung wrapping | Village | Wrap the square rice cake in leaves | Day 6, Thu Feb 4 | Vietnamese (Tet) |
| Calligraphy blessings | Village | Trace a blessing character such as 福 for your door | Day 7, Fri Feb 5 | Chinese |

**Food stalls** line the City Square, one more each day, so the street fills up over the week. They bring food from other cultures that celebrate: Mongolian Tsagaan Sar (buuz), Tibetan Losar (khapse), Chinese Indonesian Imlek (kue keranjang), Taiwanese New Year, Malaysian and Singaporean yee sang, Korean tteokguk, and more.

Each booth has a card sticker; the 9-slot card stays (7 booths, family dinner and the food stalls).

### Red envelopes (replaces the gift swap)

A red envelope carries a blessing to another guest, with a sticker inside.

| Setting | This party |
| --- | --- |
| Who you can give to | Anyone at the party, friends or strangers |
| Named or open | Both: name a guest, or leave open envelopes at your home for any visitor |
| What goes inside | A party sticker or any sticker you own (not notes or milestones, same as gifting today); food stickers stay out |
| How it’s received | The guest opens it when they visit your home |
| What else is inside | A blessing picked from the list; no free text |
| How many | 3 a day (assumed; confirm) |

### Gallery (new)

| Setting | This party |
| --- | --- |
| What’s sent | Any page from your sticker book; required once to enter |
| When | From Jan 22 with the invites |
| Who approves | Gigi, each page; every approved page goes up |
| Who can see it | Party guests only |
| When it’s open | All week, pages appear as they’re approved (assumed; confirm) |
| Placard | Like a museum label: title, the author’s display name, the year, and “Stickers on sticker paper” (as in “Oil on canvas”) |
| What’s left out | Note stickers, since they hold friends’ messages |

### Family dinner (replaces the Soup Kitchen)

One shared table for all guests, ending on New Year’s Eve, Fri Feb 5, the night of the real reunion dinner.

- **Pull up a chair:** your grape sits at the table with everyone else’s.
- **Bring a dish:** a food sticker, bought with points or from the food stalls.
- **Toast:** raise a cup and share a sticker that sums up your year.
- **Grandma’s table** fills with dishes day by day. Home trays are for show and add to the feeling of plenty.

### Host and movies

| Setting | Christmas 2026 | This party |
| --- | --- | --- |
| Host | Mayor Vienka, greets with “Ahoj!” | Grandma Grape |
| Entry movie | Curtains part, the host gives a tour | Split screen: one grape ends a long day in a fluorescent-lit office; a med student clicks through Anki cards in a library. Both slow down as they tire. The clock hits the end of the day, they pack up, ride the train home, and arrive at Grandma’s house as she opens the door |
| Year in colors (nice to have) | None | A movie of your Crystal colors from the past year; you pick one color to add to the festival. Needs more design work |

### Music and sound

Same hourly schedule as Christmas, mixed by area: calm strings (guzheng, erhu) in the village, drums, gongs and crowd in the City Square. Songs to pick.

### Points and rewards

| Setting | Christmas 2026 | This party |
| --- | --- | --- |
| Pace | About 100 a game a day | Slower, to fit 7 days; numbers written on paper first, with the max a guest can earn |
| What points buy | Games, donations | Party stickers, dishes for family dinner, and home decor (decor is stickers too) |
| Out-of-points refill | 2 daily stickers for 50 points, once a day | Grandma’s envelope: a few points once a day |
| Card | 9 slots; a full card wins a prize | Same |
| Top 3 | Real sticker; admins left out | Same, by party points |

### Recap movie

Plays Thu Feb 4 with the finale: Grandma serves tangyuan, then the recap. Scenes: envelopes given and received, homes you visited and who came to yours, family dinner, and your gallery page with its placard. No lanterns.

### Seeing other guests

Activity board, Who’s been here and leaderboards stay. New: anyone can visit your party house. Others still never see feelings or check-in content.

### Emails and phone notifications

Same as Christmas: one party message a day in place of the 3 PM reminder, by phone notification if the app is installed, else email, never email to guests without an account.

## 6. New for this party

| What’s new | Which system it extends, or a new one | Why (which goal) |
| --- | --- | --- |
| Party houses and visits | New | Family; homes visited per guest |
| Red envelopes to anyone | Replaces the gift swap; builds on sticker gifting | Giving; share who give one |
| Gallery page to enter | New | Brings people into their sticker book before the party |
| Family dinner | Replaces the Soup Kitchen | Family; abundant food |
| Food stalls, one more a day | Extends booths | Reason to come back each day |
| Year-in-colors movie (nice to have) | New; ties to History | More use of patterns |
| Entry without friends | Changes the entry rule | More guests, more check-ins |

## 7. Rules that can’t change

- Players never pay or give real money.
- Party activity records actions, never feelings.
- Friends see display names, never emails, time zones or check-in content.
- Guests without an account get no emails.
- Strangers never see your real sticker book; they see your party house and your approved gallery page.
- Envelopes and blessings carry no free text.

## 8. Risks and sign-off

| Risk or assumption | What we’ll do |
| --- | --- |
| Phone updates blocked: Expo build minutes ran out at Christmas, and the GitHub Action needs the `EXPO_TOKEN` secret | Fix by early January: add the secret or a paid plan, and send a test update well before Jan 22 |
| Strangers visiting homes | Block works in homes; blessings come from a list; envelopes hold only stickers |
| Gallery review load: every guest sends a page | Guests get in right away; approval only gates the gallery; an admin queue with one-tap approve |
| Scope: two squares, 7 booths, homes, a gallery, dinner, movies | Year-in-colors movie is nice to have; build in the playbook’s phases |

- Crystal goal and party vision agreed:
- Points rules frozen:
- Games play-tested:
- Invites go out: Jan 22

## Open questions

- [ ] The finale is Thu Feb 4, but calligraphy opens and family dinner ends on Fri Feb 5. Move the finale to Feb 5, or open calligraphy earlier?
- [ ] Quiet days with no nudges: Feb 6 onward?
- [ ] Red envelopes: 3 a day each, confirm.
- [ ] Gallery open all week as pages are approved, confirm.
- [ ] Points: the numbers on paper, and the max a guest can earn.
- [ ] Return target: run the retention query on Christmas guests.
- [ ] Songs for the village and the city.
- [ ] Year-in-colors movie: design pass.
