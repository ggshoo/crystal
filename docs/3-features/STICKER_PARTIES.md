# Sticker Parties

Built 2026-12-16. Full design notes: "crystal/STICKER_PARTIES.md" in the Build project.

## The first party
The Christmas Sticker Party: invites Sat Dec 19, wrap by Wed Dec 23, party Sat Dec 26 to Mon Dec 28, finale Tue Dec 29. Surprise booths: Sticker Booth and Secret Santa open day 2 (Sunday), Fondue Fountain day 3 (Monday). Every other booth, Trivia Tent included, is open all 3 days (`parties.booth_days`, migration 023).

## Admin
- `profiles.is_admin` (set by hand in SQL). Admins see the Admin button on the account page (`app/admin.tsx`).
- Nobody else sees a party until an admin presses Launch (`parties.launched_at`).
- "Pretend it's another day" is per device (AsyncStorage) and admin-only. Server checks let admins play any day.
- "Send me test emails" posts `{ party_test: true }` to `send-reminders`; the function checks the caller is an admin.

## Screens
- Home card: `components/party/PartyHomeCard.tsx` (quiet on Dec 24 and 25).
- `app/party/invite.tsx` (who's going, 2-friend rule, RSVP, wish, Secret Santa, share a link), `forward.tsx` (invite or remind friends, share a link), `wrap.tsx`.
- `app/party/index.tsx`: doors (said yes, 2 friends, checked in today), entry movie, the Mayor's guide (gives card and map), the two plazas. Each plaza is a winding market lane (`components/party/PlazaMap.tsx`) with a booth at every bend, trees, lamps and string lights.
- `app/party/b/[booth].tsx` → `components/party/Booths.tsx` and `Games.tsx`.
- `card.tsx`, `prize.tsx`, `finale.tsx` (party recap, top 3 with awards, then the Mayor's 4 questions and a share button), `promo.tsx`.
- Your grape: `app/profile.tsx`, `components/WearingGrape.tsx`, `lib/grape.ts`. A "Dress up your grape" home card (`components/GrapeNewsCard.tsx`) shows Dec 16 and 17, 2026 to people who haven't set a grape; closing it hides it on that device.

## Data (migrations 021 to 039)
`parties`, `party_guests`, `party_invites`, `party_santa`, `party_events`, `party_scores`, `party_points` (ledger), `party_card`, `party_mayor` (admins only), `party_plays` (paid plays, 032), `party_donations`, `party_ornaments`, `party_soup_crafts`. Candle wishes are `party_events` rows (the old `020_candle_wishes.sql` table was never run). Scores, points, card stickers and trades go through server functions. Leaderboards and standings show first names only.

## Stickers
Party stickers are `party:christmas-2026:<slug>` (art in `lib/partyArt.ts`, made from the mockups by `/tmp/gen/export_art.py`). The Santa gift moves through `sticker_gifts` when opened.

## Emails
`send-reminders` sends at most one party email a day in place of the 3 PM reminder: invite (Dec 19), a friend invited or reminded you (any day, once per invite or reminder), nudge (Dec 21, not RSVP'd, friends going), Secret Santa (from Dec 23, once 2 friends say yes), not enough friends yet (Dec 21, 23, 26 and 27, said yes but fewer than 2 friends going), doors open (Dec 26, not checked in), last day (Dec 28). None on Dec 24 or 25.

## Privacy
The Mayor's answers are stored in Supabase for admins only, never in PostHog. Party events hold actions, never feelings.

## Countdown and fanfare (2026-12-16)
- From the invite date, the home party card shows "🎄 N days to go" and the invitation shows the same under the dates. Once someone says yes (2026-12-22), the big card turns into a slim bar: "Doors open Dec 26" over a live countdown ("3d 14h 22m", ticking each minute), with "Invite 1 friend ›" while they still need friends. A Secret Santa to wrap still gets the full card. The invitation card itself is a little smaller.
- The Mayor is Mayor Vienka; she greets people with "Ahoj!". In the entry movie she says: "Ahoj! I'm Mayor Vienka and I'm so excited to welcome you to the first Christmas Sticker Party. The party will last for 3 days, Saturday to Monday. Let me give you a tour!"
- On party day 1, the first time someone opens Crystal, a fanfare plays: confetti, fireworks and the Mayor's "The Christmas Sticker Party is open!" (`components/party/PartyFanfare.tsx`). Once per person per device. Admins can replay it from the admin page.
- Walking into the map plays an opening scene: dark curtains part from the middle with a seam of gold light and "Now entering Market Square", the map pulls back like a camera, then booths pop in from the middle of the lane outward.
- Every open booth has its own small loop on the map (from the prototype): steam at Soup, Glühwein and Cheese; chimney smoke and a warm glow at Collectors' Cabin; bubbles at Fondue; twinkling lights at the Gift Tree; a hopping sleigh and toy shop; a gliding skater at the Pond; a candle glow at Christmas Wish; a waving flag at the Community Center and Trivia Tent; a camera flash at the Sticker Booth.
- Things pass by on the map: little grapes stroll down the lane, a sleigh flies over now and then, and snow drifts down.
- Inside every booth, the booth itself is shown big (with its animation) and its grape host stands in front, then the host's line.

## Map and grapes (2026-12-16)
- Each plaza is a round market square, a little uneven, with string lights and lamps on the ring. Market Square has the Gift Tree in the middle. Village Green has the Skating Pond in the middle; the Community Center (a white New England town hall) sits on the ring and the Toy Workshop is a red barn.
- Four party grapes stroll the ring in Christmas clothes (Santa hat, scarf, antlers). Two wear skates and glide; one carries a gift.
- A worn sticker now sits on the lower middle of the grape, below the face. (2026-12-28, Gigi) It's drawn at 60% of the grape's width, twice the old 30%, so it's easy to see; the "Your grape" preview shows the same size. It can now go all the way up to the top of the grape (it used to stop 30% down); it still can't sit on the eyes, cheeks or mouth. Grapes saved at the old cheek spot move there, and the "Your grape" editor won't place a sticker over the eyes, cheeks or mouth.
- No check-in today, no market. The market door and every booth page (even opened by a direct link) send people to check in first. Admins skip this for testing.
- Market sound (`lib/partySound.ts`): the crowd and kids loop the whole time. Each hour by the phone's clock, the Christmas song (gr0za) plays :00 to :29, nothing but the crowd :30 to :44, and Jingle Bells :45 to :59. A song starts from the top when its slot begins. In the St. Christmas Cathedral the music drops to very faint (0.05) and the crowd and kids go silent.
- Phones (2026-12-19): the music plays even with the iPhone ring switch on silent, and mixes with other audio. The 🔊 button turns it off.
- Moving around (2026-12-16): switching squares plays a short walk down a snowy New England street with your own grape, then the new square pops in. Tapping an open booth, your grape walks over from the square's entrance before you go in. Mayor Vienka strolls along the front of the ring about every 50 seconds and says "Ahoj!".
- Sound starts on the first tap anywhere in the market (browsers and phones need a tap), so return visits get music too.
- St. Christmas Cathedral candle stand (2026-12-16, `components/party/CandleStand.tsx`): a black iron votive stand like in a Catholic church, three stepped shelves of 10 red glass cups (30 per stand). You write a wish, tap "Place your candle", then tap an empty cup; a candle appears there and lights. The spot is saved in the candle event (`data.spot`). Candles with no spot, or two on the same spot, fill the first free cups, oldest first. When a stand is full, the next stand opens (arrows switch stands). Tap a lit candle to read its anonymous wish.
- Booth pages (2026-12-17): the booth's picture is the page's background, big and near the top. A short gap above the sign lets the top of the booth peek out, and the dark wash starts clear at the top and deepens lower down (with its animations), and it stays put while the page scrolls. Cards on booth pages are a little see-through (`GlassCards` in `components/party/ui.tsx`) so the booth shows through. The top is the market sign, then the host, small, with their speech bubble beside them, then the activity right away, so nobody has to scroll to reach it.
- Vermont Raclette (2026-12-17, `components/party/Raclette.tsx`) replaced the Vermont Cheese Melt. Fill as many orders as you can in one minute. Three dishes: raclette on potatoes (potatoes, raclette), raclette on baguette (baguette, raclette) and raclette flammkuchen (flatbread, cured meat and apple jam in either order, raclette). Base first, raclette last, and the wheel has to melt again (1.3 s) before the next scrape. A wrong tap just shows a hint. It still saves as the `cheese` game, so the score is orders filled and points are now 3 per order, capped at 60 per run. The card slot is now "Raclette" (sticker id `golden-melt` kept so earned cards still work), with new raclette art for the booth and the sticker.
- Vermont Raclette, Overcooked style (2026-12-17): a kitchen seen from above with nine stations (crates for potatoes, baguette, flatbread, cured meat and apple jam; the raclette heater; the bin, the plate and the serve hatch). Your own grape, in a chef's hat, runs to each station you tap. Order tickets slide in along a rail (up to 4, a new one about every 6.5 s), each with a timer bar going green to yellow to red (22 s for potatoes or baguette, 32 s for flammkuchen); one that runs out counts as missed. Serving a finished plate at the hatch fills the oldest matching ticket. A plate nobody ordered goes in the bin. Score is still orders served.
- The raclette game is called Raclette Rush (2026-12-17). The booth is still Vermont Raclette.
- Raclette Rush shows your plate big at the top, above the orders (2026-12-19): what is on it, what to add next, and "Ready! Tap to serve." Tapping it serves, like the hatch.
- On the web, arrow keys walk your grape one station at a time (the station it stands on gets a gold outline) and Space or Enter works that station (2026-12-19). Clicking still works.
- Raclette Rush scoring (2026-12-19): each order is 10 points; serving a wrong or unfinished plate costs 10 points, flashes the kitchen red and shows "−10". The plate shows only at the top; the hatch takes two cells of the bottom row. The sticker needs 10 net orders in one run (100 points), checked on the server by migration 031 (`best >= 10`). The server still pays 3 market points a net order, up to 60.
- Raclette Rush look (2026-12-19): the raclette station is a cut half wheel under the heater with a scraper. Melting: pale cheese, grey scraper, bar filling, "Melting…". Ready: gold bubbling cheese, the scraper glows and wiggles, "Scrape now!". A tap sweeps the scraper. Scraping too soon still works but puts raw cheese on the plate; serving a raw plate is a wrong order (−10), so bin it. The grape waits on the right of the Serve hatch so the bell stays in view.

## Market point economy (2026-12-17)

Belgian Frites and Snow Day Slopes were taken off the market on 2026-12-26 (not fun). Their code stays, but `onMap` in `lib/party.ts` keeps them closed, off the home card's new booths line, and without a booth page.

Points are a shared market currency. Each game costs 10 to play. Per game, per day in your time zone (migration 056, 2026-12-26): your first 3 plays pay full points, later plays pay half, and each game pays up to 100 points a day. Glühwein level points are separate. (Before 056: every game together paid at most 120 points in any 24 hours, and nothing on screen said so.)

- Skating Pond: 1 point per 25 rink score, up to 60 points per run; the 300-point card threshold is still unchanged.
- Toy Workshop (2026-12-20, migration 034): every day has a 60-second clock; day 1 has 8 pairs, day 2 has 10, the final day 12. A finished match earns 20 points plus 1 for every 2 seconds left, so 20 to 49 points (after the 10-point fee, +10 to +39). An unfinished match earns nothing. The 12 grape colors are picked to look clearly different; the old final-day deck had two dark blues that looked the same, so four grapes seemed to match but only paired up two by two.
- Raclette Rush: the market pays 3 ⭐ points per net order served, up to 60 a run (`raclettePerOrder` in `lib/partyEconomy.ts`, `party_submit_score` on the server). The 10 a order and −10 a wrong plate inside the game are "🧀 kitchen pts". They only decide the sticker (10 net orders) and never reach your market points.
- Trivia Tent: 10 points to enter; easy answers pay 5 points and hard answers pay 10 points, for every right answer. A game is 10 questions, and 8 right earns the Trivia Star. The shared 120-point cap still limits a day's total.
- Varick Soup Kitchen: 50 points become a $1 donation from Crystal (was $5 until 2026-12-19, migration 030). The Varick Warming Center is real and Gigi pays these amounts. Players give points and stickers, never money.
- Collectors' Cabin (was Cocoa Cabin until 2026-12-21): six characters to collect, each a sticker of a Christmas ornament with snowflakes, and its name on the ribbon. You tap a character, pick one of six set colors (peach, navy, sky, dusty pink, mint, butter; each sets the ball, cap and ribbon), then trade. The color is saved as a `cabin_color` party event just before the trade and is part of the sticker id (`party:christmas-2026:cabin-cane:sky`), so it can't change later. Odd Octopus 30 points, Ignanimous Igloo 50, Singing Star 75, Lethargic Llama 100, Mayor Vienka 130, Elvis Elf 165. Drawn in `lib/cabinArt.ts`. The slugs in the database are still the old stickers' (cane, mitten, skatestar, globe, deer, bear), so no migration was needed. On the square the label is just "Cabin".
- Booth managers are grapes drawn in `PARTY_HOST` (`lib/partyArt.ts`). Secret Santa's is Santa with a full white beard, coat and belt. The Collectors' Cabin's is a collector with a bowler hat, magnifying glass and an ornament (both 2026-12-21).
- Migration 028 (applied 2026-12-17) holds these rules. It was first written as 027 and renamed because 027 was already the donations repair. Every function that adds or spends points takes the same per-guest lock as donations, and a unique index keeps each Collectors' Cabin sticker to one per guest.

## Varick Soup Kitchen donations (2026-12-17)
- Migration 024 had never been run, so the donation, trivia entry and ornament functions were missing ("Could not find the function ... in the schema cache"). 024 and then 027 were run on 2026-12-17. Run them in that order on any new database.
- 027 replaces 024's donation pieces. Rules: one points donation per guest per party (50 points to $5, taken from the server points ledger); one $1 sticker donation per guest per market day after migration 029, with each earned sticker eligible only once; one customer soup bowl a market day after any donation; the party card's soup slot needs a bowl.
- Daily sticker ids are `daily:YYYY-MM-DD` or `daily:YYYY-MM-DD:N` (a picked design). Donations are keyed on the day (`party_donations.sticker_day`), so a day can't be donated twice under different ids. `owns_daily` checks for a check-in on that day in any time zone and that the day wasn't donated. A sticker given to a friend or wrapped for Secret Santa can't be donated.
- Donations take a per-guest lock and have unique indexes, so double taps and parallel requests can't donate twice or overspend.
- Guests read only their own donations; the community total comes from `party_community_donations`. The Soup Kitchen loads everything from `party_soup_state`.
- Server errors are short codes (`not_enough_points`, `already_donated_points`, `sticker_not_owned`, ...) and `donationError` in `lib/party.ts` turns them into plain words. Raw Supabase errors never show.
- A donated sticker leaves the sticker book (tray and pages), the Secret Santa wrap list, the grape sticker picker and the Soup Kitchen list.

## Pay to play (2026-12-19, migration 032)
- Every game costs 10 points to play: Skating, Ornament Match, Raclette Rush and Trivia. The server records each paid play (`party_plays`); a score only counts against an unused paid play of the same game from the last 2 hours, used once.
- Giving a sticker at the Varick Soup Kitchen gives the guest 50 points, and Crystal gives $1 to the Varick Warming Center. Still one sticker a day. Giving 50 points once still adds another $1.
- Out-of-points refill (2026-12-20, migration 042): with fewer than 10 points, a guest can give 2 daily stickers at the Soup Kitchen for 50 points, once a market day, on top of the one-sticker daily gift. Points only: the rows are `sticker` donations with `refill = true` and `amount_cents = 0`, so the Varick total and Gigi's cost don't change. The card shows only after today's daily gift is used. Server function `party_refill_points`; ledger reason `donation:refill:<day>,<day>`.
- First visit: after Mayor Vienka's guide, everyone lands at the Community Center. Its "Start here" card points to the Soup Kitchen. The guide has a "Start at the Soup Kitchen" page.
- Each game's start button says "· 10 points" and shows your points. With fewer than 10, it says how many you need and links to the Soup Kitchen.

## Fondue Fountain (2026-12-19, migration 033; called Chocolate Fondue until 2026-12-21)
- Build a stick like the craft table: pick up to 3 treats (marshmallow, strawberry, cheesecake cube, pretzel, banana, brownie bite, pineapple, gingerbread), in order from the top, then a dip (milk chocolate, strawberry or white chocolate). One stick per guest per market day, enforced by `party_make_fondue` and the `party_fondue_day_once` index.
- Each stick is its own sticker. The sticker id carries the recipe: `party:christmas-2026:fondue-stick:<item>.<item>~<dip>~<day>`, drawn by `lib/fondue.ts`. The first stick also fills the party card's fondue slot.
- Wording (2026-12-19): the booth, Community Center card, game fee note and Mayor guide say you can give a sticker every day and that Crystal gives $1 of real money to the Varick Warming Center in New Haven, CT.

## Trivia Tent deck (2026-12-19)
- 50 questions per level (`lib/partyTriviaBank.ts`). Each game is 10 questions (`lib/triviaDeck.ts`): ones you haven't seen yet, then the deck starts over once all 50 are used. Seen questions are kept on the device, per account and level. Answers are shuffled every game (before, the right answer was always first on Hard).
- Four Hard questions that were wrong or unclear were replaced (the O Come, All Ye Faithful composer, the "not stated" suit color, the Saturnalia evergreen, and the Jingle Bells Thanksgiving claim). Only add new questions to the end of a list.
- 5 or 10 points a right answer.
- Trivia Star sticker: 8 of 10 right in one game, either level (was 5; migration 036, 2026-12-20). The client check is `TRIVIA_STICKER_AT` in `lib/triviaDeck.ts`.

## Market look and fewer words (2026-12-20)
- Elf band (`components/party/ElfBand.tsx`): three elves (drum, fiddle, horn). On the map they stand in the market square itself, top left (2026-12-20); in booths they sit in the top left corner. While market music plays they play along with floating notes and a bubble says "playing Jingle Bells…" or "playing Christmas music…". With no music (:30 to :44, or sound off) they stand still and the bubble hides. In booths on wide screens they sit in the window's corner; on phones, above the back button.
- Wide web screens (900+ wide) get a wider, shorter market square, up to 1040 wide, with bigger booths (2026-12-20). `lib/partySound.ts` tells listeners which song is on (`onMusic`).
- Mayor Vienka on the map stops to talk on each stroll. 7 visits in 10 she suggests an open booth whose card slot you haven't filled ("Earn points at the Toy Workshop!"); otherwise, or with a full card, "Ahoj!".
- She only suggests what you can do right now (2026-12-20): Secret Santa only with an unopened gift there, games only with enough points (10, or 5 for Glühwein, which she skips once both levels are passed), the Soup Kitchen only if you haven't given a sticker today (or to make the bowl after giving). Out of points, she points you to the Soup Kitchen.
- Booth hosts are 3 times bigger on the web (216 instead of 72) and a little bigger on phones (96).
- Every booth that pays points shows a gold "⭐ how to earn" line at the top (`POINTS_RULE` in `components/party/PlayFee.tsx`: Skating, Raclette, Toy Workshop, Trivia, Soup Kitchen). Its (i) shows the cost and the 120-a-day cap. When a game's scoring changes, change its line there. Raclette's in-game counter is now "🧀 kitchen pts" so it isn't mixed up with market ⭐ points.
- Fewer words: a host's line shows its first sentence and the rest is behind an (i) (`Info` in `components/party/ui.tsx`, tap to open, hover on the web). Longer how-tos on the Gift Tree, Soup Kitchen, Community Center, Skating and Raclette moved behind (i) buttons.

## Christmas Sticker Craft (2026-12-20)
- Eight base stickers, the same every day, in the sticker book's cute style (`lib/craftBases.ts`): chili afro hot dog, K-pop mic, Christmas bee, turtle costume baby, bag salad, kimchi running shoe, horse-hippo, grizzly in a big tee. They replace the old emoji bases that changed by day.
- Undo steps back one change (a stroke, a base pick, or Clear). Still one sticker a market day. On phones, drawing no longer scrolls the page: the canvas holds the touch and page scroll is off until the finger lifts (`usePageScroll` in `components/party/ui.tsx`). The button says "Save sticker craft".
- Add-ons (2026-12-20): 10 small stickers (`CRAFT_ACCESSORIES` in `lib/craftBases.ts`: Santa hat, bow, shades, heart, star, crown, snowflake, candy cane, music note, sparkles). Tap one, then tap the canvas to stamp it. Up to 12 per sticker. Undo and Clear include them. They are saved with the sticker as `extras`.
- Tools sit in three tabs under the canvas (🧸 Sticker, 🎀 Add-ons, ✏️ Draw), one tray at a time, with Undo and Clear right under the canvas. On phones the page scroll turns off the moment a finger touches the canvas (native prop first, like the sticker book). On the web, a tap's spot is measured from the canvas box, because taps over the base art used to land in the wrong place.
- Draw opens its own screen with no page scroll at all (2026-12-21), because the scroll lock alone still let the page move on phones. "✓ Done" goes back. On the main screen the canvas only takes taps for add-ons. On the web the canvas sets `touch-action: none` so phone browsers never scroll under the pen. The iPhone swipe-back gesture is off while that screen is open, so a left-to-right stroke doesn't leave the booth.
- Host: a little Korean boy with wavy, skater-style hair, a striped tee and a marker (`lib/craftHost.ts`, used by `Host` in `components/party/ui.tsx` since partyArt is generated).

## Glühwein Station recipe game (2026-12-20, migration 035)
- The manager wants an apprentice who can make classic German Glühwein (`components/party/Gluhwein.tsx`, `lib/gluhwein.ts`). Each try costs 5 points. You get 1 minute to tap ingredients into the pot (tap again to take one out), then the manager sips and answers. At 0 seconds the manager tastes whatever is in the pot.
- Who passed (2026-12-27, migration 060): under the Play button, a board lists everyone who passed Level 1 (Apprentices) and Level 2 (Masters), in the order they passed, with how many tries it took, plus how many people have tried. First names only; guests without an account are left out.
- The table, shuffled each try: dry red wine, sugar, water, orange peel and juice, cinnamon stick, cloves, star anise (the recipe), plus glue, Cabernet Sauvignon, grapefruit, red grapes, blackberries and cantaloupe. Hover (web) or press and hold (phone) shows the amount, like "1 tbsp sugar".
- The server checks the recipe (`party_taste_gluhwein`). Right: +30 points, once per level, outside the 120-a-day game cap, and the level shows as passed. Wrong: the manager says why and the pot flashes red, then "Try again". Cabernet or grapefruit: too bitter. Blackberries: seeds. Cantaloupe: too watery. Glue or red grapes: "zat tastes very strange". Several at once are joined in one line. "Something iz missing" only shows when nothing wrong went in.
- Two levels, no medium (Becky, 2026-12-20). Advanced (migration 037) opens after Easy is passed: the same 7 ingredients, each with 3 amounts to pick from (shuffled each try). The app sends `ingredient=amount` and the server checks it. Wrong amounts get their own lines: too weak or too strong (wine), not sweet enough or too sweet (sugar), too watery (water), too much orange, too spicy (cinnamon, cloves, star anise), needs more spice (1 clove). Advanced also pays 30 points once. After both, the booth shows "Glühwein master ✓".
- Clinking mugs with a friend stays below the game and still fills the card's Prost Mug slot.


## Sticker Booth photo strip (2026-12-20)
- Tap Start once and the 4 photos take themselves, each after its own 5-second countdown, with a white camera flash over the booth as each one is taken. Change props (up to 2) and face during a countdown to pose for that photo.
- Props show as the prop alone (`PropArt` in `WearingGrape.tsx`), not on a grape. Props: Santa hat, white beard (sits below the blush), Merry Christmas sign (held up behind the grape and leaning outward, so it never covers a face; the friend on the left holds it to the left), round glasses, reindeer headband, red nose. Tapping a third prop swaps out the one put on first. The gold chain is retired (`old: true`) but still shows in older strips.
- Faces are mostly happy: Happy, Excited, Cheeky (tongue out), Flirty (wink), Sweet, Surprised, Nervous, Grumpy. Friends only get the happy ones. Pensive and Silly are retired but still show in older strips.
- The strip fills in beside your grape as you go. After photo 4, two friends jump into every photo with random props and faces, then the strip is saved and the Sticker Booth sticker (id `snapshot`) is earned. Then they pick "Keep the look and Photo" or "Just the Photo". Friends at the party go first, then any other friend, then the party guest grapes Holly and Jingle so there are always two. The booth says who jumped in, and the strip is stamped "with Ana & Ben" (names are saved in the strip).
- party_events.data must stay under 2,000 bytes, so a strip is saved packed (`packPhotoStrip`): each grape's look once, then only props and face per photo. About 1,150 bytes with two friends. Older full-frame strips still read.
- The earned message shows your real strip, not the generic sticker art. How it works is hidden behind an (i) button.

## Party card diary and a bigger map (2026-12-20)
- The "Just now" friend feed under the map is gone.
- The party card has "What you did", grouped by day (newest open, tap a day to open it): games with net points (the 10 to play and what you won on one line), Soup Kitchen gifts, Collectors' Cabin trades, card stickers, candles, fondue sticks and sticker strips. Built from your own `party_points`, `party_card` and `party_events` rows (`lib/partyActivity.ts`).
- Phones: the map's top is one slim row (back, day and square name, sound, ⭐ points, 🎟 card). The square goes nearly edge to edge and as tall as the screen allows, and the square switch buttons sit on the bottom of the map.
- Each square has its own look (2026-12-20, option A): Market Square is warm cobblestones with red, gold and green bunting; Village Green is a lawn with snowy hills behind and a white picket fence in front (`squareLook` in `components/party/PlazaMap.tsx`).
- The host talks you through each booth (2026-12-20): the bubble shows the host's line one sentence at a time, then the how-to-play steps (`HOW_TO` in `components/party/BoothShell.tsx`). Tap (or click) the bubble for the next line; a small "Tap for more ▸ 2/6" pill shows where you are, and the last line starts it over.
- Phones (2026-12-20): the elf band sits higher, at the edge of the sky, clear of the Toy Workshop, and its bubble shows for 6 seconds, then hides for 14.
- Raclette Rush rebalance (2026-12-20): the market pays 2 ⭐ points a net order, up to 30 a run (migration 040; was 3 and 60). The in-game "kitchen pts" are gone: the top shows orders served and the ⭐ points so far, a wrong plate is −1 order, and the leaderboard counts orders. The cheese takes 4 s to melt again after each scrape (was 1.3 s), so you prep the next plate while it melts; tapping early says "Still melting" and nothing goes on the plate (no more raw cheese). The host's bubble walks through the steps in order. Ticket names shrink on phones so "Flammkuchen" fits.
- Short buttons (2026-12-20): game buttons say "Play" and "Play again" (Trivia: "Easy" and "Hard"); the cost line under them reads "Costs 10 points. You have N." Other booths: "Hang it", "Give sticker", "Give 50 points", "Make 🍲", "Dip it! 🍫", "Start 📸", "Taste 🍷", "Prost! 🍷".

## Trivia Tent words (2026-12-20)
- The host says "Welcome", then "Pick Easy or Hard" and "Get 8 of 10 right for the Trivia Star!". Points per answer are only on the gold points line, and the cost only under the buttons. One small line under the buttons gives the sticker rule and the timers. The separate "What you can earn" card is gone.
- Once a level is picked, the questions take the whole screen: no host, sign or leaderboard. "✕ Quit" ends the game early and counts the right answers so far. The result shows at the top when you come back. Details players don't need (questions per game, no repeats) are gone from the screen and the (i).

## Recap movie (2026-12-20, migration 041)
- From Dec 29 the finale opens with a recap movie (`components/party/Recap.tsx`, data in `lib/partyRecap.ts`). Scenes play by themselves, 9 seconds each, with story bars at the top. Tap to go on; "Skip to the leaderboard" jumps ahead. "Watch the movie again" starts from the recap.
- Scenes: doors (Mayor Vienka), the whole market (guests, dollars to the Varick Warming Center, games played, candles, card stickers, strips and fondue sticks, counting up), your party (days you came, your party stickers, best game, Soup Kitchen gifts), prayers and wishes, notes to you. Then the top 3 leaderboard, now with awards: Most generous, Raclette chef, Skating star, Toy Workshop whiz, Trivia champ (first names only).
- Privacy: market totals have no names. Wishes are the same candles the cathedral already shows you (your own plus friends'), anonymous; your own is marked "Yours". Candle counts are totals only, so nobody is linked to a wish. Notes are only ones written to you during the party (Secret Santa note, friend notes, notes on sticker gifts), and only you see them.
- Scenes with nothing to show are skipped. If `party_recap` fails, the market scene and awards are skipped and the rest still plays. Migration 041 was run 2026-12-20.
- Admins can see it early with "Pretend it's another day" set to Dec 29.

## Three people, invite links, Secret Santa on Dec 23 (2026-12-20, migration 043)
- Entry is now 3 people: you plus 2 friends who said yes (`FRIENDS_NEEDED` in `lib/party.ts` and in `send-reminders`). The doors, the friend bar, the home card and the emails all use it.
- Secret Santa is drawn from `parties.santa_on` (Wed, Dec 23), in the guest's own time zone. Before then `party_my_santa` returns nothing, even for pairings made earlier; admins can always draw. Guests can save their wish any time after saying yes. Wrapping now runs to `wrap_by` = Sat, Dec 26 (the booth still opens Sun, Dec 27).
- Share a link (`lib/share.ts`): the phone opens the share sheet (Messages, Mail, any app); the web uses the browser's share sheet when there is one and copies the text otherwise. The link is the friend invite link (`/invite/<id>`); after they become friends, that page offers "See the party invitation" while a party is on. The Friends page has a Share button too.
- Remind: on Invite friends, a friend you already invited shows "Invited · remind". Sending again calls `party_remind`, once a day per friend. Each new invite or reminder sends that friend one email ("Ana wants you at the party"), tracked by `party_invites.emailed_at`.
- Short on friends: the invitation shows "One more friend and you're in", the home card says the same (also during the party), and emails go out on Dec 21, 23, 26 and 27.

## Cleaner party screens (2026-12-21, sdk58)
Becky asked for less wording, no pills, bigger type and more of the screen used. This section wins where older ones above disagree (the elf trio, the market sign, the host's bubble, the points pill, the lawn).
- **Squares** (`components/party/PlazaMap.tsx`, art and booth positions in `lib/partyScene.ts`): the picture fills the screen. On top there is only a back arrow and the party card ticket ("2/9"). Market Square and Village Green are two words in a bar under the picture. Booth names are plain text with short names (`BOOTH_SHORT` in `lib/party.ts`); a closed booth is faded and just says its day. Inside a booth the title is the full name (`BOOTH_NAME`).
- **Market Square** is the Vrijthof in Maastricht: gabled houses, the basilica, the red tower, big round cobbles, bunting, parasol tables. **Village Green** is snowy, under Fort Sint Pieter with a grape flag, Christmas trees, a snowman and a white fence.
- Everything is drawn in units where a phone is 390 wide. Short phones and wide web screens show more square on the sides.
- **Elvis elves** (`components/party/ElfBand.tsx`): on a small stage, top left on the ground. One on day 1, two on day 2, three on day 3. They bop while music plays and stand still when it's off. Tap the band to turn the music off or on. There is also a speaker button at the top right of the squares, next to the party card (`SoundButton` in `app/party/index.tsx`), because nobody would guess the band is a switch. Both turn off the crowd as well, also at :30 to :44 when no song plays.
- The Skating Pond's card sticker is a pair of skates called Ice Skates (id is still `skate-star`).
- **Booths and the invitation** share one frame (`components/party/Sheet.tsx`): the picture on the night sky, then a cream sheet with a title, one line and one main button. How to play, points rules and small print are behind the (i). `BoothShell` takes `playing`: during a game the picture and title go away so the game gets the screen.
- Play buttons say the price ("Play for 10 points"). Your points sit under them, and also on the party card page. Your best and the top player show as two lines; "All scores" opens the full list.
- Soup Kitchen: "Give 50 points for $1 more" shows once you've given today's sticker, or if you have none to give.
- Everything on the ice in Rink Run is drawn in the sticker style (`lib/rinkArt.ts`), not emojis: a kid, a couple, a dancer, a clown and a dog, a barrier, a lost skate, and pretzels and fries to grab.
- The rink is drawn taller on tall phones, but the game underneath is the same, so scores stay fair.
- The "?" feedback button is hidden on the squares and in the booths, where it covered buttons.

## Easier to get in (2026-12-21)
- With fewer than 2 friends going, the door explains the rule and offers "Text a friend the link", "Invite or remind friends" and a list of people on Crystal to add (`components/party/AddPeople.tsx`). The invite page has the same list. Someone has to accept before you can invite them.
- Guests can't go to the party, so their home card says "Save an account to come to the party" while a party is on (not Dec 24 or 25).
- The Soup Kitchen picks your sticker for you when you have only one to give.
- The Mayor's guide mentions the Secret Santa gift only on days that booth is open.

## Party recap, redone (2026-12-21)
- Never called a movie. The home card after the party says "Relive the Christmas Sticker Party", "Walk down memory lane, then see who won." and "Replay the party". The closed market says "Relive the party". The thank-you page says "Replay the party recap".
- Each scene is presented by a booth manager with a speech bubble: Mayor Vienka opens, the Community Center (guests, games, card stickers), Soup Kitchen (dollars and gifts, plus yours), Vermont Raclette, Skating Pond, Trivia Tent and Toy Workshop (the champ and your best), Sticker Booth (strips and yours), Fondue Fountain (sticks and yours), Gift Tree (your days and stickers), St. Christmas Cathedral (candles and wishes), Santa (notes to you), then Mayor Vienka leads into the leaderboard. Up to 13 scenes, 8 seconds each; scenes with nothing to show are skipped.
- Music: the finale plays the Christmas song the whole way through (`setRecapMusic` in `lib/partySound.ts`, not by the clock), with a faint crowd. The cathedral scene goes quiet. A 🔊 button turns it off. Leaving the finale stops it.
- Tap the left third to go back a scene (on the first scene it starts over), anywhere else to go on.
- The Mayor's questions are shorter: "How was it?", "Favorite booth?", "Next party?", "Any ideas?" (optional), and one Send button. The thank-you page is "Thank you! See you at the next party." with "Share Crystal with friends" (the same invite as the Friends page) first.

- Party day fixes (2026-12-26): newcomers who haven't given a sticker yet (and have under 10 points) see a gold "Start at the Soup Kitchen" banner on the market with a Go button, and a bouncing START HERE sign over the Soup Kitchen booth; after the Mayor's guide the first visit goes straight to the Soup Kitchen. The market's top bar shows your points (tap for the Soup Kitchen). Booth hosts talk again: above each booth's game, the host says what the booth is (Glühwein, raclette and fondue explained for people who don't know them) and the first how-to lines; the rest stays behind the (i). Raclette Rush gives its sticker at 5 orders in one run (was 10; migration 047).
- Welcome points (2026-12-26, migration 048): Mayor Vienka gives every guest 50 points the first time they open the market while the party is open (`party_welcome_points`, once per guest, reason 'welcome'), with a toast. Nobody has to give a sticker to start; the Soup Kitchen is now where you get more points. The guide's points page says so, and after the guide you stay on the market.
- The Mayor's guide is a storybook (2026-12-26, Gigi approved the mockup): 8 pages, each with a picture that matches its words, in this order (Gigi, 2026-12-26): why we party, Boxing Day 25 points, party card, games, fun and prizes, Soup Kitchen to $1 to the Varick Warming Center, ways we build community (hopes and prayers at the Cathedral, Secret Santa gift exchange), map, come back any time. The app's own fonts (no serif, 2026-12-26), "Page N of 8". Read it again any time from the Community Center's "Read the Mayor's guide" button. Lighting candles is gone from the copy; it's hopes and prayers at St. Christmas Cathedral now.
- Village Green (2026-12-26, Gigi): a mountain ski-town look with at most two of each: two snowy spruce at the sides, two handmade lopsided snowmen (one at the side, one in the corner) and two skiers (one standing at the side, one walking across the far hill). The inner ring and the elf band's stage stay clear. Phones only get the walker and the corner snowman (no room at the sides).
- Activity board (2026-12-26, migration 053, Gigi's rules): see-through bubbles on the right of the market. The first visit each day the latest 5 float in and fade after 8 seconds; then it's a tiny pale "Today" tab that floats them again; something new pops in as one bubble for 5 seconds. Today only (viewer's day), at most 2 per person, no scrolling back. All guests, first names, actions only (game wins, Glühwein apprentice and master, giving to Varick, candles, photo strips, opening a Secret Santa gift): never a candle's words, which sticker, or who sent a gift. Times as 2m, 1h. Opt out in your profile: "Show my party activity" (`profiles.party_activity`).
- Top 3 board (2026-12-26, migration 052): a "Top 3" card at the Community Center with the top 3 by points won in games (first names, same rules as the prize), your place, and how many points you need to reach the top 3.
- Glühwein result (2026-12-26): a big verdict above the master's words ("You're hired!", "You passed the master's test!" or "Not quite yet" with a hint to change the pot). The Prost Mug "you got a sticker" card now sits inside the clink-mugs section and clears when a game starts, so it never looks like a game prize.
- Glühwein lore (2026-12-26): the old maker has made the market's Glühwein for fifty winters and needs an apprentice to keep the old taste alive. Title line: "Wanted: an apprentice to keep the old recipe alive." Passing Easy makes you his apprentice; Advanced is the master's test.
- Every-day giving reminders (2026-12-26): the market's Soup Kitchen tip, the Soup Kitchen host and title line, and the guide's Soup Kitchen page all say you can give a sticker every day.
- Host bubble (2026-12-26): tap through the lines (▸, then ✓ on the last); the last tap hides the bubble. Tap the host to hear it all again.
- Booth hosts are bigger and talk in a speech bubble beside them in the picture (2026-12-26): their hello, or their first tip; the rest is under (i). No second small host in the page. Same on web and phones.
- Soup Kitchen: "Give 50 points for $1 more" (once) shows whenever you have 50 points, not only after giving a sticker; under 50 it says how many you have (2026-12-26).
- Give any sticker at the Soup Kitchen (2026-12-26, migration 051): daily, pack, milestone and party stickers (not decor or notes). Daily ones still go through `party_donate_sticker` (checked against check-ins); the rest go through `party_donate_any_sticker`, once per sticker id, still one sticker a day. A given sticker leaves the book for good: the book hides every id in `party_donations`. The picker's More stickers shows all of them (it stopped at 12 before). Two stickers for 50 points stays daily stickers only.
- Top 3 prize (2026-12-26, migration 050): the 3 guests with the most points won in games (game and Glühwein wins only; not welcome points, donations or refills; no admins or guests without an account; ties to whoever got there first) win a physical sticker. It's a hidden award challenge (`party-christmas-2026-top3`, `challenges.award`), only visible to winners, handed out by the hourly `crystal-party-winners` job once the party has closed in every time zone. Winners get the usual win notice and address form, and pick any sticker in their book.
- The guide opens with why Crystal throws sticker parties (2026-12-26, Gigi's words): to celebrate stickers and community, which are good for emotional wholeness and health; stickers are little works of art to carry and share.
- Welcome points cut to 25 (2026-12-26, migration 049). The guide's points page explains it: December 26 is Boxing Day, a day of giving after all the gifts, so Mayor Vienka gives 25 points, and every sticker or point given at the Soup Kitchen becomes real money for the Varick Warming Center. Guests who already got 50 keep them. The Start at the Soup Kitchen banner only shows once someone is under 10 points and hasn't given a sticker.
- Secret Santa after the doors open (2026-12-26): wrapping stays open until the gift is opened, so the home card keeps saying "Wrap a gift for <friend>" during the party for anyone who hasn't wrapped.
- The elf band shows "♪ Playing… Jingle Bells" (or "Christmas music") over the stage while music plays (2026-12-26).

- Glühwein (2026-12-26): title line "Test your Glühwein skills and earn the apprenticeship." A WANTED poster (apprentice to keep the old recipe alive) is pinned by the stall in the picture.
- Glühwein levels (2026-12-26): both levels always show above the pot with their own color (Level 1 red, the apprentice test: the right ingredients; Level 2 purple, the master's test: the right amount of each). The one you are on is outlined, cleared ones get a ✓, and the Play and Taste buttons take the level's color ("Play Level 2 for 5 points"). The host's how-to lines explain both levels.
- Sticker Craft save fix (2026-12-26): party_events rows must stay under 2000 bytes, so the drawing is packed small (each stroke thinned to evenly spaced points stored as base-36 pairs, fewer points if needed). Nothing reads the drawing back yet.
- Market Square sides (2026-12-26): grape people with a beer, two with Belgian fries, and a cheers at a high table fill the wide-screen sides. None on a phone (no room).
- Toy Workshop levels (2026-12-26): Level 1 to 3 chips (8, 10, 12 pairs) above the scores, today's outlined in its color; "Play Level N" button in that color; "Level N of 3 · X pairs" while playing. The host explains the levels.
- Trivia Tent (2026-12-26): buttons say "Easy: 5 points each correct answer" and "Hard: 10 points each correct answer", with one line "Easy gives 20 seconds a question, Hard 12." While playing: "Easy · 3 of 10 · 2 right". Scores read "7 of 10 right". When the shared 120-point daily game limit cuts the points, the result says so.
- Game points on screen (2026-12-26, migration 056): under each Play button, "Today: 58 points left here · full points for 2 more plays" (or "half points now", or "No more points here today. Try another booth!"). Results explain lower points the same way. The (i) sheet states the rule.
- Gift Tree (2026-12-26): the six ornaments are hand-drawn glass baubles (star, bell, heart, snowflake, candy stripes, moon) in the market style, not emoji. Same ids.
- Activity board moved to the top left (2026-12-26): bigger 15 pt text on darker bubbles, and a clearer "Today" tab on the left edge.
- Gift Tree (2026-12-26, migration 057): a big tree in the booth. Pick today's ornament, tap a spot on the tree, then Hang it. One per person per day; a new set of six each party day (day 1: star, bell, heart, snowflake, candy stripes, moon; day 2: little tree, gift, mitten, candy cane, snowman, gingerbread; day 3: holly, cocoa, dove, lantern, pinecone, sled). Tap any ornament to see who hung it. Older ornaments without a spot sit near the bottom.
- Market points chip opens the Community Center (Top 3) (2026-12-26). The Top 3 card says it ranks points won in games, and tells hosts they are not ranked.
- Soup Kitchen: "Give 50 points for $1 more" is a full button (2026-12-26).
- Day 2 Top 3 notice (2026-12-26): on the market's second day a yellow banner says "Top 3 win a real sticker! Most game points when the market closes. Tap ⭐ any time to see the board." Tapping opens the Community Center; ✕ hides it for the day. send-reminders sends the same as a phone notice or email that day (kind party_top3).
- Belgian Frites (2026-12-26, TAKEN OUT the same night: Gigi found it not fun; removed from the Market Square ring, code kept in components/party/Fries.tsx; migration 058 left as is): the booth shows the steps as three pictures (1. Fry until pale, 2. Fry again until golden, 3. Add their sauce) and "Tap Lift when the bar is in the green." A 60-second shift. Each cone is fried twice: first fry at low heat (lift when soft and pale), a short rest, second fry at high heat (lift when golden; too soon is soggy, too late is burnt), then the sauce the customer asks for (mayo, ketchup, curry ketchup, andalouse). Score is good cones; 2 points each, up to 30 a shift.
- Snow Day Slopes (2026-12-26, TAKEN OUT the same night: Gigi found it not fun; removed from the Village Green ring with its mountain, code kept in components/party/Ski.tsx): after the big storm a snowy mountain shows behind the Village Green. Ski down for 45 seconds across 5 tracks: snowflakes 1, cocoa 3, presents 5; trees and rocks cost 3 and slow you down. 1 point for every 2 scored, up to 50 a run.

## Who gave, who bought, thank-you notes (2026-12-27, migration 061)
- Varick Soup Kitchen shows "Who gave" under the buttons: each donation, newest first, with the sticker (or two for a refill) or "gave 50 points ($1)".
- Collectors' Cabin shows "Who bought": each collector's item bought, newest first, in the color the buyer picked.
- Secret Santa: the thank you can carry a note up to 140 characters. The giver sees "<name> said thank you!" and the note at the Secret Santa booth. A gift opened earlier and not yet thanked shows the note box too.
- First names only, like the other boards.

## Who's been here, every booth (2026-12-27, migration 062)
- Every booth shows "Who's been here" at the bottom (BoothShell): first name, what they did, and when, newest first, any day, 8 shown with "Show all". It refreshes every 30 seconds. Art shows where it helps: the stickers given at Varick, the cabin item in its color, the ornament hung on the Gift Tree.
- Each booth's rows: Gift Tree (hung an ornament, opened their gift), Secret Santa (opened a gift, said thank you; never who sent what), Varick (gave a sticker, two, or 50 points; made the soup bowl), Glühwein (became the apprentice, passed the master's test, clinked mugs), games (scored N points), Fondue (made a stick), Cabin (bought an item), Community Center (filled the card), Sticker Booth (took a photo strip), Sticker Craft (made a sticker).
- Christmas Wish stays anonymous: it lists candles lit with no names.
- Same naming rules as the activity board: guests with accounts only, and anyone who turned off party activity is left out (you always see yourself). The Glühwein board and the 061 lists follow these rules too.
- The activity board (today, 5 rows, 2 per person) now includes all of the above.
- The separate soup and cabin lists from 061 were folded into this.
- Sticker Craft shows each base and extra's name under it.
- Varick's history shows what each gift raised (063): "gave a sticker $1 raised" (the amount in green), "gave 50 points $1 raised", and "gave 2 stickers for a refill" with no amount, since refills raise nothing. The activity board says "gave a sticker to Varick: $1 raised".

## Varick matching goal (2026-12-27, Gigi)
- Mayor Vienka announces that a generous donor will match the first $15 if the market raises $15 together. A yellow "Mayor Vienka says" banner shows at the top of the market once a day until the goal is reached (tap it to go to Varick, ✕ to close), then once more in green: "We did it!"
- The Soup Kitchen shows the goal card: Mayor Vienka, a progress bar, "$7 of $15 raised together" and how much to go. At $15 it turns green and says Varick gets the total plus the $15 match.
- It uses the same total as the Soup Kitchen (`party_community_donations`), so no migration. The goal and wording live in `components/party/MatchGoal.tsx` (`MATCH_GOAL_CENTS`).
- The match itself is paid by Gigi outside the app.

## Glühwein Level 3, the old maker's secret (2026-12-27, migration 064)
- Opens on market day 3 for anyone who passed Level 2 (the server checks the day in the player's time zone). Before then the station says "Level 3 opens tomorrow."
- Three choices, shuffled: how hot (warm until it steams, never bubbling), how long to steep (20 minutes) and what to do before serving (strain out the spices). Wrong picks: a simmer tastes cooked, a boil burns off the wine, 2 minutes is flat, 3 hours is bitter, spices left in put a clove in the mug, ice makes it cold.
- 5 points a try, +30 points once, like the other levels. Level 3 is `expert` in the database.
- The Who passed board adds "Level 3: Keepers of the secret", and the booth history says "learned the old maker's secret".

## Snow Day Slopes, the new game (2026-12-27, Gigi's design)
- Back on the Village Green (next to the Sticker Booth), opening market day 3 (`booth_days.ski`). No big mountain picture.
- Pick a run: Green (easy, 1 screen), Blue (medium, 2 screens) or Black (hard, 3 screens). Each costs the usual 10 points.
- A ski-lift movie rides you up: green 4 seconds with light snow, blue 6 seconds and snowier, black 8 seconds in a snowstorm. Tap to skip.
- Then ski down a winding path, one screen at a time. Your grape moves slowly wherever you steer (arrow keys, or hold a finger or the mouse where you want to go) and drifts downhill on its own. It can't leave the path. Other skiers come down at different speeds and weave; trees stand on the path. Hitting a skier or a tree ends the run. Finish a screen and the next one comes, until the bottom of the slope. Each new screen is narrower with more, faster skiers. The first second and a half of each screen is safe (your grape blinks).
- Score: 40 / 70 / 100 for finishing green / blue / black; a crash scores part of that by how far you got. Points are half the score, under the usual daily rule (migration 058).
- Finish any run and you get the Après-Ski Beer sticker (`party:<id>:ski-beer`, earned by a `ski_finish` party event).
- Snow day movie (2026-12-27): the day the Slopes open, walking into the market starts a snowstorm over the square with the news one line at a time ("A snowstorm has arrived…", "That means…", "A perfect SKI DAY!", "Let's hit the slopes!"), then a "Surprise! Snow Day Slopes is open" card with Hit the slopes and Maybe later. Shown once per device (`crystal.party.snowDay`), skippable.
- Ski Lift Pass (2026-12-27, migration 065): the snow day movie ends by handing every guest a Ski Lift Pass sticker (`party:<id>:lift-pass`, a `lift_pass` party event). Skipping the movie or opening the Slopes also claims it. With the pass, Snow Day Slopes is free to play; points for a good run are earned as usual.
- Snow day movie, longer (2026-12-27): 7 seconds of snowstorm with the wind changing direction (gusts left and right, swirls up and down), 3 seconds as the storm clears and a smiling sun comes out over fresh snow, then Mayor Vienka stands at the bottom and says each line in a speech bubble (2 seconds each, or tap), then hands over the lift pass on the Surprise card.
- Snow Day Slopes on the map (2026-12-27): moved to the back right of the Village Green, under snowy mountains with a ski run and a chairlift that show once the Slopes open. The Sticker Booth is back in the front middle.
- Slopes spot (2026-12-27): bigger and at the back right, above the Cathedral, under the mountains; the Toy Workshop shifted a little left, and the back right tree moved to the edge (the small one went) so nothing overlaps.
- Slopes buttons (2026-12-27): just "Green run", "Blue run", "Black run"; no descriptions or lift pass lines. Arrow keys fixed: the dead zone meant for fingers was also swallowing key presses.
- Energy drinks on the Slopes (2026-12-27): blue cans with a lightning bolt. Green has 1, blue 1 to 2, black 1 to 3, spread over the screens. Grab one and your grape goes about twice as fast for 3 seconds ("Zoom! ⚡").
- Slopes, later the same night (2026-12-27): "Slope 1 of 3" and "Nice! On to slope 2". The black run splits into two paths around a patch of trees on slope 1 or 2 (random); once the paths part you stay on the one you picked, and the other skiers split between them. A crash says why: "Crash! You ran into a skier." or "Crash! You hit a tree." (You can't leave the path, so there's no falling off.)
- Slopes points (migration 066): every run pays in full, with no daily limit, since the Slopes open on the last day. These points count toward Top 3 like any game's.
- Trail signs (2026-12-27): green triangle, blue square, black diamond, on the run buttons and badges (white on the run color) and on a post at the top of the mountain in the lift movie.
- Recap movie (2026-12-28, migration 067): a Snow Day Slopes scene after the games: "Then a snowstorm brought a perfect ski day!", how many runs everyone skied and finished, the Top skier award, your beer sticker if you earned it, and your best run.
- Admin page: "Replay the snow day movie" forgets that this device saw the movie and walks you into the market (it plays on the day the Slopes open, or with that pretend day).
- Activity board (2026-12-28): it sits below any banner at the top of the market (the Mayor's matching-gift news, the day 2 Top 3 news), because on a phone those banners span the full width and covered it.

## Activity board: Slopes and yesterday (2026-12-28, migration 068)
- Snow Day Slopes shows on the board as finished runs ("Ana skied down the black run at Snow Day Slopes"), never every points line. The same rows show in the Slopes booth's "Who's been here" list.
- When nobody has done anything yet today, the board shows yesterday's latest 5 and its tab says "Yesterday" instead of hiding.

## Snow Day Slopes made easier (2026-12-28, Gigi)
- Other skiers move at the same speeds on every run and every screen (green's speeds: 0.5 to 1.5 × the steering speed).
- Your grape skis a little faster on the longer runs: blue 1.15×, black 1.3× green (`pace` in `RUNS`).
- Side to side, your grape turns 1.6× faster than it moves up and down (`TURN`), so dodging is easier.

## Closing time and held finale (2026-12-28, Gigi, migration 071)
- `parties.closes_at`: when set, the doors close at that moment, on the server (`party_open_now`) and in the app (`phaseOf`), instead of the night after `ends_on`. Christmas 2026 closes Tue Dec 29, 2 PM Pacific (22:00 UTC). On Dec 29 the app still calls it day 3 of 3.
- `parties.finale_held`: while true, the after-party says "The party's over. Thank you for coming! The finale is coming soon.", the home card hides, and `/party/finale` shows "Coming soon". Admins can still watch it. To show the finale: `update parties set finale_held = false where id = 'christmas-2026';`
- The top 3 awards (hourly job) wait for `closes_at` too.
- An admin's pretend day ignores `closes_at`, so any day can still be tested.
- Fairer trees (2026-12-28, Gigi): trees sit near the edges of the run (55 to 85% of the way out), at least 70 px apart, and none near the start. A crash counts only the trunk and lower branches (radius 15 around a point just below the tree's middle), so brushing a treetop is fine.
