/**
 * Crystal — base stickers for the Christmas Sticker Craft booth (2026-12-20).
 * Eight cute, Japanese-style stickers a guest can place on the canvas and draw
 * over. Same look as the rest of the sticker book: 100 x 100, soft fills,
 * dark plum outline, dot eyes and pink cheeks. All eight show every day.
 */

const L = "#4A3448";
const O = `stroke="${L}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;

/** Kawaii face centered at (x, y). */
function face(x: number, y: number, s = 1): string {
  const e = 4.2 * s;
  return `<ellipse cx="${x - e * 1.6}" cy="${y}" rx="${1.7 * s}" ry="${2.1 * s}" fill="${L}"/>`
    + `<ellipse cx="${x + e * 1.6}" cy="${y}" rx="${1.7 * s}" ry="${2.1 * s}" fill="${L}"/>`
    + `<circle cx="${x - e * 1.6 + 0.6 * s}" cy="${y - 0.8 * s}" r="${0.6 * s}" fill="#fff"/>`
    + `<circle cx="${x + e * 1.6 + 0.6 * s}" cy="${y - 0.8 * s}" r="${0.6 * s}" fill="#fff"/>`
    + `<ellipse cx="${x - e * 2.6}" cy="${y + 3.4 * s}" rx="${2.8 * s}" ry="${1.7 * s}" fill="#F59BB0" opacity=".75"/>`
    + `<ellipse cx="${x + e * 2.6}" cy="${y + 3.4 * s}" rx="${2.8 * s}" ry="${1.7 * s}" fill="#F59BB0" opacity=".75"/>`
    + `<path d="M${x - 2.2 * s} ${y + 2.6 * s} q${2.2 * s} ${2.4 * s} ${4.4 * s} 0" fill="none" stroke="${L}" stroke-width="${1.6 * s}" stroke-linecap="round"/>`;
}

const sparkle = (x: number, y: number, r: number, c = "#FFD86B") =>
  `<path d="M${x} ${y - r} Q${x + r * 0.2} ${y - r * 0.2} ${x + r} ${y} Q${x + r * 0.2} ${y + r * 0.2} ${x} ${y + r} Q${x - r * 0.2} ${y + r * 0.2} ${x - r} ${y} Q${x - r * 0.2} ${y - r * 0.2} ${x} ${y - r} Z" fill="${c}" stroke="${L}" stroke-width="1.2" stroke-linejoin="round"/>`;

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;

// Smiling hot dog with a chili afro.
const hotdog = svg(
  `<path d="M12 60 q0 24 38 24 q38 0 38 -24 q-8 9 -38 9 q-30 0 -38 -9 z" fill="#F1C27D" ${O}/>`
  + `<rect x="15" y="48" width="70" height="24" rx="12" fill="#E0745A" ${O}/>`
  + `<g fill="#B8402F" ${O}><circle cx="28" cy="42" r="10"/><circle cx="40" cy="33" r="11"/><circle cx="55" cy="31" r="11"/><circle cx="69" cy="36" r="10"/><circle cx="76" cy="46" r="8"/><circle cx="22" cy="50" r="7"/></g>`
  + `<path d="M22 48 q6 -4 12 2 q6 -6 14 0 q8 -6 14 0 q7 -5 14 0" fill="#B8402F" stroke="none"/>`
  + `<g fill="#6E2A1E"><ellipse cx="34" cy="36" rx="2.4" ry="1.6"/><ellipse cx="50" cy="30" rx="2.4" ry="1.6"/><ellipse cx="63" cy="38" rx="2.4" ry="1.6"/><ellipse cx="44" cy="42" rx="2.4" ry="1.6"/></g>`
  + `<g fill="#8DBB78"><rect x="56" y="27" width="3" height="3" rx="1"/><rect x="29" y="44" width="3" height="3" rx="1"/><rect x="71" y="44" width="3" height="3" rx="1"/></g>`
  + face(50, 60, 1.1),
);

// Bedazzled K-pop microphone.
const mic = svg(
  sparkle(18, 22, 7) + sparkle(84, 30, 6, "#9FE3F0") + sparkle(80, 76, 5, "#F59BB0")
  + `<path d="M42 56 L45 90 q5 4 10 0 L58 56 z" fill="#F49AC1" ${O}/>`
  + `<g fill="#fff" stroke="${L}" stroke-width="1"><circle cx="47" cy="64" r="1.8"/><circle cx="53" cy="70" r="1.8"/><circle cx="48" cy="77" r="1.8"/><circle cx="52" cy="84" r="1.6"/></g>`
  + `<g fill="#9FE3F0" stroke="${L}" stroke-width="1"><circle cx="54" cy="62" r="1.6"/><circle cx="47" cy="71" r="1.6"/><circle cx="54" cy="78" r="1.6"/></g>`
  + `<rect x="38" y="50" width="24" height="8" rx="3" fill="#FFD86B" ${O}/>`
  + `<circle cx="50" cy="32" r="20" fill="#E6E2F0" ${O}/>`
  + `<path d="M34 22 q16 6 32 0 M31 32 h38 M34 42 q16 -6 32 0 M44 13 q-4 19 0 38 M56 13 q4 19 0 38" fill="none" stroke="#B9AFCF" stroke-width="1.4"/>`
  + `<g stroke="${L}" stroke-width="1"><circle cx="38" cy="22" r="2.2" fill="#F59BB0"/><circle cx="62" cy="22" r="2.2" fill="#9FE3F0"/><circle cx="50" cy="15" r="2.2" fill="#FFD86B"/></g>`
  + face(50, 36, 0.95),
);

// Christmas bumblebee in a Santa hat.
const bee = svg(
  `<g fill="#DDF1FA" opacity=".9" ${O}><ellipse cx="38" cy="34" rx="11" ry="15" transform="rotate(-25 38 34)"/><ellipse cx="62" cy="34" rx="11" ry="15" transform="rotate(25 62 34)"/></g>`
  + `<path d="M84 60 l9 -2 l-8 7 z" fill="${L}"/>`
  + `<ellipse cx="50" cy="60" rx="32" ry="25" fill="#FFD34E" ${O}/>`
  + `<path d="M60 36 q7 24 0 48 M73 41 q6 19 0 38" fill="none" stroke="${L}" stroke-width="6.5"/>`
  + `<path d="M24 42 q12 -28 38 -30 q-8 8 -4 24 q-18 -4 -34 6 z" fill="#D9473B" ${O}/>`
  + `<path d="M22 44 q18 -12 38 -8" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`
  + `<path d="M22 44 q18 -12 38 -8" fill="none" stroke="${L}" stroke-width="1.2" opacity=".35"/>`
  + `<circle cx="63" cy="13" r="5" fill="#fff" ${O}/>`
  + face(38, 62, 1.05),
);

// Baby girl in a turtle costume.
const turtleBaby = svg(
  `<ellipse cx="50" cy="80" rx="26" ry="12" fill="#6E9E5A" ${O}/>`
  + `<path d="M34 78 l6 -6 l10 4 l10 -4 l6 6" fill="none" stroke="#A8CF8E" stroke-width="2.2"/>`
  + `<g fill="#8DBB78" ${O}><ellipse cx="24" cy="78" rx="6" ry="5"/><ellipse cx="76" cy="78" rx="6" ry="5"/></g>`
  + `<circle cx="50" cy="46" r="31" fill="#8DBB78" ${O}/>`
  + `<path d="M34 24 l8 -6 l8 4 l8 -4 l8 6" fill="none" stroke="#A8CF8E" stroke-width="2.4" stroke-linecap="round"/>`
  + `<g ${O}><circle cx="38" cy="17" r="5" fill="#fff"/><circle cx="62" cy="17" r="5" fill="#fff"/></g>`
  + `<circle cx="39" cy="17" r="2" fill="${L}"/><circle cx="61" cy="17" r="2" fill="${L}"/>`
  + `<circle cx="50" cy="52" r="21" fill="#FCE1C8" ${O}/>`
  + `<path d="M29 50 q2 -20 21 -20 q19 0 21 20 q-5 -6 -9 -4 q-2 -6 -6 -4 q-3 -5 -6 -1 q-3 -4 -6 1 q-4 -2 -6 4 q-5 -2 -9 4 z" fill="#2E2436" ${O}/>`
  + face(50, 56, 1),
);

// Bagged salad from the supermarket.
const salad = svg(
  `<path d="M22 18 h56 q4 34 0 66 h-56 q-4 -32 0 -66 z" fill="#EEF8E8" ${O}/>`
  + `<path d="M22 18 l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5" fill="none" ${O}/>`
  + `<path d="M22 84 l4 5 l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5 l4 -5" fill="none" ${O}/>`
  + `<g stroke="${L}" stroke-width="1.6" stroke-linejoin="round"><path d="M28 30 q8 -10 16 0 q-8 8 -16 0z" fill="#8DBB78"/><path d="M54 26 q10 -6 16 4 q-10 6 -16 -4z" fill="#5E9E4A"/><path d="M40 40 q8 -8 14 2 q-8 6 -14 -2z" fill="#A65C8C"/><path d="M30 74 q10 -8 16 2 q-10 6 -16 -2z" fill="#5E9E4A"/><path d="M56 72 q8 -10 16 0 q-8 8 -16 0z" fill="#8DBB78"/><path d="M66 40 q6 -6 8 4 q-6 2 -8 -4z" fill="#A65C8C"/></g>`
  + `<g stroke="#F08A3C" stroke-width="2.2" stroke-linecap="round"><path d="M30 40 l6 4"/><path d="M60 82 l6 -3"/><path d="M48 30 l5 2"/></g>`
  + `<rect x="30" y="46" width="40" height="24" rx="5" fill="#fff" ${O}/>`
  + `<text x="50" y="54" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="6.5" fill="#4E7E5C">SALAD</text>`
  + face(50, 61, 0.85),
);

// Running shoe made of kimchi.
const kimchiShoe = svg(
  sparkle(84, 22, 5, "#F59BB0")
  + `<path d="M12 74 V44 q0 -12 12 -12 h12 q5 8 10 0 l4 -4 q5 -1 6 6 l4 10 q16 6 26 14 q8 6 8 16 z" fill="#E8553A" ${O}/>`
  + `<ellipse cx="31" cy="35" rx="11" ry="4" fill="#7A2A20" ${O}/>`
  + `<path d="M20 46 q6 12 4 26 M36 44 q6 14 4 28 M72 58 q4 6 2 14" fill="none" stroke="#FCE8C8" stroke-width="3.6" stroke-linecap="round"/>`
  + `<path d="M48 40 l8 -2 M51 47 l8 -2 M55 54 l8 -2 M48 40 l7 6 M52 38 l6 8 M55 46 l6 8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`
  + `<path d="M8 74 h86 q2 8 -6 10 h-74 q-8 -2 -6 -10 z" fill="#fff" ${O}/>`
  + `<path d="M14 79 h74" stroke="#F49AC1" stroke-width="2"/>`
  + `<g fill="#B8261E"><circle cx="28" cy="58" r="1.2"/><circle cx="66" cy="62" r="1.2"/><circle cx="84" cy="70" r="1.2"/><circle cx="44" cy="52" r="1.2"/><circle cx="18" cy="40" r="1.2"/></g>`
  + `<path d="M76 56 q4 -5 7 -1" fill="none" stroke="#5E9E4A" stroke-width="2.4" stroke-linecap="round"/>`
  + face(36, 62, 0.95),
);

