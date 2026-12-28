/**
 * The sticker book (2026-12-07 redesign).
 *
 * - One eligible sticker reward for every day you check in. Most days award
 *   that calendar day's sticker automatically; rare choice days can award a
 *   decor piece or a missed day's sticker. Rewards never depend on feeling.
 * - Milestones for days in a row and for total check-ins (gold rim, no number).
 * - Sticker packs: a page background plus stickers that fit it. Finishing a
 *   pack's challenges opens it; its stickers are then picked one at a time,
 *   one for every 7 check-ins (2026-12-21).
 * - Any background can be used at any time; placed stickers stay put.
 */

import { fondueName, fondueSvg, readFondue } from "@/lib/fondue";
import { cabinSticker } from "@/lib/cabinArt";
import { PARTY_STICKER } from "@/lib/partyArt";
import { type DecorKind, decorInfo, decorSvg, UNLOCKS, unlockName } from "@/lib/decor";
import type { HistoryEntry } from "@/lib/history";
import { BACKGROUND_ART, DAILY, MILESTONES, MOTIFS, PACK_STICKERS, SPARKLE } from "@/lib/stickerArt";
import { SURVEY_STICKER } from "@/lib/survey";

/** scale: drawn bigger (scenes, big items) or smaller (an acorn, a bee) than a plain sticker. */
export type ArtSticker = { id: string; name: string; svg: string; how?: string; date?: Date; scale?: number };
export type DailyPick = number | string;

const pad = (n: number) => String(n).padStart(2, "0");
/** The day a daily sticker id belongs to ("daily:2026-12-10" or "daily:2026-12-10:3"), or null. */
export const stickerDayOf = (id: string): string | null => /^daily:(\d{4}-\d{2}-\d{2})(:\d{1,2})?$/.exec(id)?.[1] ?? null;

