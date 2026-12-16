import { openedGiftSeeds } from "@/lib/gifts";
import type { HistoryEntry } from "@/lib/history";

/**
 * Streak care (2026-12-15): gentle ways a streak survives a missed day.
 *
 * - Saved seed: every 7 check-in days in a row tucks a seed away (hold up
 *   to 2). A missed day plants one on its own, so the row keeps growing.
 * - R&R day 🌦️ (rain & rest): every 7 days with a check-in (in a row or
 *   not; two check-ins on one day count once) earns one, hold up to 2. A missed day still counts if you
 *   check in the next morning before noon; that uses one.
 *
 * Covered days keep the streak alive but don't add to the count.
 * Everything is worked out from check-in times, so it's the same on every
 * device and nothing extra is stored.
 */
export const SEED_EVERY = 7;
export const SEED_MAX = 2;
export const RAIN_EVERY = 7;
export const RAIN_MAX = 2;
export const RAIN_NOON = 12;

export type Cover = "seed" | "rain";
export type StreakCare = {
  streak: number;
  seeds: number;
  /** Days to the next seed (check-in days in a row). */
  nextSeedIn: number;
  /** R&R days saved up (0 to RAIN_MAX). */
  rains: number;
  /** Check-ins until the next R&R day. */
  nextRainIn: number;
  rainReady: boolean;
  /** Missed days that were covered, by "YYYY-M-D". */
  covered: Map<string, Cover>;
  /** Yesterday was missed and a rain day can still save it this morning. */
  rainWaiting: boolean;
  checkedToday: boolean;
};

const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const startOf = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

export function streakCare(entries: HistoryEntry[], now = new Date(), giftSeeds: Date[] = openedGiftSeeds()): StreakCare {
  const empty: StreakCare = { streak: 0, seeds: 0, nextSeedIn: SEED_EVERY, rains: 0, nextRainIn: RAIN_EVERY, rainReady: false, covered: new Map(), rainWaiting: false, checkedToday: false };
  if (!entries.length) return empty;

  // Earliest check-in time on each day.
  const earliest = new Map<string, Date>();
  for (const e of entries) {
    const t = new Date(e.occurred_at);
    const k = key(t);
    const cur = earliest.get(k);
    if (!cur || t < cur) earliest.set(k, t);
  }
  const first = startOf(new Date(Math.min(...[...earliest.values()].map((d) => d.getTime()))));
  const today = startOf(now);

  let run = 0;
  let inRow = 0;
  let seeds = 0;
  let rains = 0;
  let total = 0;
  const covered = new Map<string, Cover>();
  let rainWaiting = false;

  const giftDays = new Set(giftSeeds.map((g) => key(startOf(g))));
  for (let d = first, i = 0; d <= today; d = addDays(d, 1), i++) {
    const k = key(d);
    // A gift seed (Christmas package) lands the day it's opened, and can go
    // one over the usual limit so it's never wasted.
    if (giftDays.has(k)) seeds = Math.min(SEED_MAX + 1, seeds + 1);
    if (earliest.has(k)) {
      run++;
      inRow++;
      total++;
      if (inRow % SEED_EVERY === 0 && seeds < SEED_MAX) seeds++;
      if (total % RAIN_EVERY === 0) rains = Math.min(RAIN_MAX, rains + 1);
      continue;
    }
    if (d.getTime() === today.getTime()) break; // today isn't over yet
    if (run === 0) continue; // nothing to protect
    const next = earliest.get(key(addDays(d, 1)));
    const isYesterday = addDays(d, 1).getTime() === today.getTime();
    const rainOk = rains > 0;
    // Rain day: the next morning's check-in came before noon.
    if (rainOk && next && next.getHours() < RAIN_NOON) {
      covered.set(k, "rain");
      rains--;
      continue;
    }
    // Yesterday, and this morning is still open: hold it for a rain day.
    if (rainOk && isYesterday && !next && now.getHours() < RAIN_NOON) {
      rainWaiting = true;
      continue;
    }
    if (seeds > 0) {
      seeds--;
      covered.set(k, "seed");
      continue;
    }
    run = 0;
    inRow = 0;
  }

  return {
    streak: run,
    seeds,
    nextSeedIn: SEED_EVERY - (inRow % SEED_EVERY),
    rains,
    nextRainIn: RAIN_EVERY - (total % RAIN_EVERY),
    rainReady: rains > 0,
    covered,
    rainWaiting,
    checkedToday: earliest.has(key(today)),
  };
}