// Horse and hippo crossover.
const horseHippo = svg(
  `<g fill="#B9A7C9" ${O}><path d="M28 22 l2 -14 l10 10 z"/><path d="M72 22 l-2 -14 l-10 10 z"/></g>`
  + `<path d="M36 16 q-4 10 0 20 q6 -10 2 -20 z M44 12 q-4 12 0 22 q6 -12 2 -22 z" fill="#8A5A3A" ${O}/>`
  + `<ellipse cx="50" cy="44" rx="30" ry="26" fill="#B9A7C9" ${O}/>`
  + `<path d="M46 10 q14 2 16 18 q-4 -6 -10 -6 q2 -6 -6 -12 z" fill="#8A5A3A" ${O}/>`
  + `<ellipse cx="50" cy="70" rx="34" ry="20" fill="#D9C9E3" ${O}/>`
  + `<ellipse cx="38" cy="66" rx="3.2" ry="4.4" fill="${L}"/><ellipse cx="62" cy="66" rx="3.2" ry="4.4" fill="${L}"/>`
  + `<path d="M40 80 q10 6 20 0" fill="none" stroke="${L}" stroke-width="1.8" stroke-linecap="round"/>`
  + `<rect x="46" y="80" width="4" height="5" rx="1" fill="#fff" stroke="${L}" stroke-width="1.2"/><rect x="51" y="80" width="4" height="5" rx="1" fill="#fff" stroke="${L}" stroke-width="1.2"/>`
  + `<ellipse cx="37" cy="40" rx="1.9" ry="2.4" fill="${L}"/><ellipse cx="63" cy="40" rx="1.9" ry="2.4" fill="${L}"/>`
  + `<circle cx="37.6" cy="39.2" r=".7" fill="#fff"/><circle cx="63.6" cy="39.2" r=".7" fill="#fff"/>`
  + `<ellipse cx="27" cy="50" rx="4" ry="2.4" fill="#F59BB0" opacity=".75"/><ellipse cx="73" cy="50" rx="4" ry="2.4" fill="#F59BB0" opacity=".75"/>`,
);

