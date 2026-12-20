/**
 * Crystal — the Christmas Sticker Craft host (2026-12-20): a little Korean
 * boy with wavy, skater-style hair, a roomy striped tee and a marker. Same
 * frame and line style as the grape hosts in partyArt (viewBox -60 -122 120 128).
 */
const L = "#2A1E30";
const O = `stroke="${L}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`;

export const CRAFT_HOST = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -122 120 128">`
  // roomy tee
  + `<path d="M-30 6 q-2 -26 14 -32 q16 -4 32 0 q16 6 14 32 z" fill="#8FC1E3" ${O}/>`
  + `<path d="M-29 -6 h58 M-28 -16 h56" stroke="#fff" stroke-width="3.5" opacity=".9"/>`
  + `<path d="M-30 6 q-2 -26 14 -32 q16 -4 32 0 q16 6 14 32 z" fill="none" ${O}/>`
  + `<path d="M-8 -26 q8 6 16 0" fill="none" ${O}/>`
  // hand with a marker
  + `<g transform="translate(24 -14) rotate(-30)"><rect x="-3.5" y="-20" width="7" height="20" rx="2" fill="#F2667E" ${O}/><path d="M-3.5 -20 l3.5 -6 l3.5 6 z" fill="${L}"/></g>`
  + `<circle cx="22" cy="-10" r="5.5" fill="#FCE1C8" ${O}/>`
  // neck and head
  + `<rect x="-6" y="-34" width="12" height="9" fill="#F5D2B3" ${O}/>`
  + `<circle cx="0" cy="-56" r="25" fill="#FCE1C8" ${O}/>`
  // wavy hair, middle part, falling past the ears
  + `<path d="M-26 -42 Q-35 -50 -30 -60 Q-37 -70 -27 -79 Q-22 -93 -8 -91 Q0 -97 8 -91 Q22 -93 27 -79 Q37 -70 30 -60 Q35 -50 26 -42 Q22 -46 21 -52 Q18 -64 6 -70 Q2 -76 0 -80 Q-2 -76 -6 -70 Q-18 -64 -21 -52 Q-22 -46 -26 -42 Z" fill="#3A2C3E" ${O}/>`
  + `<path d="M-4 -88 Q-12 -84 -12 -76 Q-14 -70 -22 -68 M4 -88 Q12 -84 12 -76 Q14 -70 22 -68 M-28 -70 Q-32 -62 -27 -56 M28 -70 Q32 -62 27 -56" fill="none" stroke="#5A4660" stroke-width="2" stroke-linecap="round"/>`
  // face
  + `<ellipse cx="-8" cy="-52" rx="2.4" ry="2.8" fill="${L}"/><ellipse cx="8" cy="-52" rx="2.4" ry="2.8" fill="${L}"/>`
  + `<circle cx="-7.2" cy="-53" r=".8" fill="#fff"/><circle cx="8.8" cy="-53" r=".8" fill="#fff"/>`
  + `<circle cx="-16" cy="-44" r="4" fill="#F28FA6" opacity=".55"/><circle cx="16" cy="-44" r="4" fill="#F28FA6" opacity=".55"/>`
  + `<path d="M-5 -42 q5 5 10 0" fill="none" stroke="${L}" stroke-width="2.2" stroke-linecap="round"/>`
  // a bandage on one cheek, skater style
  + `<rect x="-18" y="-41" width="8" height="4" rx="1.5" fill="#F7E3C0" stroke="${L}" stroke-width="1.2" transform="rotate(20 -14 -39)"/>`
  + `</svg>`;
