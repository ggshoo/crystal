/**
 * The sticker book (2026-12-07 redesign).
 *
 * - One sticker for every day you check in. Each calendar day has its own
 *   sticker, grouped into seasonal monthly sets. It never depends on which
 *   feeling you picked.
 * - Milestones for days in a row and for total check-ins (gold rim, no number).
 * - Sticker packs: a page background plus stickers that fit it. Farm is open
 *   to everyone; the others unlock by finishing their 3–5 challenges.
 * - Any background can be used at any time; placed stickers stay put.
 */

import type { HistoryEntry } from "@/lib/history";
import { BACKGROUND_ART, DAILY, MILESTONES, MOTIFS, PACK_STICKERS, SPARKLE } from "@/lib/stickerArt";

/** scale: drawn bigger (scenes, big items) or smaller (an acorn, a bee) than a plain sticker. */
export type ArtSticker = { id: string; name: string; svg: string; how?: string; date?: Date; scale?: number };

const pad = (n: number) => String(n).padStart(2, "0");
export const dayId = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function dailySvg(motif: string, color: string | null, sparkly: number) {
  const m = MOTIFS[motif];
  if (!m) return "";
  const body = m.body.split("__C__").join(color || m.def);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}${sparkly ? SPARKLE : ""}</svg>`;
}

/** Birthday sticker (2026-12-11): earned by checking in on your birthday,
 *  one per year. A little cake with a candle and the grape's face. */
const BDAY_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
  '<path d="M50 14 c-4 6 -4 10 0 12 c4 -2 4 -6 0 -12z" fill="#FFB547" stroke="#4A3448" stroke-width="2" stroke-linejoin="round"/>' +
  '<rect x="47" y="26" width="6" height="14" rx="2" fill="#F7A8B8" stroke="#4A3448" stroke-width="2"/>' +
  '<path d="M24 46 h52 v12 c0 3 -2 5 -5 5 h-42 c-3 0 -5 -2 -5 -5z" fill="#CDB6EA" stroke="#4A3448" stroke-width="2.6" stroke-linejoin="round"/>' +
  '<path d="M24 50 c6 6 10 6 13 0 c3 6 10 6 13 0 c3 6 10 6 13 0 c3 6 10 6 13 0" fill="none" stroke="#FFF6E3" stroke-width="3" stroke-linecap="round"/>' +
  '<path d="M18 63 h64 v14 c0 3 -2 5 -5 5 h-54 c-3 0 -5 -2 -5 -5z" fill="#F7A8B8" stroke="#4A3448" stroke-width="2.6" stroke-linejoin="round"/>' +
  '<circle cx="44" cy="71" r="1.9" fill="#4A3448"/><circle cx="56" cy="71" r="1.9" fill="#4A3448"/>' +
  '<path d="M47 75 q3 3 6 0" fill="none" stroke="#4A3448" stroke-width="2" stroke-linecap="round"/>' +
  '<ellipse cx="39" cy="74" rx="2.6" ry="1.5" fill="#E77B95"/><ellipse cx="61" cy="74" rx="2.6" ry="1.5" fill="#E77B95"/>' +
  '<path d="M14 36 l3 3 M86 34 l-3 3 M20 24 l2 0 M80 22 l2 0" stroke="#D9A93A" stroke-width="2.4" stroke-linecap="round"/>' +
  "</svg>";
export function birthdaySticker(year: number): ArtSticker {
  return { id: `bday:${year}`, name: `Birthday ${year}`, svg: BDAY_SVG, how: "Checked in on your birthday", scale: 1.1 };
}
/** Birthday stickers earned: a check-in on that day, each year. */
export function earnedBirthdays(entries: HistoryEntry[], birthday?: string | null): ArtSticker[] {
  if (!birthday) return [];
  const years = new Set<number>();
  for (const e of entries) {
    const d = new Date(e.occurred_at);
    const md = `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (md === birthday) years.add(d.getFullYear());
  }
  return [...years].sort().map(birthdaySticker);
}

/** The sticker for a calendar day. */
export function dailyFor(d: Date): ArtSticker {
  const set = DAILY[d.getMonth()];
  const [motif, color, name, sparkly, scale] = set.items[Math.min(d.getDate(), set.items.length) - 1];
  return { id: `daily:${dayId(d)}`, name, svg: dailySvg(motif, color, sparkly), how: `${set.theme} · ${fmtDay(d)}`, date: d, scale };
}

