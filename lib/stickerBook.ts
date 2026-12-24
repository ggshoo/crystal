import AsyncStorage from "@react-native-async-storage/async-storage";

import type { NoteInfo } from "@/lib/noteStickers";

import type { DailyPick, PackPick } from "@/lib/book";

/**
 * A sticker stuck in the book. `id` is a new-style id (daily:…, ms:…, pack:…)
 * or an older sticker kind; `page` is 0..pages-1; x, y are 0..1 of the page size.
 * size: how much bigger or smaller it was made (1 = normal, 0.5 to 2.5).
 * note: what a friend's note says, kept with it so it shows wherever the book is seen.
 */
/** w: how much wider a decor strip or frame is drawn (1 to 4, 2026-12-15). */
export type Placed = { id: string; page: number; x: number; y: number; rot: number; size?: number; w?: number; note?: NoteInfo };

/**
 * Book settings ride along in the synced page list as one extra entry with
 * this id, so they follow the user to other devices. It is never drawn.
 */
export const SETTINGS_ID = "__book";

/** Older saves used `kind` and had a single page. */
/**
 * One page shape everywhere (2026-12-15): 3 wide by 4 tall, on phones and
 * computers alike, with stickers sized as a share of the page width. So a
 * sticker sits in the same spot, at the same size, on every screen.
 */
export const PAGE_RATIO = 4 / 3;
export const STICKER_FRAC = 0.28;

export function normalizePlaced(list: unknown): Placed[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((p) => (p as { id?: string } | null)?.id !== SETTINGS_ID)
    .map((p) => {
      const o = p as { id?: string; kind?: string; page?: number; x?: number; y?: number; rot?: number; size?: number; w?: number; note?: NoteInfo };
      const id = o.id ?? o.kind;
      if (!id) return null;
      const placed: Placed = { id, page: o.page ?? 0, x: o.x ?? 0.5, y: o.y ?? 0.5, rot: o.rot ?? 0 };
      if (typeof o.size === "number" && o.size !== 1) placed.size = Math.min(2.5, Math.max(0.2, o.size));
      if (typeof o.w === "number" && o.w !== 1) placed.w = Math.min(4, Math.max(1, o.w));
      if (o.note && typeof o.note.body === "string") placed.note = { body: o.note.body, from: String(o.note.from ?? ""), date: String(o.note.date ?? "") };
      return placed;
    })
    .filter((p): p is Placed => !!p);
}

/** Book settings kept on this device: title, a background per spread, packs unlocked. */
/** earned: packs unlocked through challenges; done: challenge ids finished. (`unlocked` is from the first version and no longer used.) */
/** pages: how many pages the book has, 4 to 10, added two at a time (2026-12-09). */
/**
 * privatePages: page indexes (from 0) friends can't see; the rest are
 * public (2026-12-10).
 * share: for a friend you've set up one by one, exactly the pages they can
 * see, by friend id. Overrides privatePages for that friend.
 */
export type BookSettings = {
  title: string;
  bgs: string[];
  unlocked: string[];
  earned: string[];
  done: string[];
  pages?: number;
  privatePages?: number[];
  share?: Record<string, number[]>;
  /** The reward kept for a day, by date "YYYY-MM-DD" (2026-12-15). */
  picks?: Record<string, DailyPick>;
  /** Holiday gifts opened, by gift id, with when (2026-12-15). */
  gifts?: Record<string, string>;
  /** Packs opened under the rules from 2026-12-21. `earned` packs came whole, before that. */
  opened?: string[];
  /** Pack stickers picked one at a time (2026-12-21). */
  packPicks?: PackPick[];
};
export const MAX_PAGES = 10;
const settingsKey = (userId: string) => `crystal.bookSettings.${userId}`;
export async function loadSettings(userId: string): Promise<BookSettings> {
  const base: BookSettings = { title: "My Sticker Book", bgs: ["blank", "blank"], unlocked: [], earned: [], done: [] };
  try {
    const v = await AsyncStorage.getItem(settingsKey(userId));
    return v ? { ...base, ...(JSON.parse(v) as Partial<BookSettings>) } : base;
  } catch {
    return base;
  }
}
export async function saveSettings(userId: string, s: BookSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(settingsKey(userId), JSON.stringify(s));
  } catch {
    // best effort
  }
}

const key = (userId: string) => `crystal.stickerBook.${userId}`;
const seenKey = (userId: string) => `crystal.stickersSeen.${userId}`;

export async function loadPage(userId: string): Promise<Placed[]> {
  try {
    const v = await AsyncStorage.getItem(key(userId));
    return v ? normalizePlaced(JSON.parse(v)) : [];
  } catch {
    return [];
  }
}

export async function savePage(userId: string, placed: Placed[]): Promise<void> {
  try {
    await AsyncStorage.setItem(key(userId), JSON.stringify(placed));
  } catch {
    // best effort
  }
}

/** Stickers the user has already been told about (for the home announcement). */
export async function loadSeen(userId: string): Promise<Set<string> | null> {
  try {
    const v = await AsyncStorage.getItem(seenKey(userId));
    return v ? new Set(JSON.parse(v) as string[]) : null;
  } catch {
    return null;
  }
}

export async function saveSeen(userId: string, kinds: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(seenKey(userId), JSON.stringify(kinds));
  } catch {
    // best effort
  }
}

const introKey = (userId: string) => `crystal.stickerBookIntro.${userId}`;

/** Whether the sticker book's first-visit intro has been shown. */
export async function introSeen(userId: string): Promise<boolean> {
  try {
    return !!(await AsyncStorage.getItem(introKey(userId)));
  } catch {
    return true;
  }
}

export async function markIntroSeen(userId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(introKey(userId), "1");
  } catch {
    // best effort
  }
}
