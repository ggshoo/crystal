# Crystal sticker book: how it works

Decided with Gigi on 2026-12-07, updated 2026-12-18. Live at crystal.gigihsu.com/stickers.

## The book
- Called "My Sticker Book"; tap the title to rename it ("Gigi's Sticker Book").
- One page shape everywhere (2026-12-15): 3 wide by 4 tall. Phones show one page at a time; computers show two facing pages. Stickers are sized as a share of the page width, so a book looks the same on a phone, a computer and a friend's view.
- Starts with 4 pages; "Add pages" adds two at a time, up to 10.
- Each pair of pages has a background that covers both pages: Grid, Blank, Farm, Vineyard, South Island, Kitchen. Backgrounds are scenery only.
- Grid and Blank are free. A pack's background is earned together with that pack (2026-12-09). In the picker a locked background shows a lock and opens the pack's challenges.
- Changing a background never moves placed stickers.
- Selecting a sticker: on computers, purple ⟳ turns it and orange ⤡ resizes it, plus − + ↺ ↻ buttons; arrow keys nudge it (Shift for bigger steps); clicking anywhere else or Escape puts it down; hovering shows its name. On phones (2026-12-24, third pass, `components/book/PhoneSticker.tsx`): stickers use the phone's own gesture system (react-native-gesture-handler and Reanimated). A picked sticker drags at once; on one that isn't picked, a quick swipe scrolls the book and resting the finger about 0.22 s picks it up to drag (2026-12-24, so the book is easy to scroll). Two fingers anywhere on the page pinch to size and twist to turn (second pass 2026-12-24: the page catches the pinch, so small stickers work too); it acts on the picked sticker, or else the one under the fingers, or the one whose edge is closest (so tall thin stickers are easy to catch). While a sticker is picked, the others ignore drags (a tap still picks them), and no sticker moves under a finger while two fingers are sizing one. If pinching still fails on real phones, the fallback Gigi chose is to bring back the ⟳ and ⤡ dots. A finger that starts on the empty page scrolls the book. A tap picks the sticker and a small bar floats just above it: Wider and Narrower (stretchy decor), Copy (decor), Give (any sticker but notes, milestones and decor), Remove, and ✓ Done; the book keeps scrolling while one is picked. Phone layout (2026-12-24, Gigi approved the mockup): a slim top bar (title, ↶ Undo once something changed, ⋯, mailbox; Undo steps back through up to 30 saved changes: moves, sizes, turns, placing and removing), the page nearly edge to edge, the page row with arrows (swiping still turns pages), and the three-stickers pill at the bottom of the screen. Calmer pass (2026-12-24, Gigi picked B + C): under the page sits a small pill with just the three newest stickers you haven't placed (party, gifts, daily, notes, milestones in that order) and More for the full collection; with nothing waiting it's a plain "＋ Add stickers" button. Pages with no chosen background are plain paper ("blank", also the default for new books; pages someone set to Grid keep it), and phones draw stickers 15% bigger. Sticker challenges (packs and physical stickers) and Background moved into the ⋯ menu on phones. The book's ScrollView on phones is the gesture system's ScrollView, and the screen sits in a GestureHandlerRootView.
- Stickers can shrink to a fifth of their size and grow to two and a half times (2026-12-15).
- Each page has Public / Private (🔒 / 👀). Friends see private pages as locked. On phones (2026-12-21) the switch is in the ⋯ menu ("Make this page private / public"), and a small 🔒 under the page shows when it's private. Per-friend pages (2026-12-24, Gigi picked the dropdown): the new-friend popup asks "What can <friend> see in your sticker book?" with one dropdown (`components/PageShareSelect.tsx`): My public pages (the default), All my pages, Nothing yet, or Choose pages…, which opens numbered tiles (filled = shared, outlined = private; `components/PageTiles.tsx`). The same dropdown sits on a friend's page under "Your pages they can see".
- Per-friend pages (2026-12-10): on a friend's page, "Your pages {name} can see" sets pages just for that friend, overriding Public / Private.
- Arrange pages (2026-12-15): small copies of every page with ‹ › arrows. Stickers, privacy and per-friend sharing move with the page; backgrounds stay with each pair of pages.
- "Reset pages" sends every sticker on those pages back to the collection (tap twice to confirm).
- "✦ Place all" is per section (2026-12-16): each pack, Daily, Milestones and Notes has its own button. There's no button that places everything at once.
- Tap (phone) or click (computer) a sticker to put it on the open page; dragging still works. On phones (2026-12-21) a sticker only moves once it's picked, so a swipe over any other sticker scrolls the screen. Tapping one in the collection drops it near the middle of the page, already picked.
- Placed milestones drop their round gold rim (2026-12-15).
- Title, backgrounds, pages, privacy, per-friend pages, picks, earned packs and finished challenges sync across devices with the layout.

