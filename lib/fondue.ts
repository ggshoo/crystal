/**
 * Crystal — fondue sticks (2026-12-19). At the Chocolate Fondue booth a guest
 * builds one stick a market day: up to 3 things on a skewer, then one dip.
 * The stick becomes its own sticker. Its id carries the recipe, so it draws
 * anywhere without a lookup:
 *   party:<party id>:fondue-stick:<item>.<item>.<item>~<dip>~<yyyy-mm-dd>
 * Items go top to bottom, in the order they were picked.
 */

export const FONDUE_ITEMS = [
  { k: "marshmallow", label: "Marshmallow" },
  { k: "strawberry", label: "Strawberry" },
  { k: "cheesecake", label: "Cheesecake cube" },
  { k: "pretzel", label: "Pretzel" },
  { k: "banana", label: "Banana" },
  { k: "brownie", label: "Brownie bite" },
  { k: "pineapple", label: "Pineapple" },
  { k: "gingerbread", label: "Gingerbread" },
] as const;
export type FondueItem = (typeof FONDUE_ITEMS)[number]["k"];

export const FONDUE_DIPS = [
  { k: "milk", label: "Milk chocolate", c: "#6B3A1E" },
  { k: "strawberry", label: "Strawberry", c: "#F28FA6" },
  { k: "white", label: "White chocolate", c: "#FFF6E3" },
] as const;
export type FondueDip = (typeof FONDUE_DIPS)[number]["k"];

export const FONDUE_MAX = 3;
const INK = "#2A1E30";

/** One piece on the stick, centered at (0, 0), about 14 wide. */
function piece(k: FondueItem): string {
  switch (k) {
    case "marshmallow":
      return `<rect x="-7" y="-6" width="14" height="12" rx="4" fill="#FFF8EE"/>`;
    case "strawberry":
      return `<path d="M-7 -4 q0 -3 7 -3 q7 0 7 3 q0 6 -7 11 q-7 -5 -7 -11 z" fill="#E0503C"/><circle cx="-3" cy="0" r=".8" fill="#FFE29A" stroke="none"/><circle cx="2" cy="2" r=".8" fill="#FFE29A" stroke="none"/>`;
    case "cheesecake":
      return `<rect x="-7" y="-6" width="14" height="12" rx="1.5" fill="#FBE7B5"/><rect x="-7" y="2" width="14" height="4" fill="#C8834A"/>`;
    case "pretzel":
      return `<path d="M0 6 C-9 6 -9 -6 -3 -5 C1 -4 1 1 -2 3 M0 6 C9 6 9 -6 3 -5 C-1 -4 -1 1 2 3" fill="none" stroke="#9A5F2E" stroke-width="3.2" stroke-linecap="round"/>`;
    case "banana":
      return `<circle r="7" fill="#F6DC7A"/><circle r="2.2" fill="#E9C65A" stroke="none"/>`;
    case "brownie":
      return `<rect x="-7" y="-6" width="14" height="12" rx="2" fill="#4A2616"/>`;
    case "pineapple":
      return `<path d="M-7 6 L0 -7 L7 6 Z" fill="#F7C948"/>`;
    case "gingerbread":
      return `<circle cy="-3" r="4" fill="#C8834A"/><path d="M-6 0 h12 v5 h-12 z" fill="#C8834A"/><circle cx="-1.5" cy="-3.5" r=".7" fill="${INK}" stroke="none"/><circle cx="1.5" cy="-3.5" r=".7" fill="${INK}" stroke="none"/>`;
  }
}

/** The dip coats the top of each piece, with a drip. */
function coat(color: string): string {
  return `<path d="M-7.5 -7 h15 v3 q-1.9 3 -3.8 0 q-1.9 4 -3.8 0 q-1.9 4.5 -3.8 0 q-1.9 3 -3.6 0 z" fill="${color}"/>`;
}

export function fondueSvg(items: FondueItem[], dip: FondueDip): string {
  const c = FONDUE_DIPS.find((d) => d.k === dip)?.c ?? "#6B3A1E";
  const list = items.slice(0, FONDUE_MAX);
  const top = 11;
  const gap = 14;
  const pieces = list
    .map((k, i) => `<g transform="translate(28 ${top + i * gap})" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round">${piece(k)}${coat(c)}</g>`)
    .join("");
  const bottom = top + Math.max(0, list.length - 1) * gap + 8;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><g transform="rotate(-24 28 30)"><path d="M28 4 V54" stroke="#D9B98A" stroke-width="3" stroke-linecap="round"/><path d="M28 ${bottom} V54" stroke="#C49A62" stroke-width="3" stroke-linecap="round"/>${pieces}</g></svg>`;
}

const ITEM_KEYS = new Set<string>(FONDUE_ITEMS.map((i) => i.k));
const DIP_KEYS = new Set<string>(FONDUE_DIPS.map((d) => d.k));

/** "marshmallow.strawberry~milk~2026-12-26" → the recipe, or null. */
export function readFondue(tail: string): { items: FondueItem[]; dip: FondueDip; day?: string } | null {
  const [list, dip, day] = tail.split("~");
  const items = (list ?? "").split(".").filter((k) => ITEM_KEYS.has(k)) as FondueItem[];
  if (!items.length || !DIP_KEYS.has(dip ?? "")) return null;
  return { items: items.slice(0, FONDUE_MAX), dip: dip as FondueDip, day };
}

export const fondueTail = (items: FondueItem[], dip: FondueDip, day: string) => `${items.join(".")}~${dip}~${day}`;

export const fondueName = (items: FondueItem[], dip: FondueDip) =>
  `${FONDUE_DIPS.find((d) => d.k === dip)?.label ?? "Chocolate"} fondue stick`;
