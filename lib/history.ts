import { supabase } from "@/lib/supabase";

/**
 * Crystal — history queries.
 *
 * One daily_checkin per user per day. Journal entries are optional (1:1 with
 * a daily_checkin when present). History gating: history list is only
 * surfaced on Home once today's daily_checkin exists.
 */

export type HistoryEntry = {
  id: string;
  occurred_at: string;
  /**
   * Which capture mode wrote this entry. Quick captures may have most of
   * the deep-mode fields null; deep captures have the full set filled.
   */
  capture_mode: "quick" | "deep";
  /** Quick Capture only — one of the 7 Roberts primaries, or null if
   *  the user did a "just checking in" quick capture with no emotion. */
  quick_emotion_primary: string | null;
  /** Quick Capture only — optional one-line note. Not a journal (which
   *  requires a journal_entries row); this is inline context. */
  quick_note: string | null;
  // Deep Reflection fields — nullable now that Quick Capture exists.
  mind_score: number | null;
  body_score: number | null;
  heart_score: number | null;
  plutchik_emotion: string | null;
  emotion: {
    primary_name: string;
    primary_color: string;
    secondary_name: string;
    specific_name: string;
  } | null;
  journal: {
    reflection: string | null;
    why_feeling: string | null;
    body_sensations: string | null;
    what_is_hard: string | null;
    what_is_life_giving: string | null;
    what_do_you_need: string | null;
  } | null;
};

