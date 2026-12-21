/**
 * Crystal: what you meet on the ice in Rink Run, drawn like the stickers
 * (2026-12-21): flat color and a thick dark outline. The skaters are grapes.
 */
const INK = "#2A1E30";
const wrap = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none">${body}</g></svg>`;

const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="none"/>`;
/** A pair of white skates centered on x. */
const skates = (x: number, y: number) =>
  [x - 7, x + 7].map((c) => `<path d="M${c - 3.5} ${y - 5} h6 v4 h2 v4 h-8 z" fill="#FFFFFF" stroke-width="2"/><path d="M${c - 5} ${y + 5.5} h11" stroke="#5F7C93" stroke-width="2.4"/>`).join("");
/** A round grape with a happy face. */
const grape = (x: number, y: number, r: number, fill: string) =>
  `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.05}" fill="${fill}"/>` +
  dot(x - r * 0.33, y, r * 0.12, INK) + dot(x + r * 0.33, y, r * 0.12, INK) +
  dot(x - r * 0.6, y + r * 0.32, r * 0.14, "#F6A5B8") + dot(x + r * 0.6, y + r * 0.32, r * 0.14, "#F6A5B8") +
  `<path d="M${x - r * 0.2} ${y + r * 0.3} q${r * 0.2} ${r * 0.22} ${r * 0.4} 0" stroke-width="2"/>`;

const kid = wrap(
  skates(32, 55) + grape(32, 34, 17, "#F2B84B") +
  `<path d="M16 28 Q17 11 32 11 Q47 11 48 28 Z" fill="#4E7E5C"/><rect x="13" y="24" width="38" height="7" rx="3.5" fill="#FFF6E3"/><circle cx="32" cy="9" r="4.5" fill="#FFF6E3"/>`
);
const barrier = wrap(
  `<path d="M15 34 L11 58 M49 34 L53 58"/><rect x="5" y="18" width="54" height="17" rx="3" fill="#FFF6E3"/>` +
  `<path d="M14 18 h9 l-8 17 h-9 z M32 18 h9 l-8 17 h-9 z M50 18 h9 l-8 17 h-9 z" fill="#C8352E" stroke="none"/><rect x="5" y="18" width="54" height="17" rx="3"/>` +
  `<circle cx="14" cy="13" r="5" fill="#FFD86B"/><circle cx="50" cy="13" r="5" fill="#FFD86B"/>`
);
const skate = wrap(
  `<path d="M16 8 h20 v19 q2 6 12 7 q9 1 9 11 h-41 z" fill="#FFF6E3"/><path d="M14 8 h24 v8 h-24 z" fill="#C8352E"/><path d="M28 23 h8 M29 30 h9" stroke="#C8352E"/>` +
  `<path d="M22 45 v9 M48 45 v9" /><path d="M10 54 h44 q5 0 6 -5" stroke="#5F7C93" stroke-width="4"/>`
);
const couple = wrap(
  skates(19, 56) + skates(45, 56) + grape(18, 39, 13.5, "#E58A9B") + grape(46, 39, 13.5, "#7FB0DC") +
  `<path d="M7 47 Q18 54 30 47 M35 47 Q46 54 57 47" stroke="#C8352E" stroke-width="4"/>` +
  `<path d="M32 21 C22 14 25 6 32 11 C39 6 42 14 32 21 Z" fill="#C8352E" stroke-width="2.6"/>`
);
const dancer = wrap(
  skates(32, 57) + `<path d="M13 27 Q3 16 12 7 M51 27 Q61 16 52 7" stroke-width="3.4"/>` + grape(32, 28, 16, "#C9A5E6") +
  `<circle cx="32" cy="9" r="5.5" fill="#8A6446"/><path d="M15 37 Q32 45 49 37 L59 47 Q53 51 48 47 Q43 53 37 48 Q32 53 27 48 Q21 53 16 47 Q11 51 5 47 Z" fill="#F8B4CC"/>`
);
const clown = wrap(
  skates(32, 57) +
  `<circle cx="14" cy="27" r="8" fill="#E8792E"/><circle cx="50" cy="27" r="8" fill="#E8792E"/>` + grape(32, 34, 17, "#FFF6E3") +
  `<path d="M22 19 L32 3 L42 19 Q32 23 22 19 Z" fill="#4C7FC0"/><circle cx="32" cy="5" r="3.6" fill="#FFD86B" stroke-width="2.4"/>` +
  `<circle cx="32" cy="38.5" r="3" fill="#C8352E" stroke-width="1.8"/><path d="M24 44 Q32 50 40 44" stroke="#C8352E"/>`
);
const dog = wrap(
  `<path d="M50 42 Q61 38 57 28" stroke-width="6"/><path d="M50 42 Q61 38 57 28" stroke="#C8834A" stroke-width="2.4"/>` +
  `<path d="M20 38 H46 Q53 39 53 47 V57 H45 V51 H29 V57 H20 Z" fill="#C8834A"/>` +
  `<path d="M10 14 Q24 6 36 14 Q42 26 35 35 Q23 43 11 35 Q4 26 10 14 Z" fill="#C8834A"/>` +
  `<path d="M11 13 Q2 14 3 30 Q10 31 13 20 Z M35 13 Q44 14 43 30 Q36 31 33 20 Z" fill="#8A5A36"/>` +
  `<ellipse cx="23" cy="30" rx="8" ry="6" fill="#FFF6E3" stroke="none"/>` + dot(17, 21, 2.2, INK) + dot(29, 21, 2.2, INK) +
  `<ellipse cx="23" cy="27" rx="3.4" ry="2.5" fill="${INK}" stroke="none"/><path d="M20 32 q3 3 6 0" stroke-width="2"/><path d="M15 38 Q24 44 34 38" stroke="#C8352E" stroke-width="5"/>`
);

const KNOT = "M20 50 C30 42 48 34 50 22 C51 9 36 8 32 19 C28 8 13 9 14 22 C16 34 34 42 44 50";
const pretzel = wrap(
  `<path d="${KNOT}" stroke-width="13"/><path d="${KNOT}" stroke="#C8834A" stroke-width="7.5"/>` +
  [[15, 20], [21, 13], [43, 13], [49, 21], [42, 34], [22, 34], [32, 41]].map(([x, y]) => dot(x, y, 1.7, "#FFFFFF")).join("")
);
const fries = wrap(
  [[15, 14, -8], [23, 7, -3], [31, 10, 0], [39, 6, 4], [46, 14, 9]].map(([x, y, a]) => `<rect x="${x - 4}" y="${y}" width="8" height="34" rx="1.5" fill="#FFD86B" transform="rotate(${a} ${x} 40)"/>`).join("") +
  `<path d="M10 29 Q32 41 54 29 L49 59 H15 Z" fill="#C8352E"/><path d="M32 42 l2.4 4.8 l5.3 .8 l-3.8 3.7 l.9 5.2 l-4.8 -2.5 l-4.8 2.5 l.9 -5.2 l-3.8 -3.7 l5.3 -.8 z" fill="#FFF6E3" stroke="none"/>`
);

/** Bump into one of these and the run ends. */
export const RINK_OBSTACLES = [kid, barrier, skate, couple, dancer, clown, dog];
/** Skate into one of these for extra score. */
export const RINK_SNACKS = [pretzel, fries];