## Phone layout (phone-first, 2026-12-15)
- Header: title with ✎, small icons for background, full screen (computers only since 2026-12-21) and ⋯ (add pages, all stickers, arrange pages, reset), mailbox with a count.
- One big page; a slim row under it with 🔒/👀, "3 of 6" and small arrows; swipe also turns pages.
- "+ Add stickers" opens the collection as a sheet with tabs (Decor, each pack, Daily, Milestones, Notes). Tap a sticker to drop it on the page on screen.

## Computer layout
- Two facing pages. The collection is always on screen (2026-12-16): in most windows it's a panel beside the book that scrolls on its own (the book shrinks to fit); in narrow windows it's a dock along the bottom. Click a sticker to place it on the open page, or drag it.

## Decor (2026-12-15; earned and reworked 2026-12-16)
- Decor is plain lines and shapes to build with, never scenery: line, dashed, dotted, wavy, zigzag, scallop, stitched, double, squiggle, tape, frame, speech bubble, corner, plus A to Z and 0 to 9 tiles for spelling words.
- Lines stretch (Wider / Narrower), turn to any angle and copy, for borders, dividers, frames and underlines. Decor sits behind stickers.
- **Earned on rare special check-ins** (from Dec 18): decor, letters and numbers are not free and are not offered every day. On a special choice day, choose the next piece in the earning order or a daily sticker from a day you missed. The chosen decor piece unlocks for good; it does not add a daily sticker that day. Order: line, A, wavy, E, dashed, I, dotted, O, zigzag, U, tape, scallop, frame, stitched, double, squiggle, bubble, corner, then the other letters, then 0 to 9.
- Stretchable scenery lives in its pack: the Vine row is in the Vineyard pack and Grass in the Farm pack, shown at the start of that pack's row and usable again and again once the pack is earned.
- Decor already placed on pages before Dec 16 stays where it is.

## Daily sticker
- One sticker for every day you check in, never tied to which feeling you pick. A second check-in the same day doesn't earn another.
- Most check-ins award the day's own sticker automatically. The choice prompt is intentionally rare and is stable for the person and calendar day: 5% of days offer three daily-sticker choices, and a separate 5% offer a decor piece or a daily sticker from a missed day. A choice can be made only once for that day's first check-in; a second check-in does not create another sticker.
- Home shows today's sticker before check-in on only about 1 day in 5 (2027-01-01), picked per person per day (`previewDay` in `app/index.tsx`), so it stays a surprise.
- All stickers shows today's sticker and tomorrow's, and the month grid marks Today and Tomorrow, as a reason to come back.
- Each month has 31 drawings, seasonal. December 15 to 31 follows Advent and Christmas on the Episcopal calendar: Advent III wreath, rose candle, the O Antiphons, Advent IV wreath, St. Thomas, Christmas Eve, the Nativity, St. Stephen, St. John, Holy Innocents, a shepherds' lamb, a Gloria angel and a watch-night lantern.

## Milestones
- Days in a row: 3, 5, 7, 10, 14, 21, 30, 50, 75, 100, 180, 365. Totals: 10, 25, 50, 100. First check-in: First sprout.

## Notes from friends (mailbox)
- New notes arrive sealed in the mailbox; opened notes become card stickers with the message, name and date. Home shows "You got mail!" until the mailbox is opened.