// Grizzly bear in an oversized tee and bucket hat.
const grizzly = svg(
  `<g fill="#8A5A3A" ${O}><rect x="36" y="80" width="10" height="10" rx="4"/><rect x="54" y="80" width="10" height="10" rx="4"/></g>`
  + `<path d="M24 54 l-12 16 l12 6 l4 -4 v12 h44 v-12 l4 4 l12 -6 l-12 -16 q-26 -6 -52 0 z" fill="#BFD9F2" ${O}/>`
  + `<path d="M42 54 q8 6 16 0" fill="none" ${O}/>`
  + sparkle(50, 70, 6, "#FFD86B")
  + `<g fill="#9A6A44" ${O}><circle cx="30" cy="24" r="7"/><circle cx="70" cy="24" r="7"/></g>`
  + `<circle cx="50" cy="38" r="20" fill="#9A6A44" ${O}/>`
  + `<path d="M28 26 q0 -16 22 -16 q22 0 22 16 h6 q2 4 -4 6 h-48 q-6 -2 -4 -6 z" fill="#E8D9A8" ${O}/>`
  + `<path d="M30 26 h40" stroke="${L}" stroke-width="1.2" opacity=".5"/>`
  + `<ellipse cx="50" cy="46" rx="9" ry="7" fill="#D9B48A" ${O}/>`
  + `<ellipse cx="50" cy="43.5" rx="2.6" ry="1.8" fill="${L}"/>`
  + `<path d="M47.6 48 q2.4 2.2 4.8 0" fill="none" stroke="${L}" stroke-width="1.5" stroke-linecap="round"/>`
  + `<ellipse cx="42" cy="38" rx="1.7" ry="2.1" fill="${L}"/><ellipse cx="58" cy="38" rx="1.7" ry="2.1" fill="${L}"/>`
  + `<ellipse cx="37" cy="44" rx="2.8" ry="1.7" fill="#F59BB0" opacity=".75"/><ellipse cx="63" cy="44" rx="2.8" ry="1.7" fill="#F59BB0" opacity=".75"/>`,
);

