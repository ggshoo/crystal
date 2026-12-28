# Christmas 2026 post-mortem

The party delivered on giving, but it was built and changed while people were playing, and use dropped off after the first days. Draft written Dec 28, before the finale; add the numbers once the recap totals are in.

## What went well

- Giving landed: the Varick donations, the $15 donor match and Secret Santa all fit the vision and gave people a reason to come in.
- Surprises each day (photo strips, Fondue, the snow day) gave people something new to open.
- Seeing other people (who gave, who visited, the activity board) made the market feel busy.
- Bugs were found and fixed fast, often within the hour.

## What didn’t go well

| What happened | Why | Change for next time |
| --- | --- | --- |
| Points rules changed 5 times during the party | The economy was never tested with real play before launch | Model the points math and test with 3 or 4 fake players a week out |
| Two games were pulled on day 1 (Frites, first Slopes) | Built fast without a play test | Play a rough version of each game before it goes in the plan |
| The Slopes booth disappeared after Frites was removed | Booth wiring lives in several files | One booth list that drives the map, page and open days |
| Phone updates stopped mid-party | Expo build minutes ran out | Check build minutes before launch, or use the GitHub action |
| The activity board seemed missing on phones | A banner covered it, and it hid itself when today was empty | Test every screen at phone width with banners showing; never show an empty or hidden state with no reason |
| Admin test plays mixed into real scores | Testing on the real account | A separate test account; clear test rows before launch |
| Leaderboards were quiet and people stopped coming back | Open question: see below | Survey on Dec 31; look at retention by day |

## Open questions

- How many guests came on day 1, day 2 and day 3? (retention queries)
- Where did people stop: at the door (2 friends), the first booth, or after day 1?
- Did the 2-friend rule keep people out?
- Were the leaderboards seen at all, and do people care about them?

## Action items for the next party

- [ ] Write the BRD and agree on the vision 6 weeks out
- [ ] Freeze the points rules before invites go out
- [ ] Play-test every game a week out
- [ ] Build “who’s been here”, the activity board and recap scenes with each booth
- [ ] Phone-width check of every screen before each publish
- [ ] Separate test account
- [ ] Plan one surprise per party day