export const dayId = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function dailySvg(motif: string, color: string | null, sparkly: number) {
  const m = MOTIFS[motif];
  if (!m) return "";
  const body = m.body.split("__C__").join(color || m.def);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}${sparkly ? SPARKLE : ""}</svg>`;
}

/** The sticker for a calendar day. */
/** A stable per-user roll keeps the reward behavior consistent across refreshes and devices. */
export type DailyRewardMode = "automatic" | "choice" | "special";
const stableRoll = (value: string): number => {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 100;
};

/**
 * Most days award today's sticker automatically. On 5% of days the user may
 * choose among the ordinary daily options; on a different 5%, the choice is
 * a decor piece or a daily sticker from a missed day.
 */
export function dailyRewardMode(d: Date, userId?: string): DailyRewardMode {
  const roll = stableRoll(`${userId ?? "anonymous"}:${dayId(d)}`);
  return roll < 5 ? "special" : roll < 10 ? "choice" : "automatic";
}

/** Pick 1 of 3 on the ordinary choice days. */
export function dailyChoices(d: Date): number[] {
  const n = DAILY[d.getMonth()].items.length;
  const i = Math.min(d.getDate(), n) - 1;
  return [...new Set([i, (i + 11) % n, (i + 22) % n])];
}

/** A pick that keeps the day's decor, letter or number instead of a sticker. */
export const UNLOCK_PICK = 100;
/** Decor, letters and numbers can be earned through rare special choices (they were free before). */
export const DECOR_EARN_FROM = new Date(2026, 11, 16);

/** Decor, letters and numbers earned so far, in order, with the day each came. */
export function earnedUnlocks(entries: HistoryEntry[], picks?: Record<string, DailyPick>, before?: Date): { kind: DecorKind; day: Date }[] {
  const out: { kind: DecorKind; day: Date }[] = [];
  const owned = new Set<DecorKind>();
  for (const d of checkinDays(entries)) {
    if (d < DECOR_EARN_FROM || (before && d >= before)) continue;
    if (picks?.[dayId(d)] !== UNLOCK_PICK) continue;
    const k = UNLOCKS.find((u) => !owned.has(u));
    if (!k) break;
    owned.add(k);
    out.push({ kind: k, day: d });
  }
  return out;
}

/** The decor, letter or number a day can offer: the next one not yet earned. */
export function unlockFor(entries: HistoryEntry[], picks: Record<string, DailyPick> | undefined, d: Date): DecorKind | null {
  const day = new Date(d);
  day.setHours(0, 0, 0, 0);
  if (day < DECOR_EARN_FROM) return null;
  if (picks?.[dayId(day)] === UNLOCK_PICK) {
    // Already kept today: say which one it was.
    return earnedUnlocks(entries, picks).find((u) => dayId(u.day) === dayId(day))?.kind ?? null;
  }
  const owned = new Set(earnedUnlocks(entries, picks, day).map((u) => u.kind));
  return UNLOCKS.find((u) => !owned.has(u)) ?? null;
}

/** The kept decor, letter or number for a day, as a sticker-like item (for the reveal). */
export function unlockSticker(d: Date, kind: DecorKind): ArtSticker {
  return { id: `daily:${dayId(d)}:u:${kind}`, name: unlockName(kind), svg: decorSvg(kind), how: "Decor: yours to use again and again", date: d, scale: 1 };
}

/** The day's sticker; `pick` is a month-list index, or a special missed-day marker. */
export const MISSED_PICK_PREFIX = "missed:";
export const missedPick = (d: Date): string => `${MISSED_PICK_PREFIX}${dayId(d)}`;

/** Read the missed calendar day encoded in a special reward pick. */
export function missedDayFromPick(pick: DailyPick | undefined): Date | null {
  if (typeof pick !== "string" || !pick.startsWith(MISSED_PICK_PREFIX)) return null;
  const [y, m, d] = pick.slice(MISSED_PICK_PREFIX.length).split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
}

/** The most recent day before d on which this person did not check in. */
export function mostRecentMissedDay(entries: HistoryEntry[], d: Date): Date | null {
  const checked = new Set(checkinDays(entries).map(dayId));
  const candidate = new Date(d);
  candidate.setHours(0, 0, 0, 0);
  for (let i = 1; i <= 90; i++) {
    candidate.setDate(candidate.getDate() - 1);
    if (!checked.has(dayId(candidate))) return new Date(candidate);
  }
  return null;
}

/** Resolve either an ordinary daily choice or a missed-day special choice. */
export function dailyFor(d: Date, pick?: DailyPick): ArtSticker {
  const missed = missedDayFromPick(pick);
  if (missed) return dailyFor(missed);
  const set = DAILY[d.getMonth()];
  const own = Math.min(d.getDate(), set.items.length) - 1;
  const idx = typeof pick === "number" && pick >= 0 && pick < set.items.length ? pick : own;
  const [motif, color, name, sparkly, scale] = set.items[idx];
  const id = idx === own ? `daily:${dayId(d)}` : `daily:${dayId(d)}:${idx}`;
  return { id, name, svg: dailySvg(motif, color, sparkly), how: `${set.theme} · ${fmtDay(d)}`, date: d, scale };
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
export function earnedDaily(entries: HistoryEntry[], picks?: Record<string, DailyPick>): ArtSticker[] {
  // Days where the decor, letter or number was kept don't add a sticker.
  return checkinDays(entries)
    .reverse()
    .filter((d) => !(d >= DECOR_EARN_FROM && picks?.[dayId(d)] === UNLOCK_PICK))
    .map((d) => dailyFor(d, picks?.[dayId(d)]));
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

/**
 * Harder goals that climb from pack to pack (2026-12-21). Finishing them opens
 * the pack: its background, and the chance to pick its stickers one at a time.
 * New ids, so goals finished under the old easier rules don't count here.
 */
export const PACKS: Pack[] = [
  {
    id: "farm",
    name: "Farm",
    color: "#D9676A",
    challenges: [
      { id: "farm-streak3", label: "Check in 3 days in a row", kind: "streak", goal: 3 },
      { id: "farm-total7", label: "Check in 7 times", kind: "total", goal: 7 },
    ],
  },
  {
    id: "vineyard",
    name: "Vineyard",
    color: "#9C7BC4",
    challenges: [
      { id: "vineyard-streak7", label: "Check in 7 days in a row", kind: "streak", goal: 7 },
      { id: "vineyard-total20", label: "Check in 20 times", kind: "total", goal: 20 },
      { id: "vineyard-friend1", label: "Add a friend", kind: "friends", goal: 1 },
      { id: "vineyard-note1", label: "Send a friend a note", kind: "notes", goal: 1 },
    ],
  },
  {
    id: "southisland",
    name: "South Island",
    color: "#5DB8C4",
    challenges: [
      { id: "southisland-streak14", label: "Check in 14 days in a row", kind: "streak", goal: 14 },
      { id: "southisland-total40", label: "Check in 40 times", kind: "total", goal: 40 },
      { id: "southisland-friend2", label: "Add 2 friends", kind: "friends", goal: 2 },
      { id: "southisland-note3", label: "Send 3 notes to friends", kind: "notes", goal: 3 },
    ],
  },
  {
    id: "kitchen",
    name: "Kitchen",
    color: "#9DAE94",
    challenges: [
      { id: "kitchen-streak21", label: "Check in 21 days in a row", kind: "streak", goal: 21 },
      { id: "kitchen-total60", label: "Check in 60 times", kind: "total", goal: 60 },
      { id: "kitchen-friend3", label: "Add 3 friends", kind: "friends", goal: 3 },
      { id: "kitchen-note5", label: "Send 5 notes to friends", kind: "notes", goal: 5 },
    ],
  },
];

/** The first day of the new pack rules. */
export const PACK_RULES_FROM = new Date(2026, 11, 22);

/** The old, easier goals. Finishing them gave every sticker in the pack at once. */
const OLD_PACK_GOALS: Record<string, { streak: number; total: number; friends: number; notes: number }> = {
  farm: { streak: 2, total: 5, friends: 0, notes: 0 },
  vineyard: { streak: 5, total: 0, friends: 1, notes: 1 },
  southisland: { streak: 7, total: 15, friends: 2, notes: 3 },
  kitchen: { streak: 7, total: 10, friends: 1, notes: 1 },
};

/**
 * Packs finished under the old rules before the change. Worked out once, the
 * first time a book opens under the new rules, so nobody loses a pack they
 * earned but hadn't opened the book to collect.
 */
export function packsFromOldRules(entries: HistoryEntry[], friends: number, notesSent: number): string[] {
  const s = packStats(entries.filter((e) => new Date(e.occurred_at) < PACK_RULES_FROM));
  return PACKS.map((pk) => pk.id).filter((id) => {
    const g = OLD_PACK_GOALS[id];
    return !!g && s.bestRun >= g.streak && s.total >= g.total && friends >= g.friends && notesSent >= g.notes;
  });
}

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

/** Unlocked: a pack earned or opened before, or one whose challenges are all done. */
export function isUnlocked(pack: Pack, p: PackProgress | null, earned: string[], done: string[] = [], opened: string[] = []): boolean {
  if (pack.starter || earned.includes(pack.id) || opened.includes(pack.id)) return true;
  return !!p && pack.challenges.every((c) => challengeValue(c, p, done) >= c.goal);
}

/** Wide pack pieces (vine rows, the château) are drawn larger so they read
 *  at the same height as other stickers (2026-12-15). */
const PACK_SCALE: Record<string, number> = { "vine-row": 1.6, "vine-row-heavy": 1.6, "vine-row-long": 2.1, chateau: 1.5, "cheese-board": 1.2 };

export function packStickers(packId: string): ArtSticker[] {
  return (PACK_STICKERS[packId] ?? []).map(([slug, name, svg]) => ({
    id: `pack:${packId}:${slug}`,
    name,
    svg,
    how: `${PACKS.find((x) => x.id === packId)?.name} pack`,
    scale: PACK_SCALE[slug] ?? 1,
  }));
}

/** A pack sticker someone picked, and how many check-ins they had then. */
export type PackPick = { id: string; at: number };
/** Check-ins between one pack sticker and the next. */
export const PICK_EVERY = 7;

/** The same picks from two devices, joined, oldest first. */
export function mergePackPicks(a: PackPick[] = [], b: PackPick[] = []): PackPick[] {
  return [...new Map([...a, ...b].map((x) => [x.id, x])).values()].sort((x, y) => x.at - y.at);
}

/** The stickers someone has from a pack: all of them if it was earned under the old rules, else the ones picked. */
export function ownedPackStickers(packId: string, earned: string[], picks: PackPick[] = []): ArtSticker[] {
  const all = packStickers(packId);
  return earned.includes(packId) ? all : all.filter((s) => picks.some((x) => x.id === s.id));
}

/**
 * Check-ins left until the next pick; 0 means one is ready. Picks don't pile
 * up: a ready one waits, and the count starts again once it's used.
 */
export function checkinsToNextPick(total: number, picks: PackPick[] = []): number {
  const last = picks.reduce((n, x) => Math.max(n, x.at), 0);
  return Math.max(0, last + PICK_EVERY - total);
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
export const isCurrentSticker = (id: string) => /^(daily:|ms:|pack:|mail-|note:|gift:|decor:)/.test(id);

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
  // A sticker a friend gave me (2026-12-16): "gift:<gift id>:<their sticker id>".
  // Since 2026-12-28 any kind but notes, milestones and decor, and a gift can be given on.
  if (id.startsWith("gift:")) {
    const inner = id.split(":").slice(2).join(":");
    const a = /^(daily|pack|party|survey|gift):/.test(inner) ? stickerById(inner) : null;
    return a ? { ...a, id, how: "A gift from a friend" } : null;
  }
  if (id.startsWith("daily:")) {
    const [date, pick, kind] = id.slice(6).split(":");
    if (pick === "u" && kind) {
      const [y, m, d] = date.split("-").map(Number);
      return unlockSticker(new Date(y, m - 1, d), kind as DecorKind);
    }
    const [y, m, d] = date.split("-").map(Number);
    if (!y || !m || !d) return null;
    return dailyFor(new Date(y, m - 1, d), pick != null ? Number(pick) : undefined);
  }
  // The survey thank-you sticker (2026-12-28): "survey:<survey id>".
  if (id.startsWith("survey:")) return { id, name: SURVEY_STICKER.name, svg: SURVEY_STICKER.svg, how: SURVEY_STICKER.how };
  // Sticker Party stickers (2026-12-16): "party:<party id>:<slug>".
  if (id.startsWith("party:")) {
    const slug = id.split(":")[2] ?? "";
    // A fondue stick you built (2026-12-19): the recipe is in the id.
    if (slug === "fondue-stick" && id.split(":")[3]) {
      const f = readFondue(id.split(":").slice(3).join(":"));
      if (f) return { id, name: fondueName(f.items, f.dip), svg: fondueSvg(f.items, f.dip), how: "Made at the Fondue Fountain" };
    }
    // A collectible (2026-12-21): the color you picked is in the id.
    const a = slug.startsWith("cabin-") ? cabinSticker(slug.slice(6), id.split(":")[3]) : PARTY_STICKER[slug];
    return a ? { id, name: a.name, svg: a.svg, how: "From The Christmas Sticker Party" } : null;
  }
  if (id.startsWith("ms:")) {
    const m = MILESTONES.find((x) => x.id === id);
    return m ? { id, name: m.name, svg: m.svg, how: m.how } : null;
  }
  if (id.startsWith("decor:")) {
    const d = decorInfo(id);
    return d ? { id, name: d.name, svg: decorSvg(d.kind), how: "Decor: use it as often as you like", scale: 1 } : null;
  }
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
    if (need <= 2) options.push({ days: need, text: `${days(need)} to open the ${pk.name} pack.`, pack: pk.id, sticker: packStickers(pk.id)[0]?.id ?? "" });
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
