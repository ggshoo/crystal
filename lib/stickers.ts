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
export type SpecialSticker = "first" | "streak3";

/**
 * Mailed stickers: one arrives for every 7 days in a row (2026-12-02). Each
 * is a different little cartoon and wears a bright yellow star.
 */
export const MAIL_SERIES = [
  "mail-rocket",
  "mail-teacup",
  "mail-cactus",
  "mail-onigiri",
  "mail-mushroom",
  "mail-snail",
  "mail-boat",
  "mail-cat",
] as const;
export type MailSticker = (typeof MAIL_SERIES)[number];

export const MAIL_NAME: Record<MailSticker, string> = {
  "mail-rocket": "Little rocket",
  "mail-teacup": "Warm teacup",
  "mail-cactus": "Brave cactus",
  "mail-onigiri": "Rice ball",
  "mail-mushroom": "Forest mushroom",
  "mail-snail": "Slow snail",
  "mail-boat": "Paper boat",
  "mail-cat": "Sleepy cat",
};

/** Shareable physical stickers (pink ★): mailed to someone you choose. */
export type ShareSticker = "share-heart";
export const SHARE_NAME: Record<ShareSticker, string> = { "share-heart": "Thinking of you" };

export type StickerKind = FeelingSticker | SpecialSticker | MailSticker | ShareSticker;

export type DailySticker = { id: string; kind: FeelingSticker; earned: Date };

/** Physical stickers: yellow ★ (yours) or pink ★ (to send). */
export const isPhysical = (k: string) => k.startsWith("mail-") || k.startsWith("share-");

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
];

export type Stats = {
  total: number;
  longestRun: number;
  /** Letters earned: one per 7 days in a row, across every run. */
  mail: number;
  /** Days in the current run (counting yesterday if today isn't in yet). */
  currentRun: number;
};

/** The mailed sticker for the n-th letter (0-based). */
export const mailSticker = (n: number): MailSticker => MAIL_SERIES[n % MAIL_SERIES.length];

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
  let mail = 0;
  let prev: number | null = null;
  const runs: number[] = [];
  for (const t of days) {
    // Compare calendar days (DST-safe) rather than raw milliseconds.
    const next = prev === null ? null : new Date(prev);
    next?.setDate(next.getDate() + 1);
    if (next && dayKey(next) === dayKey(new Date(t))) {
      run += 1;
    } else {
      if (run) runs.push(run);
      run = 1;
    }
    longest = Math.max(longest, run);
    prev = t;
  }
  if (run) runs.push(run);
  for (const r of runs) mail += Math.floor(r / 7);

  // Is the last run still alive (ends today or yesterday)?
  let currentRun = 0;
  if (prev !== null) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const last = dayKey(new Date(prev));
    if (last === dayKey(today) || last === dayKey(yesterday)) currentRun = runs[runs.length - 1] ?? 0;
  }
  return { total: days.length, longestRun: longest, mail, currentRun };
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

/**
 * When each sticker was first earned (by kind; mailed ones by their series
 * slot). Used to show "earned Dec 3" in the book and to spot new ones.
 */
export function stickerTimeline(entries: HistoryEntry[]): Map<StickerKind, Date> {
  const out = new Map<StickerKind, Date>();
  const sorted = [...entries].sort(
    (a, b) => new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime()
  );
  let run = 0;
  let prevKey: string | null = null;
  for (const e of sorted) {
    const d = new Date(e.occurred_at);
    const k = dayKey(d);
    if (k === prevKey) continue; // one check-in per day
    const prev = prevKey;
    const yesterday = new Date(d);
    yesterday.setDate(d.getDate() - 1);
    run = prev === dayKey(yesterday) ? run + 1 : 1;
    prevKey = k;

    const feeling = stickerForEntry(e);
    if (!out.has(feeling)) out.set(feeling, d);
    if (!out.has("first")) out.set("first", d);
    if (run >= 3 && !out.has("streak3")) out.set("streak3", d);
    // Physical stickers now come only from challenges (2026-12-03).
  }
  return out;
}

/** One ordinary sticker per checked-in day, including repeated feelings. */
export function dailyStickers(entries: HistoryEntry[]): DailySticker[] {
  const sorted = [...entries].sort(
    (a, b) => new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime()
  );
  const seen = new Set<string>();
  const out: DailySticker[] = [];

  for (const entry of sorted) {
    const date = new Date(entry.occurred_at);
    const day = dayKey(date);
    if (seen.has(day)) continue;
    seen.add(day);
    out.push({ id: `day:${day}`, kind: stickerForEntry(entry), earned: date });
  }
  return out;
}

export const ALL_FEELING_STICKERS: FeelingSticker[] = [
  "happy",
  "sad",
  "angry",
  "fearful",
  "surprised",
  "bad",
  "disgusted",
  "checkin",
];

/** Display name for any sticker. */
export function stickerName(kind: StickerKind): string {
  if (kind in FEELING_STICKER_NAME) return FEELING_STICKER_NAME[kind as FeelingSticker];
  if (kind in MAIL_NAME) return MAIL_NAME[kind as MailSticker];
  if (kind in SHARE_NAME) return SHARE_NAME[kind as ShareSticker];
  return SPECIALS.find((s) => s.kind === kind)?.name ?? "Sticker";
}

/** Why a sticker was earned, in a few words. */
export function stickerReason(kind: StickerKind): string {
  const feeling: Partial<Record<StickerKind, string>> = {
    happy: "Happy",
    sad: "Sad",
    angry: "Angry",
    fearful: "Fearful",
    surprised: "Surprised",
    bad: "Bad",
    disgusted: "Disgusted",
    checkin: "Check-in",
  };
  if (feeling[kind]) return feeling[kind]!;
  const special = SPECIALS.find((s) => s.kind === kind);
  if (special) return special.how;
  if (isPhysical(kind)) return "Challenge reward";
  return "";
}
