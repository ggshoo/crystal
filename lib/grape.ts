/**
 * Crystal — your grape (2026-12-16).
 *
 * Everyone picks a grape color and can wear one sticker from their own book,
 * placed anywhere on the grape. Friends see it in Friends, at parties, on
 * leaderboards and in the finale.
 */

import { supabase } from "@/lib/supabase";

export const GRAPE_COLORS: { name: string; hex: string }[] = [
  { name: "Grape", hex: "#CDB6EA" },
  { name: "Plum", hex: "#8E6BB8" },
  { name: "Rosé", hex: "#F2A7BD" },
  { name: "Green", hex: "#B5D68E" },
  { name: "Gold", hex: "#F2D27A" },
  { name: "Sky", hex: "#A9CFEA" },
  { name: "Coral", hex: "#F5A889" },
  { name: "Midnight", hex: "#7A7AB8" },
];

export type Grape = {
  id: string;
  name: string;
  color: string | null;
  sticker: string | null;
  /** Where the sticker sits, as a fraction of the grape's width and height. */
  x: number;
  y: number;
};

// Lower middle of the grape, below the face (2026-12-16; was 0.66, 0.72, over the cheek).
export const DEFAULT_SPOT = { x: 0.5, y: 0.88 };
const OLD_SPOT = { x: 0.66, y: 0.72 };

type Row = { id: string; display_name: string | null; grape_color: string | null; grape_sticker: string | null; grape_x: number | null; grape_y: number | null };

const toGrape = (r: Row): Grape => ({
  id: r.id,
  name: r.display_name || "A friend",
  color: r.grape_color,
  sticker: r.grape_sticker,
  // Grapes saved with the old default spot move off the face.
  x: r.grape_x == null || (Math.abs(r.grape_x - OLD_SPOT.x) < 0.01 && Math.abs((r.grape_y ?? 0) - OLD_SPOT.y) < 0.01) ? DEFAULT_SPOT.x : r.grape_x,
  y: r.grape_y == null || (Math.abs((r.grape_x ?? 0) - OLD_SPOT.x) < 0.01 && Math.abs(r.grape_y - OLD_SPOT.y) < 0.01) ? DEFAULT_SPOT.y : r.grape_y,
});

/** My grape and my friends' grapes, by user id. */
export async function friendGrapes(): Promise<Map<string, Grape>> {
  const { data, error } = await supabase.rpc("friend_grapes");
  if (error || !data) return new Map();
  return new Map((data as Row[]).map((r) => [r.id, toGrape(r)]));
}

export async function myGrape(me: string): Promise<Grape | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, grape_color, grape_sticker, grape_x, grape_y")
    .eq("id", me)
    .maybeSingle();
  if (error || !data) return null;
  return toGrape(data as Row);
}

/** True when saved; "limit:<date>" when the name was changed in the last 30 days (migration 055). */
export async function saveGrape(me: string, g: { name: string; color: string | null; sticker: string | null; x: number; y: number }): Promise<boolean | string> {
  const name = g.name.trim().slice(0, 40);
  const [a, b] = await Promise.all([
    name ? supabase.from("profiles").update({ display_name: name }).eq("id", me) : Promise.resolve({ error: null }),
    supabase
      .from("profiles")
      .update({ grape_color: g.color, grape_sticker: g.sticker, grape_x: clamp(g.x), grape_y: clamp(g.y) })
      .eq("id", me),
  ]);
  if (a.error?.message?.includes("name_change_limit")) return `limit:${(a.error as { hint?: string }).hint ?? ""}`;
  return !a.error && !b.error;
}

const clamp = (v: number) => Math.round(Math.min(0.95, Math.max(0.05, v)) * 1000) / 1000;
