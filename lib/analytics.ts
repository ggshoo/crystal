import { AnalyticsClient, startPostHog } from "./posthogClient";
import { routePattern } from "./routePattern";

export { routePattern };

/**
 * Crystal — analytics wrapper around PostHog.
 *
 * Thin, name-your-events layer. Every place in the app that fires an event
 * calls a named function here (e.g. `trackCheckinSaved({...})`) — the raw
 * `posthog.capture(...)` API is only used inside this module. Benefits:
 *
 *   1. One place to see every event Crystal ever fires (grep this file).
 *   2. Rename an event without touching every call site.
 *   3. Silently no-op when the PostHog key is missing (dev / preview builds
 *      keep working without analytics).
 *   4. Swap PostHog for another provider (Amplitude, Mixpanel) by rewriting
 *      just this file.
 *
 * If you're wiring in a new event: add a named function here first, then call
 * it from the screen. Never call PostHog directly outside this file.
 *
 * Metrics dashboard reference (docs/5-learning/pm_portfolio/README.md):
 *   - North star: % of WAU hitting 5-day journal streak
 *   - Inputs: day-1 retention, day-2 retention, journal completion rate,
 *             hat unlock rate
 * These metrics are computed in PostHog from the events below — this file
 * just fires the raw signal.
 */

let initialized = false;
let client: AnalyticsClient | null = null;

// ─── Lifecycle ──────────────────────────────────────────────────────────────

/**
 * Initialize PostHog. Idempotent — safe to call multiple times.
 * Runs from app/_layout.tsx on app boot.
 */
export function initAnalytics(): void {
  if (initialized) return;
  const key = process.env.EXPO_PUBLIC_POSTHOG_API_KEY;
  const host =
    process.env.EXPO_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";

  if (!key) {
    // No key configured — silently no-op. All track functions below check
    // `initialized` and return early. This keeps dev + preview builds clean.
    if (typeof console !== "undefined") {
      console.info(
        "[analytics] EXPO_PUBLIC_POSTHOG_API_KEY not set — analytics disabled"
      );
    }
    return;
  }

  // Web uses posthog-js, iOS/Android use posthog-react-native. Metro picks
  // the right file (posthogClient.ts vs posthogClient.native.ts).
  client = startPostHog(key, host);
  if (!client) return;

  initialized = true;
}

/**
 * Attach the current user identity to the analytics session.
 * Called after Supabase anonymous auth resolves.
 */
export function identifyUser(userId: string, isAnonymous: boolean): void {
  if (!initialized) return;
  client!.identify(userId, { anonymous: isAnonymous });
}

/**
 * Called on sign-out to reset the analytics identity.
 */
export function resetAnalytics(): void {
  if (!initialized) return;
  client!.reset();
}

// ─── Domain events ──────────────────────────────────────────────────────────

/**
 * Fired every time a daily_checkins row is saved (insert OR update).
 * The `capture_mode` field distinguishes Quick Capture (30s flow) from
 * Deep Reflection (full 5min flow). Quick captures may omit mind/body/heart
 * and the emotion.
 */
export function trackCheckinSaved(props: {
  capture_mode: "quick" | "deep";
  has_note?: boolean;
  is_edit: boolean;
  /** A second check-in on the same day. */
  another?: boolean;
}): void {
  if (!initialized) return;
  client!.capture("checkin_saved", props);
}

/** Fired every time a journal_entries row is saved (insert OR update). */
export function trackJournalSaved(props: {
  filled_field_count: number;
  has_content: boolean;
  is_edit: boolean;
}): void {
  if (!initialized) return;
  client!.capture("journal_saved", props);
}

/**
 * Fired on every home-page load once entries are hydrated. Includes both
 * streak flavors so the PostHog dashboard can compute either lenient (any
 * check-in) or strict (journal content) cohorts without a code change.
 *
 * The north-star cohort ("hit 5-day journal streak") is defined in the
 * PostHog UI as: users where max(streak_snapshot.journal_streak) >= 5.
 */
export function trackStreakSnapshot(props: {
  checkin_streak: number;
  journal_streak: number;
  is_returning: boolean;
}): void {
  if (!initialized) return;
  client!.capture("streak_snapshot", props);
}

/**
 * Fired the first time the user reaches a milestone (grape unlock at 2,
 * hat unlock at 5, etc). Home computes "did we cross a threshold this
 * session?" and fires accordingly.
 */
export function trackMilestoneReached(props: {
  milestone: "grape_unlocked" | "hat_unlocked";
  streak_at_unlock: number;
}): void {
  if (!initialized) return;
  client!.capture("milestone_reached", props);
}

/** Fired when a backpack item is equipped or unequipped. */
export function trackItemToggled(props: {
  item_slug: string;
  equipped: boolean;
}): void {
  if (!initialized) return;
  client!.capture("item_toggled", props);
}


// ─── Funnel and feature events (2026-12-09) ─────────────────────────────────
//
// Privacy rule for everything below: send what people DO, never what they
// feel or write. No journal text, no feeling names, no Mind/Body/Heart
// scores, no note text. Steps, counts, and which button.

function send(event: string, props?: Record<string, unknown>): void {
  if (!initialized) return;
  client!.capture(event, props);
}

/** Check-in funnel: Begin tapped (or "Check in again"). */
export const trackCheckinStarted = (props: { another: boolean }) => send("checkin_started", props);

/**
 * One event per step finished, so PostHog can show where people stop:
 * mind → body → heart → feeling → journal_1 … journal_5 → saved.
 */
export const trackCheckinStep = (step: string, props?: { skipped?: boolean; edit?: boolean }) =>
  send("checkin_step", { step, ...props });

