/**
 * Decor (2026-12-15): free pieces for dressing up a page. Grass, tape,
 * squiggles, frames, speech bubbles and corners. They are tools, not
 * rewards: always in the Decor tab, usable as many times as you like, and
 * never counted as earned stickers.
 *
 * Each piece on a page has its own id, `decor:<kind>:<random>`, so the same
 * kind can be placed many times. Strips (grass, tape, squiggle) and frames
 * can be made wider with `w` on the placed entry (1 = normal).
 */

const INK = "#4A3448";

export type DecorKind = "grass" | "tape" | "squiggle" | "frame" | "bubble" | "corner" | "vinerow" | `ch_${string}`;

export const DECOR: { kind: DecorKind; name: string; aspect: number; stretch: boolean }[] = [
  { kind: "grass", name: "Grass", aspect: 0.38, stretch: true },
  { kind: "frame", name: "Frame", aspect: 0.8, stretch: true },
  { kind: "tape", name: "Tape", aspect: 0.3, stretch: true },
  { kind: "squiggle", name: "Squiggle", aspect: 0.28, stretch: true },
  { kind: "bubble", name: "Bubble", aspect: 0.62, stretch: false },
  { kind: "corner", name: "Corner", aspect: 1, stretch: false },
];

/** Decor that comes with a pack, shown once the pack is earned (2026-12-15). */
export const PACK_DECOR: { kind: DecorKind; name: string; aspect: number; stretch: boolean; pack: string }[] = [
  { kind: "vinerow", name: "Vine row", aspect: 0.62, stretch: true, pack: "vineyard" },
];

/** Letters and numbers (2026-12-15): free tiles for spelling words, A to Z
 *  and 0 to 9. Kind "ch_A", "ch_7" and so on. */
export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
export const DIGITS = "0123456789".split("");
const CH_COLORS = ["#F7A8B8", "#CDB6EA", "#A8CC8C", "#FFD86B", "#8FC1E3", "#F2B48A"];

/**
 * Earned one a day (2026-12-16): decor, letters and numbers are no longer
 * free. Each day's pick 1 of 3 can offer the next one in this order; once
 * earned, it's yours to use again and again. Vowels come early so words are
 * possible sooner.
 */
export const UNLOCKS: DecorKind[] = [
  "tape", "ch_A", "frame", "ch_E", "grass", "ch_I", "bubble", "ch_O", "squiggle", "ch_U", "corner",
  ...("BCDFGHJKLMNPQRSTVWXYZ".split("").map((c) => `ch_${c}` as DecorKind)),
  ...DIGITS.map((c) => `ch_${c}` as DecorKind),
];
export const unlockName = (k: DecorKind) =>
  k.startsWith("ch_") ? `Letter ${k.slice(3)}`.replace(/^Letter (\d)$/, "Number $1") : DECOR.find((d) => d.kind === k)?.name ?? k;

