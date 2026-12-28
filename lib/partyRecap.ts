/**
 * Crystal — the party recap movie (2026-12-20). Everything the recap shows
 * after the party: market totals and awards (server, migration 041), your
 * own party, the anonymous wishes you could already read in the cathedral,
 * and notes written to you during the party. Nothing here is shared further.
 */
import { supabase } from "@/lib/supabase";
import { events, myGifts, myPartyStickers, PARTY_ID } from "@/lib/party";
import { myActivity } from "@/lib/partyActivity";
import { giftsForMe, myFriends, notesForMe } from "@/lib/social";

export type RecapTotals = {
  guests: number;
  donated_cents: number;
  gifts: number;
  games: number;
  candles: number;
  strips: number;
  fondue: number;
  stickers: number;
  /** Snow Day Slopes (067). Missing before 067 runs. */
  ski_runs?: number;
  ski_finishes?: number;
  awards: Partial<Record<"generous" | "cheese" | "rink" | "match" | "trivia" | "ski", string>>;
};

export type RecapNote = { from: string; text: string; kind: "santa" | "note" | "gift" };

export type Recap = {
  totals: RecapTotals | null;
  me: {
    days: number;
    stickers: string[];
    gave: number;
    donatedCents: number;
    best: { game: string; best: number } | null;
    scores: Record<string, number>;
    strip: string | null;
    sticks: string[];
  };
  wishes: { text: string; mine: boolean }[];
  notes: RecapNote[];
};

// The party ran Dec 26 to 28, 2026. Notes from Dec 25 to Dec 29 (UTC) cover
// every time zone.
const FROM = "2026-12-25T10:00:00Z";
const TO = "2026-12-29T14:00:00Z";
const inParty = (at: string) => at >= FROM && at <= TO;

export const AWARD_NAME: Record<string, string> = {
  generous: "Most generous",
  cheese: "Raclette chef",
  rink: "Skating star",
  match: "Toy Workshop whiz",
  trivia: "Trivia champ",
  ski: "Top skier",
};

const GAME_LINE: Record<string, (n: number) => string> = {
  cheese: (n) => `Raclette Rush: ${n} order${n === 1 ? "" : "s"}`,
  rink: (n) => `Skating Pond: ${n} points`,
  match: () => "Toy Workshop: matched every pair",
  trivia: (n) => `Trivia Tent: ${n} right`,
  ski: (n) => `Snow Day Slopes: ${n}`,
};
export const bestLine = (b: { game: string; best: number }) => (GAME_LINE[b.game] ?? ((n: number) => `${b.game}: ${n}`))(b.best);

export async function loadRecap(me: string): Promise<Recap> {
  const [totals, days, stickers, don, scores, cand, santa, notes, gifts, friends] = await Promise.all([
    supabase.rpc("party_recap", { p_party: PARTY_ID }).then((r) => (r.error ? null : (r.data as RecapTotals | null))),
    myActivity(me).catch(() => []),
    myPartyStickers().catch(() => [] as string[]),
    supabase.from("party_donations").select("amount_cents, method").eq("party_id", PARTY_ID).eq("user_id", me),
    supabase.from("party_scores").select("game, best").eq("party_id", PARTY_ID).eq("user_id", me),
    events(200).catch(() => []),
    myGifts().catch(() => []),
    notesForMe(me).catch(() => []),
    giftsForMe(me).catch(() => []),
    myFriends().catch(() => []),
  ]);

  const dons = (don.data as { amount_cents: number; method: string }[]) ?? [];
  const sc = ((scores.data as { game: string; best: number }[]) ?? []).map((s) => ({ game: s.game, best: +s.best }));
  // Your best: the game you did best in, compared with a "good" run of each.
  const GOOD: Record<string, number> = { cheese: 10, rink: 300, trivia: 8 };
  const ranked = sc.filter((s) => GOOD[s.game]).sort((a, b) => b.best / GOOD[b.game] - a.best / GOOD[a.game]);
  const best = ranked[0] ?? sc.find((s) => s.game === "match") ?? null;

  // Wishes: the same candles the cathedral shows you, anonymous. Up to 5,
  // yours first if you lit one.
  const candles = cand.filter((e) => e.kind === "candle");
  const text = (d: Record<string, unknown>) => String((d as { message?: unknown }).message ?? "").trim();
  const mineC = candles.filter((c) => c.user_id === me && text(c.data)).map((c) => ({ text: text(c.data), mine: true }));
  const others = candles.filter((c) => c.user_id !== me && text(c.data)).map((c) => ({ text: text(c.data), mine: false }));
  const wishes = [...mineC.slice(0, 1), ...shuffle(others)].slice(0, 5);

  // Notes written to you during the party: your Secret Santa's note, notes
  // from friends, and notes on stickers friends gave you.
  const name = new Map(friends.map((f) => [f.id, f.name.split(" ")[0]]));
  const list: RecapNote[] = [];
  for (const g of santa) if (g.opened_at && g.note?.trim()) list.push({ from: g.giver_name?.split(" ")[0] || "Your Secret Santa", text: g.note.trim(), kind: "santa" });
  for (const n of notes) if (inParty(n.created_at) && n.body.trim()) list.push({ from: name.get(n.from_user) ?? "A friend", text: n.body.trim(), kind: "note" });
  for (const g of gifts) if (inParty(g.created_at) && g.note?.trim()) list.push({ from: name.get(g.from_user) ?? "A friend", text: g.note.trim(), kind: "gift" });

  return {
    totals,
    me: {
      days: days.length,
      stickers,
      gave: dons.filter((d) => d.method === "sticker").length,
      donatedCents: dons.reduce((s, d) => s + d.amount_cents, 0),
      best,
      scores: Object.fromEntries(sc.map((s) => [s.game, s.best])),
      strip: stickers.find((id) => id.split(":")[2] === "snapshot") ?? null,
      sticks: stickers.filter((id) => id.includes(":fondue-stick:")),
    },
    wishes,
    notes: list.slice(0, 4),
  };
}

function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
