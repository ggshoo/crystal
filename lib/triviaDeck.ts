/**
 * Crystal — the Trivia Tent's deck (2026-12-19). Each game is 10 questions
 * from that level's 50. You don't see a question again until you've seen all
 * 50; then the deck starts over. Answers are shuffled each time. Seen
 * questions are kept on this device, per account and level.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

import { TRIVIA_BANK, type TriviaQuestion } from "@/lib/partyTriviaBank";

export const TRIVIA_PER_GAME = 10;
/** Right answers needed in one game for the Trivia Star sticker (2026-12-20, was 5). Matches migration 036. */
export const TRIVIA_STICKER_AT = 8;
type Level = "easy" | "hard";
const key = (uid: string, level: Level) => `crystal.trivia.seen.${uid}.${level}`;

const shuffle = <T,>(a: T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/** Pick which questions (by place in the list) come next. Pure, for testing. */
export function nextDeck(total: number, seen: number[], n = TRIVIA_PER_GAME): { pick: number[]; seen: number[] } {
  const seenSet = new Set(seen.filter((i) => i >= 0 && i < total));
  const fresh = shuffle([...Array(total).keys()].filter((i) => !seenSet.has(i)));
  if (fresh.length >= n) {
    const pick = fresh.slice(0, n);
    return { pick, seen: [...seenSet, ...pick] };
  }
  // Not enough new ones left: finish the fresh ones, then start the deck over
  // with the rest, so no question repeats inside one game.
  const restart = shuffle([...Array(total).keys()].filter((i) => !fresh.includes(i))).slice(0, n - fresh.length);
  return { pick: shuffle([...fresh, ...restart]), seen: restart };
}

/** Ten questions for this account and level, with answers shuffled. */
export async function dealTrivia(uid: string, level: Level): Promise<TriviaQuestion[]> {
  const bank = TRIVIA_BANK[level];
  let seen: number[] = [];
  try {
    seen = JSON.parse((await AsyncStorage.getItem(key(uid, level))) ?? "[]");
  } catch {
    seen = [];
  }
  const next = nextDeck(bank.length, Array.isArray(seen) ? seen : []);
  try {
    await AsyncStorage.setItem(key(uid, level), JSON.stringify(next.seen));
  } catch {
    // Only means a repeat could come sooner.
  }
  return next.pick.map((i) => {
    const [q, choices, right] = bank[i];
    const order = shuffle(choices.map((_, k) => k));
    return [q, order.map((k) => choices[k]), order.indexOf(right)] as TriviaQuestion;
  });
}