/** Start of the current day in local time, as ISO. */
function todayStartIso(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

/**
 * Returns today's daily_checkin row for the user (if any), with journal
 * entry data attached.
 */
export async function fetchTodaysEntry(
  userId: string
): Promise<HistoryEntry | null> {
  const { data, error } = await supabase
    .from("daily_checkins")
    .select(
      `
      id,
      occurred_at,
      capture_mode,
      quick_emotion_primary,
      quick_note,
      mind_score,
      body_score,
      heart_score,
      plutchik_emotion,
      emotion_details (
        name,
        emotion_subcategories (
          name,
          emotion_categories (name, color)
        )
      ),
      journal_entries (
        reflection,
        why_feeling,
        body_sensations,
        what_is_hard,
        what_is_life_giving,
        what_do_you_need
      )
      `
    )
    .eq("user_id", userId)
    .gte("occurred_at", todayStartIso())
    .order("occurred_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  return shapeRow(data);
}

/**
 * Returns all daily_checkin rows for the user, newest first.
 */
export async function fetchAllEntries(userId: string): Promise<HistoryEntry[]> {
  const { data, error } = await supabase
    .from("daily_checkins")
    .select(
      `
      id,
      occurred_at,
      capture_mode,
      quick_emotion_primary,
      quick_note,
      mind_score,
      body_score,
      heart_score,
      plutchik_emotion,
      emotion_details (
        name,
        emotion_subcategories (
          name,
          emotion_categories (name, color)
        )
      ),
      journal_entries (
        reflection,
        why_feeling,
        body_sensations,
        what_is_hard,
        what_is_life_giving,
        what_do_you_need
      )
      `
    )
    .eq("user_id", userId)
    .order("occurred_at", { ascending: false });

  if (error || !data) return [];
  return data.map(shapeRow);
}

// Supabase's nested-select TS shapes are awkward; coerce here so callers get
// a flat HistoryEntry. The actual shape matches the select string above.
function shapeRow(row: any): HistoryEntry {
  const ed = row.emotion_details;
  const sub = ed?.emotion_subcategories;
  const cat = sub?.emotion_categories;
  // PostgREST returns nested rows as arrays for has-many, singletons for has-one.
  // emotion_details / subcategories / categories are has-one chains here.
  const journalArray = Array.isArray(row.journal_entries)
    ? row.journal_entries
    : row.journal_entries
      ? [row.journal_entries]
      : [];
  const journal = journalArray[0] ?? null;

  return {
    id: row.id,
    occurred_at: row.occurred_at,
    capture_mode: (row.capture_mode ?? "deep") as "quick" | "deep",
    quick_emotion_primary: row.quick_emotion_primary ?? null,
    quick_note: row.quick_note ?? null,
    mind_score: row.mind_score ?? null,
    body_score: row.body_score ?? null,
    heart_score: row.heart_score ?? null,
    plutchik_emotion: row.plutchik_emotion ?? null,
    emotion:
      ed && sub && cat
        ? {
            primary_name: cat.name,
            primary_color: cat.color,
            secondary_name: sub.name,
            specific_name: ed.name,
          }
        : null,
    journal: journal
      ? {
          reflection: journal.reflection ?? null,
          why_feeling: journal.why_feeling ?? null,
          body_sensations: journal.body_sensations ?? null,
          what_is_hard: journal.what_is_hard ?? null,
          what_is_life_giving: journal.what_is_life_giving ?? null,
          what_do_you_need: journal.what_do_you_need ?? null,
        }
      : null,
  };
}

/**
 * Counts the current run of consecutive days with at least one daily_checkin.
 *
 * "Grace for today": the streak is still considered alive until the user
 * misses a WHOLE day. So if you checked in yesterday but haven't yet today,
 * your streak still shows (counting from yesterday) instead of dropping to 0
 * the moment the clock rolls past midnight. It only resets once both today
 * AND yesterday are empty. This is what a habit tracker should do — it
 * shouldn't punish you for not having opened the app yet this morning.
 */
export function computeStreak(entries: HistoryEntry[]): number {
  if (entries.length === 0) return 0;

  // Local-day strings for fast set lookup
  const dayKey = (d: Date) =>
    `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

  const days = new Set(entries.map((e) => dayKey(new Date(e.occurred_at))));

  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  // If today isn't logged yet, start counting from yesterday so an unbroken
  // run through yesterday still reads as a live streak.
  if (!days.has(dayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let count = 0;
  while (days.has(dayKey(cursor))) {
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return count;
}

/**
 * Counts consecutive days (including today) where the user actually wrote
 * something in their journal. A row with a journal_entries record but all
 * fields null doesn't count — we need real content for the streak to credit.
 *
 * This is the "real" streak that drives reward unlocks (grape at 2, hat at 5).
 * The plain checkin streak is kept for analytics / display elsewhere.
 */
export function computeJournalStreak(entries: HistoryEntry[]): number {
  if (entries.length === 0) return 0;

  const dayKey = (d: Date) =>
    `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

  const journaledDays = new Set(
    entries
      .filter((e) => journalHasContent(e.journal))
      .map((e) => dayKey(new Date(e.occurred_at)))
  );

  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  // Same "grace for today" rule as computeStreak — don't reset until a full
  // day is missed.
  if (!journaledDays.has(dayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let count = 0;
  while (journaledDays.has(dayKey(cursor))) {
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return count;
}

/** Total number of days the user has journaled real content (all-time). */
export function countJournaledDays(entries: HistoryEntry[]): number {
  return entries.filter((e) => journalHasContent(e.journal)).length;
}

/** Has at least one prompt been written in? */
function journalHasContent(j: HistoryEntry["journal"]): boolean {
  if (!j) return false;
  return Object.values(j).some(
    (v) => typeof v === "string" && v.trim().length > 0
  );
}

/** Friendly date label like "Today", "Yesterday", or "Mon, Jun 9". */
export function formatEntryDate(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const dDay = new Date(d);
  dDay.setHours(0, 0, 0, 0);

  if (dDay.getTime() === today.getTime()) return "Today";
  if (dDay.getTime() === yesterday.getTime()) return "Yesterday";
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/**
 * A saved entry as a check-in draft, for editing it from History
 * (2026-12-09). Emotion slugs are the lowercased names, as elsewhere.
 */
export function entryToDraft(entry: HistoryEntry, withCheckinId: boolean) {
  const j = entry.journal;
  return {
    edit_id: entry.id,
    daily_checkin_id: withCheckinId ? entry.id : undefined,
    mind_score: entry.mind_score ?? undefined,
    body_score: entry.body_score ?? undefined,
    heart_score: entry.heart_score ?? undefined,
    emotion_primary: entry.emotion?.primary_name.toLowerCase(),
    emotion_secondary: entry.emotion?.secondary_name.toLowerCase(),
    emotion_specific: entry.emotion?.specific_name.toLowerCase(),
    plutchik_emotion: entry.plutchik_emotion ?? undefined,
    journal_reflection: j?.reflection ?? undefined,
    journal_why_feeling: j?.why_feeling ?? undefined,
    journal_body_sensations: j?.body_sensations ?? undefined,
    journal_what_is_hard: j?.what_is_hard ?? undefined,
    journal_what_is_life_giving: j?.what_is_life_giving ?? undefined,
    journal_what_do_you_need: j?.what_do_you_need ?? undefined,
  };
}
