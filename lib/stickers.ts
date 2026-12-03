/**
 * Crystal — the sticker book (2026-12-02; replaces the backpack).
 *
 * Every check-in earns one sticker for its feeling family. Special stickers
 * mark the first check-in and streak milestones. Everything is worked out
 * from the user's check-in history, so nothing extra is stored and a sticker,
 * once earned, is never taken away by a missed day (only by clearing history).
 */

import { EMOTIONS, findPrimary } from "@/lib/emotions";
import type { HistoryEntry } from "@/lib/history";

/** Feeling stickers, one per core feeling (by slug). */
export type FeelingSticker =
  | "happy"
  | "surprised"
  | "bad"
  | "fearful"
  | "angry"
  | "disgusted"
  | "sad"
  | "checkin"; // a check-in with no feeling picked

/** Special stickers. */
export type SpecialSticker = "first" | "streak3" | "streak7" | "streak14" | "streak30";

export type StickerKind = FeelingSticker | SpecialSticker;

export const FEELING_STICKER_NAME: Record<FeelingSticker, string> = {
  happy: "Little sun",
  surprised: "Starburst",
  bad: "Sleepy moon",
  fearful: "Shy ghost",
  angry: "Tiny flame",
  disgusted: "Sour lime",
  sad: "Rain cloud",
  checkin: "Hello leaf",
};

export const SPECIALS: { kind: SpecialSticker; name: string; how: string; test: (s: Stats) => boolean }[] = [
  { kind: "first", name: "First sprout", how: "Your first check-in", test: (s) => s.total >= 1 },
  { kind: "streak3", name: "Three in a row", how: "3-day streak", test: (s) => s.longestRun >= 3 },
  { kind: "streak7", name: "Cozy hat", how: "7-day streak", test: (s) => s.longestRun >= 7 },
  { kind: "streak14", name: "Rainbow", how: "14-day streak", test: (s) => s.longestRun >= 14 },
  { kind: "streak30", name: "Grape crown", how: "30-day streak", test: (s) => s.longestRun >= 30 },
];

export type Stats = { total: number; longestRun: number };

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Which feeling sticker a check-in earns. */
export function stickerForEntry(e: HistoryEntry): FeelingSticker {
  const byName = e.emotion?.primary_name
    ? EMOTIONS.find((p) => p.name.toLowerCase() === e.emotion!.primary_name.toLowerCase())
    : undefined;
  const slug = byName?.slug ?? findPrimary(e.quick_emotion_primary ?? undefined)?.slug;
  return stickerForPrimary(slug);
}

export function stickerForPrimary(slug?: string | null): FeelingSticker {
  const known: FeelingSticker[] = ["happy", "surprised", "bad", "fearful", "angry", "disgusted", "sad"];
  return slug && (known as string[]).includes(slug) ? (slug as FeelingSticker) : "checkin";
}

/** Total check-in days and the longest run of days in a row, ever. */
export function stickerStats(entries: HistoryEntry[]): Stats {
  const days = Array.from(
    new Set(
      entries.map((e) => {
        const d = new Date(e.occurred_at);
        d.setHours(0, 0, 0, 0);
        return d.getTime();
      })
    )
  ).sort((a, b) => a - b);
  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  for (const t of days) {
    // Compare calendar days (DST-safe) rather than raw milliseconds.
    const next = prev === null ? null : new Date(prev);
    next?.setDate(next.getDate() + 1);
    run = next && dayKey(next) === dayKey(new Date(t)) ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = t;
  }
  return { total: days.length, longestRun: longest };
}

/** Specials earned so far. */
export function earnedSpecials(stats: Stats): SpecialSticker[] {
  return SPECIALS.filter((s) => s.test(stats)).map((s) => s.kind);
}

/** Specials newly earned when going from `before` to `after`. */
export function newSpecials(before: Stats, after: Stats): SpecialSticker[] {
  const had = new Set(earnedSpecials(before));
  return earnedSpecials(after).filter((k) => !had.has(k));
}
