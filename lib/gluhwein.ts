/**
 * Crystal — the Glühwein Station recipe game (2026-12-20, migration 035).
 * The server checks the recipe; this file holds the table, the art and the
 * manager's lines.
 */
import { PARTY_ID } from "@/lib/party";
import { supabase } from "@/lib/supabase";

export const GLUHWEIN_COST = 5;
export const GLUHWEIN_WIN = 30;
export const GLUHWEIN_SECONDS = 60;

export type GluhLevel = "easy" | "medium" | "hard";
export type Fault = "bitter" | "seeds" | "watery" | "odd" | "missing";

const O = `stroke="#2A1E30" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`;
const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>`;
const bottle = (glass: string, label: string, dot: string) =>
  svg(
    `<g ${O}><path d="M27 6 h10 v12 q8 4 8 14 v24 q0 4 -4 4 h-18 q-4 0 -4 -4 v-24 q0 -10 8 -14 z" fill="${glass}"/><rect x="26" y="3" width="12" height="6" rx="2" fill="#8A6446"/><rect x="22" y="34" width="20" height="14" rx="3" fill="${label}"/></g><circle cx="32" cy="41" r="3" fill="${dot}"/><path d="M24 24 q2 -6 6 -8" stroke="#fff" stroke-width="2" fill="none" opacity=".5" stroke-linecap="round"/>`,
  );

/** Everything on the table, right ones and tricks, with what hovering shows. */
export const GLUH_ITEMS: { id: string; label: string; svg: string }[] = [
  { id: "red-wine", label: "1 ¼ cups (300 ml) dry red wine (Pinot Noir, Merlot or Dornfelder)", svg: bottle("#7A2230", "#FFF3DD", "#B5443A") },
  { id: "cabernet", label: "1 ¼ cups Cabernet Sauvignon", svg: bottle("#3E1420", "#E8D9B0", "#2A1E30") },
  {
    id: "sugar",
    label: "1 tbsp sugar (granulated or brown)",
    svg: svg(`<g ${O}><path d="M12 30 h40 q-2 20 -20 22 q-18 -2 -20 -22 z" fill="#8FC1E3"/><path d="M16 30 q16 -12 32 0" fill="#FFFFFF"/></g><rect x="24" y="22" width="5" height="5" fill="#fff" stroke="#2A1E30" stroke-width="1.5"/><rect x="33" y="21" width="5" height="5" fill="#E8C9A0" stroke="#2A1E30" stroke-width="1.5"/><path d="M44 8 l-8 22" stroke="#B9B0A0" stroke-width="3" stroke-linecap="round"/>`),
  },
  {
    id: "water",
    label: "2 to 3 tbsp water",
    svg: svg(`<g ${O}><path d="M18 14 h28 l-4 40 q0 4 -4 4 h-12 q-4 0 -4 -4 z" fill="#E6F3FA"/><path d="M20 28 h24 l-2.6 26 q0 2 -2 2 h-14.8 q-2 0 -2 -2 z" fill="#9CC7DE" stroke-width="1.5"/></g><path d="M25 34 v12" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>`),
  },
  {
    id: "orange",
    label: "1 wide strip of orange peel (no white pith) + 1 tbsp fresh orange juice",
    svg: svg(`<g ${O}><circle cx="26" cy="36" r="16" fill="#F4A261"/><circle cx="26" cy="36" r="11" fill="#FFD08A" stroke-width="1.5"/><path d="M26 25 v22 M15 36 h22 M18 28 l16 16 M34 28 l-16 16" stroke="#F4A261" stroke-width="1.6"/><path d="M40 14 q14 4 14 18 q-4 -2 -6 2 q-2 -12 -10 -14 z" fill="#E8894A"/></g>`),
  },
  {
    id: "cinnamon",
    label: "1 small cinnamon stick",
    svg: svg(`<g ${O}><rect x="12" y="26" width="40" height="12" rx="6" fill="#A0582E" transform="rotate(-20 32 32)"/><ellipse cx="51" cy="25" rx="3" ry="6" fill="#C8834A" transform="rotate(-20 32 32)"/></g><path d="M18 38 q12 -6 26 -12" stroke="#6E3A1E" stroke-width="1.5" fill="none"/>`),
  },
  {
    id: "cloves",
    label: "3 to 4 whole cloves",
    svg: svg(
      [18, 32, 46]
        .map((x, i) => `<g transform="translate(${x} ${i === 1 ? 28 : 36}) rotate(${i * 20 - 20})" ${O}><path d="M0 -4 v18" stroke="#5A3420" stroke-width="3"/><circle cx="0" cy="-8" r="5" fill="#6E3A1E" stroke-width="2"/></g>`)
        .join(""),
    ),
  },
  {
    id: "star-anise",
    label: "1 whole star anise pod",
    svg: svg(
      `<g ${O}>${Array.from({ length: 8 }, (_, i) => `<ellipse cx="32" cy="20" rx="5" ry="12" fill="#8A4A2A" transform="rotate(${i * 45} 32 32)"/>`).join("")}</g><circle cx="32" cy="32" r="5" fill="#5A3420" stroke="#2A1E30" stroke-width="2"/>`,
    ),
  },
  {
    id: "glue",
    label: "Glue",
    svg: svg(`<g ${O}><rect x="20" y="22" width="24" height="34" rx="6" fill="#FFFFFF"/><path d="M26 22 l4 -12 h4 l4 12 z" fill="#F28FA6"/><rect x="22" y="32" width="20" height="12" rx="2" fill="#F28FA6" stroke-width="1.5"/></g><text x="32" y="41.5" text-anchor="middle" font-family="Arial" font-weight="800" font-size="8" fill="#fff">GLUE</text>`),
  },
  {
    id: "grapefruit",
    label: "Half a grapefruit",
    svg: svg(`<g ${O}><circle cx="32" cy="34" r="20" fill="#F4C542"/><circle cx="32" cy="34" r="15" fill="#F28F8F" stroke-width="1.5"/></g><path d="M32 19 v30 M17 34 h30 M21.4 23.4 l21.2 21.2 M42.6 23.4 l-21.2 21.2" stroke="#FBD3CF" stroke-width="1.8"/>`),
  },
  {
    id: "grapes",
    label: "A bunch of red grapes",
    svg: svg(
      `<path d="M32 6 q2 6 0 10" stroke="#4E7E5C" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M34 10 q10 -6 14 2 q-8 4 -14 -2 z" fill="#6B9B62" stroke="#2A1E30" stroke-width="2"/>` +
        [
          [24, 20], [32, 20], [40, 20], [20, 29], [28, 29], [36, 29], [44, 29], [24, 38], [32, 38], [40, 38], [28, 47], [36, 47], [32, 55],
        ]
          .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="#B5443A" stroke="#2A1E30" stroke-width="1.8"/>`)
          .join(""),
    ),
  },
  {
    id: "blackberries",
    label: "A handful of blackberries",
    svg: svg(
      [
        [22, 36],
        [42, 38],
        [32, 26],
      ]
        .map(
          ([x, y]) =>
            `<g transform="translate(${x} ${y})">${[
              [-4, -4], [4, -4], [0, 0], [-4, 4], [4, 4], [0, 8], [0, -8],
            ]
              .map(([a, b]) => `<circle cx="${a}" cy="${b}" r="3.6" fill="#3A2450" stroke="#2A1E30" stroke-width="1.4"/>`)
              .join("")}</g>`,
        )
        .join(""),
    ),
  },
  {
    id: "cantaloupe",
    label: "A slice of cantaloupe",
    svg: svg(`<g ${O}><path d="M6 30 a26 26 0 0 0 52 0 z" fill="#C9D9A8"/><path d="M10 30 a22 22 0 0 0 44 0 z" fill="#F4A261" stroke-width="1.5"/></g><path d="M22 36 l2 3 M32 38 l0 3 M42 36 l-2 3" stroke="#FFF3DD" stroke-width="2" stroke-linecap="round"/>`),
  },
];

export const gluhItem = (id: string) => GLUH_ITEMS.find((i) => i.id === id);

/** What the manager says after tasting. */
export function managerLine(ok: boolean, all: Fault[]): string {
  // A wrong ingredient is what the manager tastes first; "missing" only
  // comes up when nothing wrong went in.
  const faults = all.length > 1 ? all.filter((f) => f !== "missing") : all;
  if (ok) return "Wunderbar! Zat iz classic German Glühwein. You are mijn apprentice!";
  if (faults.length === 1) {
    const only: Record<Fault, string> = {
      bitter: "Ooh, zat iz too bitter. Sorry, not quite.",
      seeds: "Ooh, I hev some zeeds in mijn mouth. Not quite how I like it.",
      watery: "Ooh, it's too watery.",
      odd: "Ooh, zat tastes very strange. Not quite.",
      missing: "Hmm, something iz missing. Not quite.",
    };
    return only[faults[0]];
  }
  const part: Record<Fault, string> = {
    seeds: "I hev some zeeds in mijn mouth",
    bitter: "it iz too bitter",
    watery: "it iz too watery",
    odd: "zat tastes very strange",
    missing: "something iz missing",
  };
  const order: Fault[] = ["seeds", "bitter", "watery", "odd", "missing"];
  const parts = order.filter((f) => faults.includes(f)).map((f) => part[f]);
  const said = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  return `Ooh, ${said}, not quite how I like it.`;
}

export async function gluhweinPassed(): Promise<GluhLevel[]> {
  const { data, error } = await supabase.rpc("party_gluhwein_passed", { p_party: PARTY_ID });
  return error ? [] : ((data as GluhLevel[]) ?? []);
}

/** Pay 5 points for a try. Returns the new balance, or the server's error text. */
export async function startGluhwein(level: GluhLevel): Promise<number | string> {
  const { data, error } = await supabase.rpc("party_start_gluhwein", { p_party: PARTY_ID, p_level: level });
  return error ? error.message : Number(data);
}

export type Taste = { ok: boolean; faults: Fault[]; points_earned: number; points_total: number };
export async function tasteGluhwein(items: string[]): Promise<Taste | string> {
  const { data, error } = await supabase.rpc("party_taste_gluhwein", { p_party: PARTY_ID, p_items: items });
  if (error) return error.message;
  const r = (data as Taste[] | null)?.[0];
  if (!r) return "no answer";
  return { ok: !!r.ok, faults: (r.faults ?? []) as Fault[], points_earned: +r.points_earned, points_total: +r.points_total };
}
