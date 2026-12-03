import AsyncStorage from "@react-native-async-storage/async-storage";

import type { StickerKind } from "@/lib/stickers";

/** A sticker stuck on the book page. x, y are 0..1 of the page size. */
export type Placed = { kind: StickerKind; x: number; y: number; rot: number };

const key = (userId: string) => `crystal.stickerBook.${userId}`;
const seenKey = (userId: string) => `crystal.stickersSeen.${userId}`;

export async function loadPage(userId: string): Promise<Placed[]> {
  try {
    const v = await AsyncStorage.getItem(key(userId));
    return v ? (JSON.parse(v) as Placed[]) : [];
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