export const isDecor = (id: string) => id.startsWith("decor:");
export const decorKind = (id: string) => id.split(":")[1] as DecorKind;
export const decorInfo = (id: string): { kind: DecorKind; name: string; aspect: number; stretch: boolean } | undefined => {
  const k = decorKind(id);
  if (k?.startsWith("ch_")) return { kind: k, name: k.slice(3), aspect: 1, stretch: false };
  return DECOR.find((d) => d.kind === k) ?? PACK_DECOR.find((d) => d.kind === k);
};
export const newDecorId = (kind: DecorKind) => `decor:${kind}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Wider limits for strips and frames. */
export const DECOR_W_MIN = 1;
export const DECOR_W_MAX = 4;

/** The drawing at a given width ratio. viewBox is (100 * wide) × (100 * aspect). */
export function decorSvg(kind: DecorKind, wide = 1): string {
  if (kind.startsWith("ch_")) {
    const ch = kind.slice(3);
    const code = ch.charCodeAt(0);
    const fill = CH_COLORS[code % CH_COLORS.length];
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">` +
      `<rect x="8" y="8" width="84" height="84" rx="22" fill="${fill}" stroke="${INK}" stroke-width="4"/>` +
      `<text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-family="Arial Rounded MT Bold, Arial, Helvetica, sans-serif" font-weight="900" font-size="58" fill="#FFFDF8" stroke="${INK}" stroke-width="2.2" paint-order="stroke">${ch}</text>` +
      `</svg>`
    );
  }
  const d = DECOR.find((x) => x.kind === kind) ?? PACK_DECOR.find((x) => x.kind === kind) ?? DECOR[0];
  const W = Math.round(100 * (d.stretch ? wide : 1));
  const H = Math.round(100 * d.aspect);
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">`;
  switch (kind) {
    case "grass": {
      let blades = "";
      for (let x = 2; x < W - 4; x += 9) {
        const h = 18 + ((x * 7) % 11);
        blades += `<path d="M${x} ${H - 8} q2 -${h * 0.6} 5 -${h} q0 ${h * 0.5} 3 ${h}" fill="#8DBB78" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
      }
      return `${open}${blades}<rect x="0" y="${H - 10}" width="${W}" height="10" rx="3" fill="#7BAA66" stroke="${INK}" stroke-width="1.6"/></svg>`;
    }
    case "tape":
      return `${open}<rect x="2" y="2" width="${W - 4}" height="${H - 4}" fill="#F7A8B8" fill-opacity="0.75"/><path d="M2 2 v${H - 4} M${W - 2} 2 v${H - 4}" stroke="#fff" stroke-width="2.4" stroke-dasharray="3 3"/></svg>`;
    case "squiggle": {
      let path = `M4 ${H / 2}`;
      for (let x = 4; x < W - 10; x += 16) path += ` q4 -${H * 0.38} 8 0 t8 0`;
      return `${open}<path d="${path}" fill="none" stroke="#8E5CB8" stroke-width="3.4" stroke-linecap="round"/></svg>`;
    }
    case "frame":
      return `${open}<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="12" fill="none" stroke="#E8826F" stroke-width="4" stroke-dasharray="1.5 9" stroke-linecap="round"/></svg>`;
    case "bubble":
      return `${open}<path d="M10 4 H90 Q96 4 96 10 V40 Q96 46 90 46 H34 L20 58 L22 46 H10 Q4 46 4 40 V10 Q4 4 10 4 Z" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="36" cy="25" r="3.4" fill="${INK}"/><circle cx="50" cy="25" r="3.4" fill="${INK}"/><circle cx="64" cy="25" r="3.4" fill="${INK}"/></svg>`;
    case "vinerow": {
      // A row of vines on posts, as long as you stretch it (Napa style).
      const leafAt = (x: number, y: number, r: number, c: string) =>
        `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0 C-7 -3 -11 -10 -8 -16 C-4 -13 -1 -17 0 -21 C1 -17 4 -13 8 -16 C11 -10 7 -3 0 0Z" fill="${c}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/></g>`;
      const grapes = (x: number, y: number) =>
        [[0, 0], [-4.5, 0], [4.5, 0], [-2.2, 4], [2.2, 4], [0, 8]]
          .map(([dx, dy], i) => `<circle cx="${x + dx}" cy="${y + dy}" r="3.1" fill="${i % 2 ? "#5E3A5E" : "#7A4A78"}" stroke="${INK}" stroke-width="1.2"/>`)
          .join("");
      let o = `<path d="M3 ${H - 4} H${W - 3}" stroke="#B99B72" stroke-width="5" stroke-linecap="round"/>`;
      for (let x = 10; x < W - 4; x += 46) o += `<rect x="${x - 2.5}" y="${H - 52}" width="5" height="48" rx="1.2" fill="#8A6446" stroke="${INK}" stroke-width="2"/>`;
      o += `<path d="M8 ${H - 44} H${W - 8} M8 ${H - 30} H${W - 8}" stroke="${INK}" stroke-width="1" opacity=".55"/>`;
      let i = 0;
      for (let x = 12; x < W - 6; x += 11, i++) o += leafAt(x, H - 40 + ((i * 13) % 7), ((i * 37) % 50) - 25, i % 2 ? "#7F9A6A" : "#9AB07F");
      i = 0;
      for (let x = 26; x < W - 10; x += 33, i++) o += grapes(x, H - 32);
      return `${open}${o}</svg>`;
    }
    case "corner":
      return `${open}<path d="M10 90 V24 Q10 10 24 10 H90" fill="none" stroke="#8E5CB8" stroke-width="6" stroke-linecap="round"/><circle cx="10" cy="90" r="6" fill="#8E5CB8"/><circle cx="90" cy="10" r="6" fill="#8E5CB8"/></svg>`;
  }
  return `${open}</svg>`;
}
