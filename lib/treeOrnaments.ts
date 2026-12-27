/**
 * Gift Tree ornaments (2026-12-26, Gigi): hand-drawn glass baubles in the
 * market's style, a new set each party day, hung where you tap on a big tree.
 * The ids are saved in the database (migration 057), so never rename one.
 */

const bauble = (ball: string, motif: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 72"><g stroke="#2A1E30" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><circle cx="30" cy="6" r="3.5" fill="none"/><rect x="23" y="9" width="14" height="8" rx="2" fill="#E8B94A"/><circle cx="30" cy="44" r="25" fill="${ball}"/>${motif}<path d="M16 34q4 -10 13 -13" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="3"/></g></svg>`;

export type TreeOrnamentArt = { id: string; name: string; svg: string };

const DAY1: TreeOrnamentArt[] = [
  { id: "star", name: "Star", svg: bauble("#3A5A8C", `<path d="M30 30l4.1 8.4 9.2 1.3-6.7 6.5 1.6 9.2-8.2-4.3-8.2 4.3 1.6-9.2-6.7-6.5 9.2-1.3z" fill="#F7D038"/>`) },
  { id: "bell", name: "Bell", svg: bauble("#4E7E5C", `<path d="M30 30q-9 0-9 11v7l-3 4h24l-3-4v-7q0-11-9-11z" fill="#F7D038"/><circle cx="30" cy="55" r="2.6" fill="#E8B94A"/>`) },
  { id: "heart", name: "Heart", svg: bauble("#F2C4CE", `<path d="M30 56s-13-8-13-16a6.5 6.5 0 0 1 13-2a6.5 6.5 0 0 1 13 2c0 8-13 16-13 16z" fill="#D7263D"/>`) },
  { id: "snowflake", name: "Snowflake", svg: bauble("#8FC1E3", `<g stroke="#fff" stroke-width="2.6"><path d="M30 31v26M19 37.5l22 13M19 50.5l22-13"/><path d="M27 34l3 3 3-3M27 54l3-3 3 3" fill="none"/></g>`) },
  { id: "candy", name: "Candy stripes", svg: bauble("#fff", `<g stroke="none" fill="#D7263D"><path d="M12 30l8-6 30 30-6 8z"/><path d="M8 44l4-8 26 26-8 4z"/><path d="M22 21l8-2 20 20-2 8z"/></g><circle cx="30" cy="44" r="25" fill="none"/>`) },
  { id: "moon", name: "Moon", svg: bauble("#2B3A8C", `<path d="M35 31a13 13 0 1 0 6 22a11 11 0 1 1 -6 -22z" fill="#F7D038"/><circle cx="21" cy="36" r="1.4" fill="#fff" stroke="none"/><circle cx="41" cy="38" r="1.2" fill="#fff" stroke="none"/>`) },
];

const DAY2: TreeOrnamentArt[] = [
  { id: "tree", name: "Little tree", svg: bauble("#C8372F", `<path d="M30 28l9 12h-5l7 9h-22l7-9h-5z" fill="#4E7E5C"/><rect x="28" y="49" width="4" height="5" fill="#6B4E3A"/>`) },
  { id: "gift", name: "Gift", svg: bauble("#4E7E5C", `<rect x="20" y="38" width="20" height="16" fill="#D7263D"/><path d="M30 38v16M20 45h20" stroke="#F7D038" stroke-width="3"/><path d="M30 38q-7 -7 -9 -2q2 3 9 2q7 -7 9 -2q-2 3 -9 2" fill="none" stroke="#F7D038" stroke-width="2.4"/>`) },
  { id: "mitten", name: "Mitten", svg: bauble("#F5F1E6", `<path d="M24 34q0 -6 6 -6t6 6v12h4v6h-16z" fill="#3A5A8C"/><path d="M36 40q4 -4 6 0l-2 6h-4" fill="#3A5A8C"/><path d="M25 50h14" stroke="#fff" stroke-width="3"/>`) },
  { id: "cane", name: "Candy cane", svg: bauble("#E8B94A", `<path d="M34 57v-20a6 6 0 0 0 -12 0" fill="none" stroke="#fff" stroke-width="6"/><path d="M34 57v-20a6 6 0 0 0 -12 0" fill="none" stroke="#D7263D" stroke-width="6" stroke-dasharray="3 3"/>`) },
  { id: "snowman", name: "Snowman", svg: bauble("#2B3A8C", `<circle cx="30" cy="51" r="7" fill="#fff"/><circle cx="30" cy="38" r="5.5" fill="#fff"/><path d="M30 38.5l5 1-5 1z" fill="#E8894A" stroke="none"/><circle cx="28" cy="36.5" r="1" fill="#2A1E30" stroke="none"/><circle cx="32" cy="36.5" r="1" fill="#2A1E30" stroke="none"/>`) },
  { id: "gingerbread", name: "Gingerbread", svg: bauble("#F2C4CE", `<path d="M30 29a4.5 4.5 0 0 1 4.5 4.5q0 2 -1.5 3h7v5h-6l3 12h-5l-2 -6l-2 6h-5l3 -12h-6v-5h7q-1.5 -1 -1.5 -3a4.5 4.5 0 0 1 4.5 -4.5z" fill="#B8783E"/><circle cx="30" cy="44" r="1" fill="#fff" stroke="none"/><circle cx="30" cy="48" r="1" fill="#fff" stroke="none"/>`) },
];

const DAY3: TreeOrnamentArt[] = [
  { id: "holly", name: "Holly", svg: bauble("#F5F1E6", `<path d="M30 44q-10 -10 -14 -2q4 1 4 6q6 -4 10 -4z" fill="#4E7E5C"/><path d="M30 44q10 -10 14 -2q-4 1 -4 6q-6 -4 -10 -4z" fill="#4E7E5C"/><circle cx="27" cy="46" r="3" fill="#D7263D"/><circle cx="33" cy="46" r="3" fill="#D7263D"/><circle cx="30" cy="50" r="3" fill="#D7263D"/>`) },
  { id: "cocoa", name: "Cocoa", svg: bauble("#C8372F", `<rect x="21" y="38" width="16" height="15" rx="2" fill="#fff"/><path d="M37 41q6 0 6 5t-6 5" fill="none"/><path d="M22 39h14" stroke="#6B4E3A" stroke-width="3"/><path d="M26 33q2 -3 0 -5M32 33q2 -3 0 -5" fill="none" stroke="#fff" stroke-width="2"/>`) },
  { id: "dove", name: "Dove", svg: bauble("#8FC1E3", `<path d="M17 46q6 -10 15 -6q4 -6 10 -2l-4 2q2 6 -6 10q-9 2 -15 -4z" fill="#fff"/><circle cx="38" cy="40" r="1" fill="#2A1E30" stroke="none"/>`) },
  { id: "lantern", name: "Lantern", svg: bauble("#2B3A8C", `<rect x="23" y="34" width="14" height="18" rx="2" fill="#F7D038"/><path d="M23 34l7 -5l7 5M21 52h18" fill="none"/><path d="M30 38v10" stroke="#E8894A" stroke-width="3"/>`) },
  { id: "pinecone", name: "Pinecone", svg: bauble("#4E7E5C", `<path d="M30 28q9 8 7 18q-2 9 -7 10q-5 -1 -7 -10q-2 -10 7 -18z" fill="#8B5A2B"/><path d="M24 40q6 3 12 0M24 46q6 3 12 0M26 51q4 2 8 0" fill="none"/>`) },
  { id: "sled", name: "Sled", svg: bauble("#E8B94A", `<rect x="19" y="38" width="20" height="6" rx="2" fill="#C8372F"/><path d="M22 44v4M36 44v4M15 49h27q4 0 4 -4" fill="none"/>`) },
];

/** One set for each party day. Day 4 and later reuse day 3's. */
export const ORNAMENT_DAYS: TreeOrnamentArt[][] = [DAY1, DAY2, DAY3];
export const ornamentsForDay = (day: number) => ORNAMENT_DAYS[Math.min(Math.max(day, 1), ORNAMENT_DAYS.length) - 1];
const ALL = new Map(ORNAMENT_DAYS.flat().map((o) => [o.id, o]));
export const ornamentArt = (id: string) => ALL.get(id) ?? null;

/** The big tree (viewBox 100 x 120). */
export const BIG_TREE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><g stroke="#2A1E30" stroke-width="1.3" stroke-linejoin="round"><rect x="44" y="102" width="12" height="13" fill="#6B4E3A"/><path d="M50 10L72 40H63L84 72H72L95 104H5L28 72H16L37 40H28Z" fill="#3F7A55"/><path d="M50 10L60 24" fill="none" stroke="#5E9C72" stroke-width="2"/><path d="M28 40H44M16 72H34M5 104H24" stroke="#2E5E42" stroke-width="1.6" fill="none"/><path d="M50 2l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="#F7D038"/></g><g stroke="#F7D038" stroke-width="0.9" fill="none" stroke-dasharray="1.5 2.5" stroke-linecap="round"><path d="M38 30q12 6 24 0"/><path d="M27 56q23 10 46 0"/><path d="M17 88q33 12 66 0"/></g></svg>`;

/** Keep a tap on the tree's green part: x and y are 0..1 of the tree box. */
export function onTree(x: number, y: number): { x: number; y: number } {
  const yy = Math.min(0.84, Math.max(0.16, y));
  const half = 0.42 * ((yy - 0.08) / 0.78);
  return { x: Math.min(0.5 + half - 0.04, Math.max(0.5 - half + 0.04, x)), y: yy };
}