export const fmtDay = (d: Date) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Distinct check-in days, oldest first (local midnight). */
function checkinDays(entries: HistoryEntry[]): Date[] {
  const seen = new Map<string, Date>();
  for (const e of entries) {
    const d = new Date(e.occurred_at);
    d.setHours(0, 0, 0, 0);
    seen.set(dayId(d), d);
  }
  return [...seen.values()].sort((a, b) => a.getTime() - b.getTime());
}

/** Every daily sticker earned, newest first. */
export function earnedDaily(entries: HistoryEntry[]): ArtSticker[] {
  return checkinDays(entries).reverse().map(dailyFor);
}

export type BookStats = { total: number; longestRun: number };

/**
 * Pack challenges count only what happens from the day the new sticker book
 * launched, so every pack is earned through new check-ins, friends and notes.
 */
export const PACKS_START = new Date(2026, 11, 7);
const sinceStart = (entries: HistoryEntry[]) => entries.filter((e) => new Date(e.occurred_at) >= PACKS_START);

/** Check-ins, best streak and current streak since packs started. */
export function packStats(entries: HistoryEntry[]): { total: number; bestRun: number; runNow: number } {
  const days = checkinDays(sinceStart(entries));
  let run = 0;
  let best = 0;
  let prev: Date | null = null;
  for (const d of days) {
    const next = prev ? new Date(prev) : null;
    next?.setDate(next.getDate() + 1);
    run = next && dayId(next) === dayId(d) ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  // The streak is still going if the last check-in was today or yesterday.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const alive = !!prev && (dayId(prev) === dayId(today) || dayId(prev) === dayId(yesterday));
  return { total: days.length, bestRun: best, runNow: alive ? run : 0 };
}

/** Milestones earned, with the day each was reached. */
export function earnedMilestones(entries: HistoryEntry[]): ArtSticker[] {
  const days = checkinDays(entries);
  const reached = new Map<string, Date>();
  let run = 0;
  let prev: Date | null = null;
  days.forEach((d, i) => {
    const next = prev ? new Date(prev) : null;
    next?.setDate(next.getDate() + 1);
    run = next && dayId(next) === dayId(d) ? run + 1 : 1;
    prev = d;
    for (const m of MILESTONES) {
      if (reached.has(m.id)) continue;
      if ((m.kind === "streak" && run >= m.n) || (m.kind === "total" && i + 1 >= m.n)) reached.set(m.id, d);
    }
  });
  return MILESTONES.filter((m) => reached.has(m.id)).map((m) => ({ id: m.id, name: m.name, svg: m.svg, how: m.how, date: reached.get(m.id) }));
}

/** The next milestone still to come (for the dashed placeholder). */
export function nextMilestone(earned: ArtSticker[]): { n: number; how: string } | null {
  const have = new Set(earned.map((e) => e.id));
  const next = MILESTONES.find((m) => m.kind === "streak" && !have.has(m.id));
  return next ? { n: next.n, how: next.how } : null;
}

export function bookStats(entries: HistoryEntry[]): BookStats {
  const days = checkinDays(entries);
  let run = 0;
  let longest = 0;
  let prev: Date | null = null;
  for (const d of days) {
    const next = prev ? new Date(prev) : null;
    next?.setDate(next.getDate() + 1);
    run = next && dayId(next) === dayId(d) ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  return { total: days.length, longestRun: longest };
}

/** Every daily design, month by month (index 0 = January), for the full list. */
export function dailyDesigns(year: number): { month: string; theme: string; days: ArtSticker[] }[] {
  return DAILY.map((set, m) => {
    const n = new Date(year, m + 1, 0).getDate();
    return { month: set.month, theme: set.theme, days: Array.from({ length: n }, (_, i) => dailyFor(new Date(year, m, i + 1))) };
  });
}
/** "M-D" for every calendar day the user has checked in (any year). */
export function earnedDays(entries: HistoryEntry[]): Set<string> {
  return new Set(entries.map((e) => {
    const d = new Date(e.occurred_at);
    return `${d.getMonth()}-${d.getDate()}`;
  }));
}
export const MILESTONE_LIST = MILESTONES;

// ─── Packs ──────────────────────────────────────────────────────────────────

export type PackChallenge = { id: string; label: string; kind: "streak" | "total" | "friends" | "notes"; goal: number };
export type Pack = { id: string; name: string; color: string; starter?: boolean; challenges: PackChallenge[] };

export const PACKS: Pack[] = [
  // Every pack is earned, Farm included (2026-12-09). Farm's challenges are
  // the easy first ones, so a new person gets it in their first few days.
  {
    id: "farm",
    name: "Farm",
    color: "#D9676A",
    challenges: [
      { id: "f1", label: "Check in 2 days in a row", kind: "streak", goal: 2 },
      { id: "f2", label: "Check in 3 times", kind: "total", goal: 3 },
      { id: "f3", label: "Check in 5 times", kind: "total", goal: 5 },
    ],
  },
  {
    id: "vineyard",
    name: "Vineyard",
    color: "#9C7BC4",
    challenges: [
      { id: "v1", label: "Check in 3 days in a row", kind: "streak", goal: 3 },
      { id: "v2", label: "Add a friend", kind: "friends", goal: 1 },
      { id: "v3", label: "Send a friend a note", kind: "notes", goal: 1 },
      { id: "v4", label: "Check in 5 days in a row", kind: "streak", goal: 5 },
    ],
  },
  {
    id: "southisland",
    name: "South Island",
    color: "#5DB8C4",
    challenges: [
      { id: "s1", label: "Check in 7 days in a row", kind: "streak", goal: 7 },
      { id: "s2", label: "Check in 15 times", kind: "total", goal: 15 },
      { id: "s3", label: "Add 2 friends", kind: "friends", goal: 2 },
      { id: "s4", label: "Send 3 notes to friends", kind: "notes", goal: 3 },
    ],
  },
  {
    id: "kitchen",
    name: "Kitchen",
    color: "#9DAE94",
    challenges: [
      { id: "k1", label: "Check in 5 days in a row", kind: "streak", goal: 5 },
      { id: "k2", label: "Check in 10 times", kind: "total", goal: 10 },
      { id: "k3", label: "Add a friend", kind: "friends", goal: 1 },
      { id: "k4", label: "Send a friend a note", kind: "notes", goal: 1 },
      { id: "k5", label: "Check in 7 days in a row", kind: "streak", goal: 7 },
    ],
  },
];

export type PackProgress = { total: number; bestRun: number; runNow: number; friends: number; notesSent: number };

/** Progress on one challenge (0..goal). A streak shows the run going now. */
export function challengeValue(c: PackChallenge, p: PackProgress, done: string[] = []): number {
  if (done.includes(c.id)) return c.goal;
  const v =
    c.kind === "streak"
      ? p.bestRun >= c.goal
        ? c.goal
        : p.runNow
      : c.kind === "total"
        ? p.total
        : c.kind === "friends"
          ? p.friends
          : p.notesSent;
  return Math.min(v, c.goal);
}

/** Unlocked: a pack earned before, or one whose challenges are all done. */
export function isUnlocked(pack: Pack, p: PackProgress | null, earned: string[], done: string[] = []): boolean {
  if (pack.starter || earned.includes(pack.id)) return true;
  return !!p && pack.challenges.every((c) => challengeValue(c, p, done) >= c.goal);
}

export function packStickers(packId: string): ArtSticker[] {
  return (PACK_STICKERS[packId] ?? []).map(([slug, name, svg]) => ({ id: `pack:${packId}:${slug}`, name, svg, how: `${PACKS.find((x) => x.id === packId)?.name} pack` }));
}

// ─── Backgrounds ────────────────────────────────────────────────────────────

export type Background = { id: string; name: string; pack?: string };
export const BACKGROUNDS: Background[] = [
  { id: "grid", name: "Grid" },
  { id: "blank", name: "Blank" },
  { id: "farm", name: "Farm", pack: "farm" },
  { id: "vineyard", name: "Vineyard", pack: "vineyard" },
  { id: "southisland", name: "South Island", pack: "southisland" },
  { id: "kitchen", name: "Kitchen", pack: "kitchen" },
];
/** Ids that belong to the current sticker book (old feeling stickers don't). */
export const isCurrentSticker = (id: string) => /^(daily:|ms:|pack:|mail-|note:)/.test(id);

export const backgroundArt = (id: string): string | null => BACKGROUND_ART[id] ?? null;

// ─── Lookup ─────────────────────────────────────────────────────────────────

/** How much bigger or smaller than a plain sticker this one is drawn. */
export const stickerScale = (id: string) => stickerById(id)?.scale ?? 1;

/** Art for any new-style sticker id, or null for the older kinds. */
/**
 * A note from a friend, as a sticker (2026-12-09): a little folded card with
 * washi tape and a heart. The words show when you tap it, never in the art,
 * so a friend looking at your book can't read your notes.
 */
export const NOTE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g transform="rotate(-4 50 52)"><rect x="14" y="22" width="72" height="60" rx="6" fill="#FFFDF6" stroke="#4A3448" stroke-width="2.6"/><path d="M14 30 L50 56 L86 30" fill="none" stroke="#E4D6BC" stroke-width="2.2" stroke-linejoin="round"/><path d="M24 64 H60 M24 72 H50" stroke="#CDB6EA" stroke-width="3" stroke-linecap="round"/><path d="M70 66 c-4 -5 -11 -1 -7 5 l7 7 l7 -7 c4 -6 -3 -10 -7 -5 z" fill="#F5A7B8" stroke="#4A3448" stroke-width="1.8" stroke-linejoin="round"/></g><rect x="36" y="12" width="28" height="13" rx="2" fill="#CDB6EA" opacity="0.85" transform="rotate(6 50 18)"/></svg>`;

export function stickerById(id: string): ArtSticker | null {
  if (id.startsWith("note:")) return { id, name: "A note from a friend", svg: NOTE_SVG, scale: 1.1 };
  if (id.startsWith("daily:")) {
    const [y, m, d] = id.slice(6).split("-").map(Number);
    if (!y || !m || !d) return null;
    return dailyFor(new Date(y, m - 1, d));
  }
  if (id.startsWith("ms:")) {
    const m = MILESTONES.find((x) => x.id === id);
    return m ? { id, name: m.name, svg: m.svg, how: m.how } : null;
  }
  if (id.startsWith("bday:")) return birthdaySticker(Number(id.slice(5)));
  if (id.startsWith("pack:")) {
    const [, pack] = id.split(":");
    return packStickers(pack).find((s) => s.id === id) ?? null;
  }
  return null;
}

/**
 * The goal closest to done, for the home screen after a check-in
 * (2026-12-09): a pack whose remaining challenges are all about checking in,
 * or a streak sticker, if it's at most two days away. Null otherwise.
 */
export function closeGoal(
  entries: HistoryEntry[],
  earned: string[],
  done: string[]
): { text: string; days: number; sticker: string; pack?: string } | null {
  const days = (n: number) => (n === 1 ? "Check in tomorrow" : `${n} more days`);
  // `sticker` is what home shows, blurred, next to the days left (2026-12-11).
  const options: { days: number; text: string; sticker: string; pack?: string }[] = [];

  // Packs: only when nothing but check-ins stands in the way.
  const p: PackProgress = { ...packStats(entries), friends: 0, notesSent: 0 };
  for (const pk of PACKS) {
    if (earned.includes(pk.id)) continue;
    const left = pk.challenges.filter((c) => challengeValue(c, p, done) < c.goal);
    if (!left.length || left.some((c) => c.kind !== "streak" && c.kind !== "total")) continue;
    const need = Math.max(...left.map((c) => c.goal - challengeValue(c, p, done)));
    if (need <= 2) options.push({ days: need, text: `${days(need)} to unlock the ${pk.name} pack.`, pack: pk.id, sticker: packStickers(pk.id)[0]?.id ?? "" });
  }

  // Streak stickers.
  const all = checkinDays(entries);
  let run = 0;
  for (let i = all.length - 1; i >= 0; i--) {
    const want = new Date();
    want.setHours(0, 0, 0, 0);
    want.setDate(want.getDate() - run);
    if (dayId(all[i]) !== dayId(want)) break;
    run++;
  }
  const have = new Set(earnedMilestones(entries).map((m) => m.id));
  const nextMs = MILESTONES.find((m) => m.kind === "streak" && !have.has(m.id) && m.n > run);
  if (nextMs && nextMs.n - run <= 2) options.push({ days: nextMs.n - run, text: `${days(nextMs.n - run)} for your ${nextMs.name} sticker.`, sticker: nextMs.id });

  options.sort((a, b) => a.days - b.days);
  return options[0] ?? null;
}
