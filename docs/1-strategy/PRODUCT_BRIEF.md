# Crystal product brief

One page. Every roadmap item, feature doc and party BRD should name which line here it serves.

Draft, 2026-12-30. Owner: Gigi. Numbers marked "to set" need the retention query or a decision.

## Vision

Help busy young adults answer "how am I actually feeling?" in the 30 seconds they can spare, so a daily check-in grows into emotional fluency over time. (From the [PRD](PRD.md), section 1.)

That sentence makes three promises, and each one gets a number:

| Promise | What it means | Measured by |
| --- | --- | --- |
| Busy people actually do it | A habit, not a one-time try | North star and retention |
| It fits in 30 seconds | Quick stays quick as features grow | Check-in time |
| It adds up to something | Patterns and a richer feelings vocabulary | Patterns use and fluency |

## Who it's for

Busy young adults, 22 to 32, early in their careers, many in or near therapy, who don't have 20 minutes to journal. Not for teens, people with a strong journaling habit already, or anyone in crisis. Full detail in the [PRD](PRD.md), section 2.

## North star

**Open decision.** The PRD (July 2026) set the north star as *the share of weekly active users who hit a 5-day journal streak*. Since then Crystal added stickers, friends and parties, which reward any check-in, journal or not. Two choices:

1. **Keep the journal streak.** Measures depth. Harder to move; parties don't directly help it.
2. **Weekly people who check in on 3 or more days.** Measures the habit, fits busy people, and is what parties and stickers are built to move. Journal depth becomes an input.

Pick one and log it in [DECISIONS.md](DECISIONS.md).

## Inputs

| Input | Definition | Target |
| --- | --- | --- |
| Activation | Share of new sign-ups who reach 3 check-ins within 7 days (when insights unlock) | To set |
| Retention | Share still checking in at week 1, 4 and 8 ([RETENTION.md](../5-learning/RETENTION.md)) | To set from current numbers |
| Speed | Median time from opening the app to a finished check-in | Under 30 seconds |
| Journal depth | Share of check-ins with at least one journal answer | To set |
| Patterns use | Share of weekly active people who open History or insights | To set |
| Social pull | Share of active people with 1 or more friends; notes sent per week | To set |

Each feature should name the input it's meant to move. Stickers, streaks and parties aim at retention and social pull. History and insights aim at patterns use.

## Fluency

The hardest promise to count. Options, from easiest to hardest:

- **Self-report:** ask "Crystal helps me name what I feel" (1 to 5) each quarter. The Dec 31 survey ([SURVEY.md](../3-features/SURVEY.md)) is the first reading.
- **Depth on the wheel:** how often people pick feelings past the first ring.
- **Range:** how many different feelings a person uses over months.

The last two need feeling data, which analytics never records. They could be counted as anonymous totals inside the database, never sent to PostHog. **Open decision**, to log in DECISIONS.md.

## Guardrails

Numbers that must not get worse while we push the others:

- **Check-in quality:** journal rate and time spent on the check-in itself. If parties grow and these fall, games are crowding out reflection.
- **Privacy:** analytics records actions, never feelings. Friends and other guests never see check-in content.
- **Safety:** Crystal is not a crisis app. Copy points to real help (such as 988) where it fits.
- **No real money:** players never pay or give money in parties.

## Where the work lives

- Roadmap: [`2-roadmap/ROADMAP.md`](../2-roadmap/ROADMAP.md)
- Features and parties: [`3-features/`](../3-features/)
- Results and research: [`5-learning/`](../5-learning/)
- Decisions: [`DECISIONS.md`](DECISIONS.md)

## Rhythm

- Weekly: a short look at the inputs (retention query, PostHog).
- Each party: a BRD before building, a post-mortem after the finale.
- Each quarter: the fluency question, and a check that this page still holds.