## Sticker packs
- **Why the rules changed (2026-12-21).** Packs came whole, and the same week of check-ins, one friend and one note counted for several packs at once. Ten check-ins with a 7-day streak opened Farm, Vineyard and Kitchen: 49 stickers. Kitchen was the biggest pack (21) and one of the easiest.
- **Finishing a pack's challenges opens it.** That gives the background and the right to pick its stickers. Goals count from Dec 7, 2026 and climb from pack to pack.
- **Every 7 check-ins, pick one pack sticker** from any open pack (`PICK_EVERY` in `lib/book.ts`). Picks don't pile up: a ready one waits, and the count starts again once it's used. All 58 pack stickers take over a year.
- **Packs finished under the old rules stay whole.** The first time a book opens under the new rules, `packsFromOldRules` also keeps any pack finished before Dec 22 that hadn't been collected yet. Friends and notes count only from before Dec 22 too (2026-12-26): counting them as of today let a friend added later open a whole pack (South Island, on Gigi's account).
- Saved with the book settings: `earned` (packs that came whole), `opened` (packs opened under the new rules), `packPicks` (stickers picked, with the check-in count at the time).
- "Pick a pack sticker" shows in the collection when one is ready. In the pack, tap a sticker, then "Keep".
- Vineyard (Napa style, 2026-12-15): three vine rows (short, ripe, long), a row end post and a young vine to build rows of any length; château, Cabernet, glass of red, cheese board, valley balloon, cypress trees, olive branch, cork and screw, picnic basket, grape bunch, barrel, golden grape. The background keeps its sun.
- Every pack's challenges are also listed under the book in "Sticker pack challenges" (2026-12-16). Unlocked packs fold to one line; tap a pack to open it.
- Challenges:
  - Farm (11 stickers): 3 days in a row; 7 check-ins.
  - Vineyard (17): 7 days in a row; 20 check-ins; add a friend; send a note.
  - South Island (9): 14 days in a row; 40 check-ins; add 2 friends; send 3 notes.
  - Kitchen (21): 21 days in a row; 60 check-ins; add 3 friends; send 5 notes.

## Physical ★ stickers
- Real stickers, mailed by hand. Two challenges, stored in the `challenges` table: a 7-day streak (yellow ★, mailed to you; days before joining count) and a 14-day streak (pink ★, counted from the day you join, mailed to a friend).
- The app names them from the goal ("7-day streak", "14-day streak") with a one-line description (2026-12-16). The old titles in the table ("First week", "Two weeks of showing up") are no longer shown.
- They show in their own card under the book, in the Physical ★ tab of the collection, and in All stickers (2026-12-16).

### Tracker (2026-12-19, migration 039 applied live, issue #5)
- Earning one (2026-12-21): the done screen after that check-in leads with a "You earned a real sticker!" card (`components/StickerWonCard.tsx`), and the same card stays at the top of home until they add an address. The check-in and home both mark finished challenges (`finishChallenges` in `lib/challenges.ts`); before, only opening the sticker book did. The hourly job also sends one phone notification or email (migration 046). The card opens the envelope page (`app/mail.tsx`), whose button opens the challenge box in the sticker book.
- The challenge box (`components/MailTracker.tsx`, in the "challenge" sheet of `app/stickers.tsx`) asks for the address. After that it shows the tracker: Ordered, Confirmed, Mailed (with the date), On the way, Delivered. Each step shows its date.
- Once mailed, the box asks "Did it come?": "Yes, it's here" marks it Delivered; "Not yet" marks it `not_arrived` and Gigi sees it in red in Admin. They can still tap "Yes" later. Server function `mail_report_arrival`.
- The challenge row shows the step in a few words ("Mailed Dec 22").
- `mail_requests.status`: `to_send` (Ordered), `confirmed`, `sent` (Mailed), `on_the_way`, `delivered`, `not_arrived`. A trigger stamps `confirmed_at`, `sent_at`, `on_the_way_at`, `delivered_at`, `not_arrived_at`; skipping ahead fills in the earlier dates.
- Admin page, "Physical stickers to mail": every open request with the full address (selectable to copy) and a button per step (`admin_mail_requests`, `admin_set_mail_status`, admins only). Delivered ones fold away.
- Gigi gets an email with the address within the hour of someone adding one (see EMAILS.md).

## Open questions
- Final challenge list for each pack; more packs (Seaside, Night garden, Snowy cabin, Orchard).
- Whether physical ★ stickers stay as separate challenges or fold into packs.
- Advent stickers are set for 2026's dates; later years would need the Sundays recalculated.

