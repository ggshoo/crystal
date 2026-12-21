import type { Challenge } from "@/lib/challenges";

/**
 * The check-in's celebration (streak count-up + stickers), worked out when
 * the check-in saves and shown after the journal (2026-12-03: the app goes
 * straight from the check-in to journaling).
 */
export type Celebration = {
  streakFrom: number;
  streakTo: number;
  /** feeling = today's daily sticker id; specials = milestone ids reached today;
   *  won = the physical sticker challenge this check-in finished. */
  earned: { feeling: string; isNew: boolean; specials: string[]; won: Challenge | null } | null;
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
