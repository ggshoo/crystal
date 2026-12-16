/**
 * Holiday gifts (2026-12-15). A Christmas package shows up for everyone on
 * Dec 22 and can be opened any time through Dec 26. Inside is one saved seed.
 *
 * Opened gifts are saved with the sticker book settings (so they sync), and
 * the days they were opened are kept here so every streak count includes
 * the gift seed.
 */
export type Gift = { id: string; from: Date; until: Date; title: string; inside: "seed" };

export const GIFTS: Gift[] = [
  // Months are 0-based: 11 = December. `until` is the end of Dec 26.
  { id: "xmas-2026", from: new Date(2026, 11, 22), until: new Date(2026, 11, 27), title: "A Christmas package" },
].map((g) => ({ ...g, inside: "seed" as const }));

/** The gift waiting to be opened right now, if any. */
export function giftWaiting(opened: Record<string, string> | undefined, now = new Date()): Gift | null {
  return GIFTS.find((g) => now >= g.from && now < g.until && !opened?.[g.id]) ?? null;
}

// The days gift seeds were opened, for streak counting everywhere.
let giftSeedDays: Date[] = [];
export function setOpenedGifts(opened: Record<string, string> | undefined) {
  giftSeedDays = Object.entries(opened ?? {})
    .filter(([id]) => GIFTS.some((g) => g.id === id && g.inside === "seed"))
    .map(([, at]) => new Date(at))
    .filter((d) => !Number.isNaN(d.getTime()));
}
export const openedGiftSeeds = () => giftSeedDays;