## Giving stickers (2026-12-16)
- Anyone can give one of their daily stickers to a friend. It leaves the giver's book and goes to the friend.
- Ways in: "Give one" on the Daily row, "Give" on a selected daily sticker, or "Give a sticker" on a friend's page.
- The friend sees a wrapped gift on home and in "Gifts from friends". Opening it adds the sticker to their collection.
- Data: `sticker_gifts` table, migration `019_sticker_gifts.sql`. Each sticker can be given once.
- (2026-12-28, migration `070_gift_any_sticker.sql`) Any sticker can be given except notes, milestones and decor (decor is reusable). That covers daily, pack, party (Collectors' Cabin too), survey stickers, and gifts you got (they can be given on). The server checks the sticker is yours (`owns_sticker`): a daily check-in that day, an earned or picked pack sticker in your book settings, a guest at that party, an answered survey, or an opened gift to you. A given sticker leaves every row of your collection. Received gifts show with the id `gift:<gift id>:<their sticker id>`, nested when given on.
- Streak challenges show the current streak beside the best-run progress.
- (2026-12-16) Gifts can carry a note (up to 140 characters, migration `020_gift_notes.sql`). The confirm step warns that the sticker leaves your collection and can't be taken back.
- A waiting gift shows as a bold banner at the top of home ("Ana sent you a sticker!"), before or after check-in, and at the top of the mailbox. The mailbox count includes unopened gifts.

- Done screen (2026-12-26): next to today's sticker, "tomorrow" now shows tomorrow's real daily sticker (the day's own sticker; on a pick-1-of-3 day you may choose another), slightly faded. It used to be a locked "?".
- Physical sticker winners pick the sticker (2026-12-26): the address form shows the stickers on their pages (not notes or decor), and the one they tap is saved as `mail_requests.sticker`. If they don't pick, we mail the challenge's own sticker. Admin shows the picked sticker's picture.
- Home challenge row (2026-12-26, Gigi picked option A): the physical sticker challenge on home is one slim row (★, name, done/goal, ▾). Tap it to open a progress bar and See challenge; it remembers open or folded (`components/ChallengeRow.tsx`).


## Give your prize (2026-12-26, migration 054)
When someone wins a sticker we mail to them, the address form offers **Keep it** or **Give it to a friend**. Giving: they pick a sticker from their book for the friend, type the friend's address, a note and the friend's email (optional), then their own address. `claim_prize_gift` writes two mail rows at once: the friend's gift with the note, and the winner's surprise (the prize sticker, note "Surprise for giving"). The tracker shows both, the second as "Your surprise".

## Who is who (2026-12-26, migration 055)
- Every name on the friends page shows its #ID: requests, friends, pending and search. A request also says "Not sure it's them? Ask for their ID. Names can repeat, IDs can't."
- A name can change once every 30 days (the first time is free). The profile page says so, and if you try too soon it tells you the date you can change it again.
- For 14 days after a friend changes their name, the friends page shows a "Name changes" card ("Becky is now Rebecca") and "New name, was Becky" under their name.

- Friend request note (2026-12-26, migration 059): tapping Add friend opens an optional note box, up to 8 words and 60 characters. The person asked sees it in quotes under the request.
- Done screen (2026-12-27): on a pick day, tapping a choice opens it big first, with its name and date, arrows to the other choices, "Keep this one" and "Back to all 3". It used to keep the sticker on the first tap.
- Photo strip stickers (2026-12-27): strips load once per session and are kept in memory, and the strip only redraws when it changes. Dragging other stickers used to make a placed strip flicker: each redraw could show the plain fallback and fetch the strip again.
- South Island pack (2026-12-27): new sheep, lamb, red deer and sheepdog (cuter, closer to real: wool outlines with cream faces, a stag with branching antlers and a rump patch, a black and white border collie), and a cuter chibi lamb with a bell. The Mountain sticker is now a Glacier (same id, `mountain`, so anyone who has it keeps it). The background stays the hills and lake (glaciers were tried and taken out).
- Sticker names on the web (2026-12-27): a name shows only while the pointer is on the sticker. Lost leave events used to leave names up on stickers nobody was pointing at; now a pointer move elsewhere, a press, a scroll or leaving the window hides it, and it never shows while dragging.
