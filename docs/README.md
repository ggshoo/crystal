# Crystal docs

Git is the home for Crystal's docs. Edit them here; copies elsewhere (the Build project, old Claude Docs) are snapshots.

Five folders, from the big picture down to the details. Each doc should link up to the goal it serves.

| Folder | What's in it | How often it changes |
| --- | --- | --- |
| [`1-strategy/`](1-strategy/) | Why Crystal exists and how we know it's working | A few times a year |
| [`2-roadmap/`](2-roadmap/) | What comes next, and which goal each item serves | Monthly |
| [`3-features/`](3-features/) | One doc per feature, and each party's BRD, roadmap and post-mortem | With each feature |
| [`4-engineering/`](4-engineering/) | How the code, data, security and releases work | With the code |
| [`5-learning/`](5-learning/) | Metrics, retention, research and interviews | Weekly to each launch |

## 1. Strategy

- [`PRODUCT_BRIEF.md`](1-strategy/PRODUCT_BRIEF.md): one page. Vision, north star, input metrics, guardrails. Start here.
- [`PRD.md`](1-strategy/PRD.md): the full product requirements: audience, principles, anti-patterns.
- [`DECISIONS.md`](1-strategy/DECISIONS.md): dated log of product and technical decisions.

## 2. Roadmap

- [`ROADMAP.md`](2-roadmap/ROADMAP.md): current priorities, each linked to a GitHub issue.

## 3. Features

- [`STICKER_BOOK.md`](3-features/STICKER_BOOK.md), [`STREAKS.md`](3-features/STREAKS.md), [`PATTERNS.md`](3-features/PATTERNS.md), [`EMAILS.md`](3-features/EMAILS.md), [`NOTIFICATIONS.md`](3-features/NOTIFICATIONS.md), [`SURVEY.md`](3-features/SURVEY.md), [`STICKER_PARTIES.md`](3-features/STICKER_PARTIES.md), [`ACCOUNT_DELETION.md`](3-features/ACCOUNT_DELETION.md)
- [`parties/`](3-features/parties/): the playbook, BRD and post-mortem templates, and a folder per party (`christmas-2026/`, `lunar-new-year-2027/`).
- [`design/`](3-features/design/): grape and emotion art references.

## 4. Engineering

- [`ARCHITECTURE.md`](4-engineering/ARCHITECTURE.md), [`DATA_MODEL.md`](4-engineering/DATA_MODEL.md), [`DEVELOPMENT.md`](4-engineering/DEVELOPMENT.md), [`SECURITY.md`](4-engineering/SECURITY.md), [`technical_decisions.md`](4-engineering/technical_decisions.md), [`known_issues.md`](4-engineering/known_issues.md)
- Release: [`APP_STORE.md`](4-engineering/APP_STORE.md), [`ANDROID.md`](4-engineering/ANDROID.md), [`RELEASE_CHECKLIST.md`](4-engineering/RELEASE_CHECKLIST.md), [`mobile_release.md`](4-engineering/mobile_release.md), [`auth_setup.md`](4-engineering/auth_setup.md)
- Migrations: [`../supabase/migrations/README.md`](../supabase/migrations/README.md)

## 5. Learning

- [`ANALYTICS.md`](5-learning/ANALYTICS.md): what PostHog records (actions, never feelings).
- [`RETENTION.md`](5-learning/RETENTION.md): read-only retention queries in `supabase/analytics/retention.sql`.
- [`research/CHECKIN_APP_RULES.md`](5-learning/research/CHECKIN_APP_RULES.md): 12 rules from the top check-in apps (Finch, Daylio, How We Feel, Apple State of Mind) and how Crystal compares.
- [`pm_portfolio/`](5-learning/pm_portfolio/): north star wiring, interview playbook, A/B testing, recruiting copy.
