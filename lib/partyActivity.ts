/**
 * Crystal — "What you did" on the party card (2026-12-20). Your own points,
 * card stickers and booth actions, turned into short lines and grouped by
 * day. Reads only your own rows (row-level security already limits them).
 */
import { supabase } from "@/lib/supabase";
import { BOOTH_NAME, PARTY_ID } from "@/lib/party";
import { PARTY_STICKER } from "@/lib/partyArt";

export type ActivityLine = { at: string; icon: string; text: string; delta?: number };
export type ActivityDay = { key: string; label: string; lines: ActivityLine[] };

const GAME: Record<string, { name: string; icon: string }> = {
  rink: { name: "Skated at the Skating Pond", icon: "⛸" },
  match: { name: "Played a match at the Toy Workshop", icon: "🧸" },
  cheese: { name: "Played Raclette Rush", icon: "🧀" },
  trivia: { name: "Played Trivia", icon: "❓" },
  gluhwein: { name: "Made Glühwein", icon: "🍷" },
};

const SLOT_NAME: Record<string, string> = {
  gifts: "Gingerbread",
  santa: "Santa's Note",
  wish: "Candle",
  soup: "Soup Bowl",
  rink: "Ice Skates",
  gluhwein: "Prost Mug",
  cheese: "Raclette",
  match: "Nutcracker",
  booth: "Sticker Booth",
  trivia: "Trivia Star",
  fondue: "Fondue Stick",
  prize: "party prize",
};

/** The game a points row belongs to ("play:cheese" → "cheese"). */
function gameOf(reason: string): { game: string; kind: "pay" | "win" } | null {
  const [a, b] = reason.split(":");
  if (a === "play") return { game: b, kind: "pay" };
  if (a === "trivia" && b === "entry") return { game: "trivia", kind: "pay" };
  if (a === "game") return { game: b, kind: "win" };
  if (a === "gluhwein" && b === "win") return { game: "gluhwein", kind: "win" };
  return null;
}

export async function myActivity(me: string): Promise<ActivityDay[]> {
  const [pts, card, ev] = await Promise.all([
    supabase.from("party_points").select("delta, reason, created_at").eq("party_id", PARTY_ID).eq("user_id", me).order("created_at"),
    supabase.from("party_card").select("slot, earned_at").eq("party_id", PARTY_ID).eq("user_id", me),
    supabase.from("party_events").select("kind, booth, created_at").eq("party_id", PARTY_ID).eq("user_id", me),
  ]);
  const lines: ActivityLine[] = [];

  // Games: a paid play and the score it led to make one line.
  const rows = (pts.data as { delta: number; reason: string; created_at: string }[]) ?? [];
  const openPlays = new Map<string, { at: string; cost: number }[]>();
  for (const r of rows) {
    const g = gameOf(r.reason);
    if (g) {
      const info = GAME[g.game] ?? { name: `Played ${g.game}`, icon: "🎮" };
      if (g.kind === "pay") {
        const list = openPlays.get(g.game) ?? [];
        list.push({ at: r.created_at, cost: r.delta });
        openPlays.set(g.game, list);
      } else {
        const play = openPlays.get(g.game)?.shift();
        lines.push({ at: play?.at ?? r.created_at, icon: info.icon, text: info.name, delta: r.delta + (play?.cost ?? 0) });
      }
      continue;
    }
    if (r.reason.startsWith("donation:sticker")) lines.push({ at: r.created_at, icon: "🍲", text: "Gave a sticker at the Soup Kitchen. $1 went to the warming center", delta: r.delta });
    else if (r.reason.startsWith("donation:refill")) lines.push({ at: r.created_at, icon: "🍲", text: "Gave two stickers at the Soup Kitchen for more points", delta: r.delta });
    else if (r.reason.startsWith("donation:warming-center")) lines.push({ at: r.created_at, icon: "🍲", text: "Gave points at the Soup Kitchen. $1 went to the warming center", delta: r.delta });
    else if (r.reason.startsWith("trade:")) {
      const name = PARTY_STICKER[`cabin-${r.reason.slice(6)}`]?.name ?? "a sticker";
      lines.push({ at: r.created_at, icon: "☕", text: `Traded for the ${name} at the Cocoa Cabin`, delta: r.delta });
    }
  }
  // Plays that never got a score (closed mid-game).
  for (const [game, list] of openPlays) for (const p of list) lines.push({ at: p.at, icon: GAME[game]?.icon ?? "🎮", text: `${GAME[game]?.name ?? "Played a game"} (didn't finish)`, delta: p.cost });

  for (const c of (card.data as { slot: string; earned_at: string }[]) ?? []) {
    lines.push({ at: c.earned_at, icon: "⭐", text: c.slot === "prize" ? "Won the party prize!" : `Got the ${SLOT_NAME[c.slot] ?? c.slot} sticker` });
  }

  for (const e of (ev.data as { kind: string; booth: string | null; created_at: string }[]) ?? []) {
    const t =
      e.kind === "candle" ? ["🕯", "Lit a candle at the Christmas Wish Cathedral"]
      : e.kind === "fondue_stick" ? ["🍫", "Dipped a fondue stick"]
      : e.kind === "booth_strip" ? ["📸", "Took a sticker strip at the Sticker Booth"]
      : e.kind === "soup" ? ["🍲", "Served a friend a bowl of soup"]
      : e.kind === "toast" ? ["🍷", "Raised a mug to a friend"]
      : e.kind === "visit" && e.booth ? ["🚶", `Stopped by ${BOOTH_NAME[e.booth as keyof typeof BOOTH_NAME] ?? "a booth"}`]
      : null;
    if (t) lines.push({ at: e.created_at, icon: t[0], text: t[1] });
  }

  // Group by your own calendar day, newest day first, oldest line first.
  lines.sort((a, b) => a.at.localeCompare(b.at));
  const days = new Map<string, ActivityDay>();
  for (const l of lines) {
    const d = new Date(l.at);
    const key = d.toDateString();
    if (!days.has(key)) days.set(key, { key, label: d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }), lines: [] });
    days.get(key)!.lines.push(l);
  }
  return [...days.values()].reverse();
}