/** Left a check-in part way with "Finish later" (2026-12-11). */
export const trackCheckinPaused = (step: string) => send("checkin_paused", { step });
/** Came back to a paused check-in from home. */
export const trackCheckinResumed = (step: string) => send("checkin_resumed", { step });

export const trackCelebrationSeen = (props: { new_milestones: number; pack_unlocked: boolean }) =>
  send("celebration_seen", props);

// Sticker book
export const trackStickerPlaced = (props: { kind: string; from: "drag" | "place_all" | "note" | "tap" }) => send("sticker_placed", props);
export const trackStickerResized = (props: { how: "buttons" | "handle" | "pinch" }) => send("sticker_resized", props);
export const trackPagesAdded = (props: { pages: number }) => send("pages_added", props);
export const trackBackgroundChanged = (props: { background: string }) => send("background_changed", props);
export const trackPackViewed = (props: { pack: string; unlocked: boolean; from: string }) => send("pack_viewed", props);
export const trackPackUnlocked = (props: { pack: string }) => send("pack_unlocked", props);
export const trackPackStickerPicked = (props: { pack: string }) => send("pack_sticker_picked", props);

// Friends and notes
export const trackFriendAdded = () => send("friend_added");
export const trackNoteSent = (props: { length_bucket: "short" | "medium" | "long" }) => send("note_sent", props);
export const trackMailboxOpened = (props: { unread: number }) => send("mailbox_opened", props);
export const trackNoteOpened = () => send("note_opened");

/** Which screen someone is on, for paths and drop-off between screens. */
export const trackScreen = (path: string) => send("screen_viewed", { path: routePattern(path) });

/** Phone app tab bar. */
export const trackTab = (tab: string) => send("tab_tapped", { tab });

/** Bucket note length so nothing about the words themselves is sent. */
export const lengthBucket = (text: string): "short" | "medium" | "long" => {
  const n = text.trim().split(/\s+/).length;
  return n <= 10 ? "short" : n <= 40 ? "medium" : "long";
};

/**
 * A/B tests: which version of an experiment this person is in. Returns
 * undefined until PostHog has loaded flags, or with no key, so callers
 * should fall back to the current design.
 */
export function experimentVariant(flag: string): string | undefined {
  if (!initialized) return undefined;
  return client!.variant?.(flag);
}

// ─── Feature events (2026-12-16) ────────────────────────────────────────────
// Same privacy rule as above: what people do, never what they feel or write.
// Letters placed in the sticker book are sent as "letter", never which one,
// since letters together can spell words.

/** A rare daily reward choice was shown, then one reward was kept. */
export const trackStickerPickShown = () => send("sticker_pick_shown");
export const trackStickerPicked = (props: { choice_index: number; is_days_own: boolean; is_decor: boolean }) => send("sticker_picked", props);

/** Decor placed, by type only. */
export const trackDecorPlaced = (decor_type: "letter" | "digit" | "shape") =>
  send("sticker_placed", { kind: "decor", from: "tap", decor_type });

/** Arrange pages sheet closed after moving pages. */
export const trackPagesArranged = (props: { moves: number }) => send("pages_arranged", props);

/** Streak care: a missed day kept the streak alive, or a new seed / R&R day was earned. */
export const trackStreakSaved = (props: { by: "seed" | "rain" }) => send("streak_saved", props);
export const trackSeedEarned = () => send("seed_earned");
export const trackRrDayEarned = () => send("rr_day_earned");
export const trackStreakCareOpened = (props: { from: "header" | "slot" }) => send("streak_care_opened", props);

/** The one quiet slot on home. */
export type HomeSlotKind = "rr_day" | "keep_streak" | "mail_goal" | "gift" | "sticker_gift" | "daily_sticker" | "saver_earned" | "sticker_won" | "getting_started";
export const trackHomeSlotSeen = (kind: HomeSlotKind) => send("home_slot_seen", { kind });
export const trackHomeSlotTapped = (kind: HomeSlotKind) => send("home_slot_tapped", { kind });

/** Friends "Showing up" leaderboard tab. */
export const trackLeaderboardTab = (tab: string) => send("leaderboard_tab", { tab });

/** How many pattern lines showed on History (never what they say). */
export const trackPatternsShown = (count: number) => send("patterns_shown", { count });

/** What helps you (2026-12-31): a strategy opened. A personal one never says which word it came from. */
export const trackStrategyOpened = (props: { kind: "personal" } | { kind: "general"; id: string }) => send("strategy_opened", props);
/** The 988 line on Patterns was tapped. */
export const trackHelpLineTapped = () => send("help_line_tapped");
/** The light offer on the done screen after a hard check-in. */
export const trackHelpsOffer = (action: "shown" | "open" | "dismiss") => send("helps_offer", { action });

/** Reminder switches: email (Sign in screen) and phone notifications. */
export const trackReminderToggle = (props: { channel: "email" | "push"; on: boolean }) => send("reminder_toggle", props);

/** A guest account became a signed-up account. */
export const trackAccountLinked = () => send("account_linked");

/** The "Save your check-ins" card for guests (2026-12-21). */
export const trackGuestNudge = (props: { where: "home" | "done"; action: "shown" | "tapped" | "closed" }) =>
  send("guest_nudge", props);

/** Opened the app from the Check in link in a reminder email (?ref=reminder). */
export const trackOpenedFromReminder = (kind: string) => send("opened_from_reminder", { kind });

/** Opened the app by tapping a phone notification from the server (2026-12-21). */
export const trackOpenedFromPush = (kind: string) => send("opened_from_push", { kind });

/** Phone notifications allowed and the token saved (2026-12-21). */
export const trackPushEnabled = (from: string) => send("push_enabled", { from });