export type CraftBase = { id: string; label: string; svg: string };

export const CRAFT_BASES: CraftBase[] = [
  { id: "chili-hotdog", label: "Chili dog", svg: hotdog },
  { id: "kpop-mic", label: "K-pop mic", svg: mic },
  { id: "xmas-bee", label: "Xmas bee", svg: bee },
  { id: "turtle-baby", label: "Turtle baby", svg: turtleBaby },
  { id: "bag-salad", label: "Bag salad", svg: salad },
  { id: "kimchi-shoe", label: "Kimchi shoe", svg: kimchiShoe },
  { id: "horse-hippo", label: "Horse-hippo", svg: horseHippo },
  { id: "tee-grizzly", label: "Grizzly", svg: grizzly },
];

/**
 * Small accessory stickers (2026-12-20): tap one, then tap the canvas to stamp
 * it on. Same style as the bases, drawn to fill most of a 100 x 100 box.
 */
export type CraftAccessory = { id: string; label: string; svg: string };

export const CRAFT_ACCESSORIES: CraftAccessory[] = [
  { id: "santa-hat", label: "Santa hat", svg: svg(
    `<path d="M14 70 q14 -54 56 -52 q-10 12 -4 34 q-28 -2 -52 18 z" fill="#D9473B" ${O}/>`
    + `<path d="M10 72 q28 -22 60 -18" fill="none" stroke="${L}" stroke-width="16" stroke-linecap="round"/>`
    + `<path d="M10 72 q28 -22 60 -18" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"/>`
    + `<circle cx="74" cy="18" r="10" fill="#fff" ${O}/>`) },
  { id: "bow", label: "Bow", svg: svg(
    `<path d="M50 50 L16 28 q-8 22 0 44 z M50 50 L84 28 q8 22 0 44 z" fill="#F49AC1" ${O}/>`
    + `<path d="M46 54 l-10 30 l8 -4 l4 8 l4 -30 z M54 54 l10 30 l-8 -4 l-4 8 l-4 -30 z" fill="#F49AC1" ${O}/>`
    + `<rect x="40" y="40" width="20" height="20" rx="7" fill="#F59BB0" ${O}/>`
    + `<circle cx="22" cy="40" r="3" fill="#fff"/><circle cx="78" cy="40" r="3" fill="#fff"/>`) },
  { id: "shades", label: "Shades", svg: svg(
    `<path d="M10 40 h80" fill="none" ${O}/>`
    + `<path d="M12 40 h32 q0 22 -16 22 q-16 0 -16 -22 z M56 40 h32 q0 22 -16 22 q-16 0 -16 -22 z" fill="#2E2436" ${O}/>`
    + `<path d="M18 46 l8 -4 M62 46 l8 -4" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`
    + `<path d="M44 42 q6 -4 12 0" fill="none" ${O}/>`) },
  { id: "heart", label: "Heart", svg: svg(
    `<path d="M50 84 C20 64 10 48 14 34 C18 20 38 16 50 32 C62 16 82 20 86 34 C90 48 80 64 50 84 Z" fill="#F2667E" ${O}/>`
    + `<ellipse cx="32" cy="36" rx="6" ry="4" fill="#fff" opacity=".8" transform="rotate(-30 32 36)"/>`) },
  { id: "star", label: "Star", svg: svg(
    `<path d="M50 10 L61 37 L90 39 L68 58 L75 87 L50 71 L25 87 L32 58 L10 39 L39 37 Z" fill="#FFD86B" ${O}/>`
    + face(50, 52, 1.1)) },
  { id: "crown", label: "Crown", svg: svg(
    `<path d="M14 74 L10 30 L32 50 L50 22 L68 50 L90 30 L86 74 Z" fill="#FFD34E" ${O}/>`
    + `<rect x="14" y="70" width="72" height="12" rx="3" fill="#F2B632" ${O}/>`
    + `<g stroke="${L}" stroke-width="1.6"><circle cx="50" cy="56" r="5" fill="#F2667E"/><circle cx="30" cy="62" r="4" fill="#9FE3F0"/><circle cx="70" cy="62" r="4" fill="#9FE3F0"/></g>`) },
  { id: "snowflake", label: "Snowflake", svg: svg(
    `<g stroke="${L}" stroke-width="9" stroke-linecap="round"><path d="M50 12 V88 M17 31 L83 69 M17 69 L83 31"/></g>`
    + `<g stroke="#BFE3F7" stroke-width="5" stroke-linecap="round"><path d="M50 12 V88 M17 31 L83 69 M17 69 L83 31"/></g>`
    + `<circle cx="50" cy="50" r="10" fill="#fff" ${O}/>`) },
  { id: "candy-cane", label: "Candy cane", svg: svg(
    `<path d="M40 88 V36 q0 -20 18 -20 q18 0 18 18" fill="none" stroke="${L}" stroke-width="17" stroke-linecap="round"/>`
    + `<path d="M40 88 V36 q0 -20 18 -20 q18 0 18 18" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/>`
    + `<path d="M35 86 l10 -7 M35 74 l10 -7 M35 62 l10 -7 M35 50 l10 -7 M36 37 l9 -5 M44 22 l6 6 M58 16 l0 8 M70 20 l-5 6" stroke="#D9473B" stroke-width="4.5" stroke-linecap="round"/>`) },
  { id: "music", label: "Music note", svg: svg(
    `<path d="M38 74 V26 l40 -10 V64" fill="none" stroke="${L}" stroke-width="6" stroke-linejoin="round"/>`
    + `<path d="M38 26 l40 -10 v10 l-40 10 z" fill="${L}"/>`
    + `<ellipse cx="28" cy="74" rx="12" ry="9" fill="#8E5CB8" ${O}/><ellipse cx="68" cy="64" rx="12" ry="9" fill="#8E5CB8" ${O}/>`) },
  { id: "sparkles", label: "Sparkles", svg: svg(
    sparkle(38, 40, 26) + sparkle(74, 70, 14, "#9FE3F0") + sparkle(76, 24, 9, "#F59BB0")) },
];
