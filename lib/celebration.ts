import type { SpecialSticker, StickerKind } from "@/lib/stickers";

/**
 * The check-in's celebration (streak count-up + stickers), worked out when
 * the check-in saves and shown after the journal (2026-12-03: the app goes
 * straight from the check-in to journaling).
 */
export type Celebration = {
  streakFrom: number;
  streakTo: number;
  earned: { feeling: StickerKind; isNew: boolean; specials: SpecialSticker[]; mail: boolean } | null;
};

let pending: Celebration | null = null;

export const setCelebration = (c: Celebration) => {
  pending = c;
};
export const takeCelebration = (): Celebration | null => {
  const c = pending;
  pending = null;
  return c;
};
export const hasCelebration = () => pending !== null;
