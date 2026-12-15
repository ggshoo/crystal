import type { HistoryEntry } from "@/lib/history";

/**
 * Streak care (2026-12-15): gentle ways a streak survives a missed day.
 *
 * - Saved seed 🌱: every 7 check-in days in a row tucks a seed away (hold up
 *   to 2). A missed day plants one on its own, so the row keeps growing.
 * - R&R day 🌦️ (rain & rest): once a week, a missed day still counts if you check in the
 *   next morning before noon. A sunny shower watered the garden for you.
 *
 * Covered days keep the streak alive but don't add to the count.
 * Everything is worked out from check-in times, so it's the same on every
 * device and nothing extra is stored.
 */
export const SEED_EVERY = 7;
export const SEED_MAX = 2;
export const RAIN_GAP = 7;
export const RAIN_NOON = 12;

export type Cover = "seed" | "rain";
export type StreakCare = {
  streak: number;
  seeds: number;
  /** Days to the next seed (check-in days in a row). */
  nextSeedIn: number;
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

export function streakCare(entries: HistoryEntry[], now = new Date()): StreakCare {
  const empty: StreakCare = { streak: 0, seeds: 0, nextSeedIn: SEED_EVERY, rainReady: true, covered: new Map(), rainWaiting: false, checkedToday: false };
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
  let lastRain = -Infinity;
  const covered = new Map<string, Cover>();
  let rainWaiting = false;

  for (let d = first, i = 0; d <= today; d = addDays(d, 1), i++) {
    const k = key(d);
    if (earliest.has(k)) {
      run++;
      inRow++;
      if (inRow % SEED_EVERY === 0) seeds = Math.min(SEED_MAX, seeds + 1);
      continue;
    }
    if (d.getTime() === today.getTime()) break; // today isn't over yet
    if (run === 0) continue; // nothing to protect
    const next = earliest.get(key(addDays(d, 1)));
    const isYesterday = addDays(d, 1).getTime() === today.getTime();
    const rainOk = i - lastRain >= RAIN_GAP;
    // Rain day: the next morning's check-in came before noon.
    if (rainOk && next && next.getHours() < RAIN_NOON) {
      covered.set(k, "rain");
      lastRain = i;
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

  const todayIdx = Math.round((today.getTime() - first.getTime()) / 86_400_000);
  return {
    streak: run,
    seeds,
    nextSeedIn: SEED_EVERY - (inRow % SEED_EVERY),
    rainReady: todayIdx - lastRain >= RAIN_GAP,
    covered,
    rainWaiting,
    checkedToday: earliest.has(key(today)),
  };
}
