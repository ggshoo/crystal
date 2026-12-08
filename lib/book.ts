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

// ─── Packs ──────────────────────────────────────────────────────────────────

export type PackChallenge = { id: string; label: string; kind: "streak" | "total" | "friends" | "notes"; goal: number };
export type Pack = { id: string; name: string; color: string; starter?: boolean; challenges: PackChallenge[] };

export const PACKS: Pack[] = [
  { id: "farm", name: "Farm", color: "#D9676A", starter: true, challenges: [] },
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

export type PackProgress = BookStats & { friends: number; notesSent: number };

export function challengeValue(c: PackChallenge, p: PackProgress): number {
  const v = c.kind === "streak" ? p.longestRun : c.kind === "total" ? p.total : c.kind === "friends" ? p.friends : p.notesSent;
  return Math.min(v, c.goal);
}

/** Unlocked: the starter pack, a pack whose challenges are all done, or one unlocked before. */
export function isUnlocked(pack: Pack, p: PackProgress | null, saved: string[]): boolean {
  if (pack.starter || saved.includes(pack.id)) return true;
  return !!p && pack.challenges.every((c) => challengeValue(c, p) >= c.goal);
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
export const backgroundArt = (id: string): string | null => BACKGROUND_ART[id] ?? null;

// ─── Lookup ─────────────────────────────────────────────────────────────────

/** How much bigger or smaller than a plain sticker this one is drawn. */
export const stickerScale = (id: string) => stickerById(id)?.scale ?? 1;

/** Art for any new-style sticker id, or null for the older kinds. */
export function stickerById(id: string): ArtSticker | null {
  if (id.startsWith("daily:")) {
    const [y, m, d] = id.slice(6).split("-").map(Number);
    if (!y || !m || !d) return null;
    return dailyFor(new Date(y, m - 1, d));
  }
  if (id.startsWith("ms:")) {
    const m = MILESTONES.find((x) => x.id === id);
    return m ? { id, name: m.name, svg: m.svg, how: m.how } : null;
  }
  if (id.startsWith("pack:")) {
    const [, pack] = id.split(":");
    return packStickers(pack).find((s) => s.id === id) ?? null;
  }
  return null;
}
