import React, { ReactNode } from "react";
import { Circle, Ellipse, G, Path, Svg, Text as SvgText } from "react-native-svg";

import type { StickerKind } from "@/lib/stickers";

/**
 * Crystal — stickers for the sticker book. Round die-cut stickers with a
 * white edge, drawn in the grape's style: flat colors, a warm outline, dot
 * eyes. 100 × 100 box.
 */

const LINE = "#4A3448";
/** Star color on shareable stickers (yours are yellow). */
export const SHARE_STAR = "#FF7FB0";
const BLUSH = "#F5A7B8";

const ink = (w = 2.6) => ({
  stroke: LINE,
  strokeWidth: w,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

/** Two dot eyes and a small smile, centred at (cx, cy). */
function Face({ cx, cy, mood = "smile", s = 1 }: { cx: number; cy: number; mood?: "smile" | "sad" | "cross" | "sleepy" | "o" | "meh"; s?: number }) {
  const ex = 7 * s;
  return (
    <G>
      {mood === "sleepy" ? (
        <>
          <Path d={`M ${cx - ex - 3} ${cy} q 3 2.5 6 0`} fill="none" {...ink(2)} />
          <Path d={`M ${cx + ex - 3} ${cy} q 3 2.5 6 0`} fill="none" {...ink(2)} />
        </>
      ) : (
        <>
          <Circle cx={cx - ex} cy={cy} r={2.6 * s} fill={LINE} />
          <Circle cx={cx + ex} cy={cy} r={2.6 * s} fill={LINE} />
        </>
      )}
      {mood === "cross" && (
        <>
          <Path d={`M ${cx - ex - 4} ${cy - 6} l 6 2.5`} {...ink(2)} />
          <Path d={`M ${cx + ex + 4} ${cy - 6} l -6 2.5`} {...ink(2)} />
        </>
      )}
      {mood === "sad" && (
        <>
          <Path d={`M ${cx - ex - 4} ${cy - 4} l 6 -2.5`} {...ink(2)} />
          <Path d={`M ${cx + ex + 4} ${cy - 4} l -6 -2.5`} {...ink(2)} />
        </>
      )}
      {mood === "smile" || mood === "sleepy" ? (
        <Path d={`M ${cx - 3.5} ${cy + 6} q 3.5 3.5 7 0`} fill="none" {...ink(2.2)} />
      ) : mood === "o" ? (
        <Ellipse cx={cx} cy={cy + 7} rx={2.6} ry={3.2} fill={LINE} />
      ) : mood === "meh" ? (
        <Path d={`M ${cx - 3.5} ${cy + 7} q 2 -2 3.5 0 q 1.5 2 3.5 0`} fill="none" {...ink(2)} />
      ) : (
        <Path d={`M ${cx - 3.5} ${cy + 8} q 3.5 -3.5 7 0`} fill="none" {...ink(2.2)} />
      )}
      <Ellipse cx={cx - ex - 5} cy={cy + 5} rx={3.6} ry={2} fill={BLUSH} opacity={0.85} />
      <Ellipse cx={cx + ex + 5} cy={cy + 5} rx={3.6} ry={2} fill={BLUSH} opacity={0.85} />
    </G>
  );
}

/** A small grape used by the special stickers. */
function MiniGrape({ cx, cy, r = 22 }: { cx: number; cy: number; r?: number }) {
  return (
    <G>
      <Path d={`M ${cx} ${cy - r + 1} c 0 -6 1 -9 3 -12`} fill="none" {...ink(2.4)} />
      <Path d={`M ${cx + 3} ${cy - r - 9} c 5 -5 12 -4 15 -1 c -4 4 -11 5 -15 1 z`} fill="#8DBB78" {...ink(2)} />
      <Circle cx={cx} cy={cy} r={r} fill="#CDB6EA" {...ink(2.6)} />
      <Ellipse cx={cx - r * 0.45} cy={cy - r * 0.45} rx={r * 0.25} ry={r * 0.16} fill="#fff" opacity={0.55} transform={`rotate(-30 ${cx - r * 0.45} ${cy - r * 0.45})`} />
      <Face cx={cx} cy={cy + 2} s={0.85} />
    </G>
  );
}

function art(kind: StickerKind): ReactNode {
  switch (kind) {
    case "happy":
      return (
        <G>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            const x1 = 50 + Math.cos(a) * 26;
            const y1 = 52 + Math.sin(a) * 26;
            const x2 = 50 + Math.cos(a) * 34;
            const y2 = 52 + Math.sin(a) * 34;
            return <Path key={i} d={`M ${x1} ${y1} L ${x2} ${y2}`} {...ink(3)} />;
          })}
          <Circle cx="50" cy="52" r="20" fill="#FFD86B" {...ink(2.6)} />
          <Face cx={50} cy={51} />
        </G>
      );
    case "sad":
      return (
        <G>
          <Path d="M 26 58 C 18 58 17 45 27 44 C 28 33 44 30 49 39 C 55 31 70 34 70 45 C 80 45 81 58 71 58 Z" fill="#A9C7EA" {...ink(2.6)} />
          <Face cx={49} cy={48} mood="sad" s={0.9} />
          <Path d="M 36 66 q -3 6 0 8 q 3 -2 0 -8 z" fill="#8EC5E8" {...ink(1.8)} />
          <Path d="M 52 70 q -3 6 0 8 q 3 -2 0 -8 z" fill="#8EC5E8" {...ink(1.8)} />
          <Path d="M 66 65 q -3 6 0 8 q 3 -2 0 -8 z" fill="#8EC5E8" {...ink(1.8)} />
        </G>
      );
    case "angry":
      return (
        <G>
          <Path d="M 50 18 C 58 30 72 38 70 56 C 69 70 60 80 50 80 C 40 80 31 70 30 57 C 29 45 38 40 40 30 C 45 36 46 40 48 42 C 50 34 49 26 50 18 Z" fill="#F29A6B" {...ink(2.6)} />
          <Path d="M 50 50 C 55 56 60 60 58 68 C 56 74 44 74 42 68 C 40 62 46 58 50 50 Z" fill="#FFD86B" />
          <Face cx={50} cy={60} mood="cross" s={0.8} />
        </G>
      );
    case "fearful":
      return (
        <G>
          <Path d="M 30 76 L 30 46 C 30 32 39 24 50 24 C 61 24 70 32 70 46 L 70 76 L 63 70 L 57 77 L 50 70 L 43 77 L 37 70 Z" fill="#FBE3D2" {...ink(2.6)} />
          <Face cx={50} cy={48} mood="o" s={0.9} />
        </G>
      );
    case "surprised":
      return (
        <G>
          <Path d="M 50 18 L 58 38 L 80 39 L 63 52 L 69 74 L 50 61 L 31 74 L 37 52 L 20 39 L 42 38 Z" fill="#D9C2F0" {...ink(2.6)} />
          <Face cx={50} cy={47} mood="o" s={0.8} />
          <Path d="M 80 20 l 0 8 M 76 24 l 8 0" {...ink(2)} />
          <Path d="M 20 66 l 0 6 M 17 69 l 6 0" {...ink(2)} />
        </G>
      );
    case "bad":
      return (
        <G>
          <Path d="M 58 22 C 40 24 28 38 28 54 C 28 70 42 80 58 80 C 66 80 72 77 76 72 C 56 74 44 62 44 48 C 44 36 50 27 58 22 Z" fill="#B9D4A8" {...ink(2.6)} />
          <Face cx={40} cy={54} mood="sleepy" s={0.7} />
          <SvgText x="64" y="40" fontSize="13" fontWeight="700" fill={LINE}>z</SvgText>
          <SvgText x="72" y="30" fontSize="10" fontWeight="700" fill={LINE}>z</SvgText>
        </G>
      );
    case "disgusted":
      return (
        <G>
          <Ellipse cx="50" cy="54" rx="26" ry="21" fill="#C6D98F" {...ink(2.6)} />
          <Path d="M 24 54 c -4 -1 -6 1 -6 1 M 76 54 c 4 -1 6 1 6 1" {...ink(2.4)} />
          <Path d="M 48 33 c 2 -6 6 -9 11 -9 c -1 5 -5 8 -11 9 z" fill="#8DBB78" {...ink(2)} />
          <Face cx={50} cy={53} mood="meh" s={0.85} />
        </G>
      );
    case "checkin":
      return (
        <G>
          <Path d="M 30 70 C 30 44 46 28 72 26 C 72 52 56 70 30 70 Z" fill="#A8CC8C" {...ink(2.6)} />
          <Path d="M 30 70 C 42 56 52 46 64 36" fill="none" {...ink(2)} />
          <Face cx={50} cy={52} s={0.7} />
        </G>
      );
    case "first":
      return (
        <G>
          <Path d="M 22 76 Q 50 66 78 76" fill="none" {...ink(2.4)} />
          <MiniGrape cx={50} cy={52} r={18} />
          <Path d="M 70 26 l 0 8 M 66 30 l 8 0" {...ink(2)} />
        </G>
      );
    case "streak3":
      return (
        <G>
          <Circle cx="30" cy="58" r="11" fill="#CDB6EA" {...ink(2.2)} />
          <Circle cx="70" cy="58" r="11" fill="#CDB6EA" {...ink(2.2)} />
          <MiniGrape cx={50} cy={50} r={16} />
          <SvgText x="50" y="88" fontSize="12" fontWeight="800" fill={LINE} textAnchor="middle">3</SvgText>
        </G>
      );
    // ── Shareable (pink star) ──
    case "share-heart":
      return (
        <G>
          <Path d="M 50 80 C 26 64 18 50 22 38 C 26 26 42 24 50 36 C 58 24 74 26 78 38 C 82 50 74 64 50 80 Z" fill="#F7A8B8" {...ink(2.6)} />
          <Face cx={50} cy={50} s={0.85} />
          <Path d="M 70 20 c -3 -4 -8 -1 -5 3 l 5 4 l 5 -4 c 3 -4 -2 -7 -5 -3 z" fill="#E8826F" {...ink(1.6)} />
        </G>
      );
    // ── Mailed stickers (each different; the star is added in <Sticker>) ──
    case "mail-rocket":
      return (
        <G>
          <Path d="M 50 16 C 62 26 66 40 64 58 L 36 58 C 34 40 38 26 50 16 Z" fill="#F4F0FA" {...ink(2.6)} />
          <Path d="M 36 50 L 26 64 L 37 62 Z M 64 50 L 74 64 L 63 62 Z" fill="#F29A6B" {...ink(2.2)} />
          <Path d="M 43 58 C 44 68 47 74 50 78 C 53 74 56 68 57 58 Z" fill="#FFD86B" {...ink(2)} />
          <Circle cx="50" cy="38" r="8" fill="#A9C7EA" {...ink(2.2)} />
          <Face cx={50} cy={37} s={0.55} />
        </G>
      );
    case "mail-teacup":
      return (
        <G>
          <Path d="M 40 26 q -4 -6 0 -10 M 50 26 q -4 -6 0 -10 M 60 26 q -4 -6 0 -10" fill="none" {...ink(2)} />
          <Path d="M 24 36 H 70 C 70 56 62 68 47 68 C 32 68 24 56 24 36 Z" fill="#F7C6CF" {...ink(2.6)} />
          <Path d="M 70 42 c 10 0 10 14 -2 14" fill="none" {...ink(2.6)} />
          <Ellipse cx="47" cy="74" rx="28" ry="5" fill="#FFFDF8" {...ink(2.2)} />
          <Face cx={47} cy={50} />
        </G>
      );
    case "mail-cactus":
      return (
        <G>
          <Path d="M 40 76 V 32 C 40 22 60 22 60 32 V 76 Z" fill="#9CCB86" {...ink(2.6)} />
          <Path d="M 40 54 H 30 C 26 54 24 50 24 46 V 38 C 24 34 30 34 30 38 V 46 H 40" fill="#9CCB86" {...ink(2.4)} />
          <Path d="M 60 48 H 70 C 74 48 76 44 76 40 V 34 C 76 30 70 30 70 34 V 40 H 60" fill="#9CCB86" {...ink(2.4)} />
          <Path d="M 32 76 H 68 L 64 86 H 36 Z" fill="#E7A27A" {...ink(2.4)} />
          <Circle cx="50" cy="22" r="4" fill="#F5A7B8" {...ink(1.8)} />
          <Face cx={50} cy={46} s={0.7} />
        </G>
      );
    case "mail-onigiri":
      return (
        <G>
          <Path d="M 50 20 C 58 20 80 56 76 68 C 73 78 27 78 24 68 C 20 56 42 20 50 20 Z" fill="#FFFDF8" {...ink(2.6)} />
          <Path d="M 34 60 H 66 V 76 C 56 79 44 79 34 76 Z" fill="#4E5B4A" {...ink(2.2)} />
          <Face cx={50} cy={46} />
        </G>
      );
    case "mail-mushroom":
      return (
        <G>
          <Path d="M 18 52 C 18 30 34 20 50 20 C 66 20 82 30 82 52 Z" fill="#E8826F" {...ink(2.6)} />
          <Circle cx="36" cy="36" r="5" fill="#FFFDF8" />
          <Circle cx="60" cy="32" r="6" fill="#FFFDF8" />
          <Circle cx="70" cy="44" r="3.5" fill="#FFFDF8" />
          <Path d="M 36 52 H 64 C 64 66 62 80 50 80 C 38 80 36 66 36 52 Z" fill="#FBEBD8" {...ink(2.4)} />
          <Face cx={50} cy={62} s={0.7} />
        </G>
      );
    case "mail-snail":
      return (
        <G>
          <Path d="M 18 74 H 72 C 80 74 82 66 76 64 L 70 62" fill="#F6E0B5" {...ink(2.4)} />
          <Circle cx="44" cy="52" r="20" fill="#C9A4E8" {...ink(2.6)} />
          <Path d="M 44 52 m -9 0 a 9 9 0 1 1 9 9 a 5 5 0 1 1 -5 -5" fill="none" {...ink(2)} />
          <Path d="M 70 62 L 72 46 M 78 62 L 82 48" {...ink(2)} />
          <Circle cx="72" cy="45" r="2.4" fill={LINE} />
          <Circle cx="82" cy="47" r="2.4" fill={LINE} />
          <Path d="M 74 68 q 3 2 6 0" fill="none" {...ink(1.8)} />
        </G>
      );
    case "mail-boat":
      return (
        <G>
          <Path d="M 16 72 q 8 -5 17 0 t 17 0 t 17 0 t 17 0" fill="none" stroke="#8EC5E8" strokeWidth={4} strokeLinecap="round" />
          <Path d="M 22 56 H 78 L 66 70 H 34 Z" fill="#FFFDF8" {...ink(2.6)} />
          <Path d="M 50 22 L 50 56 L 30 56 Z" fill="#FFD86B" {...ink(2.4)} />
          <Path d="M 50 30 L 50 56 L 66 56 Z" fill="#F7C6CF" {...ink(2.4)} />
          <Face cx={50} cy={62} s={0.6} />
        </G>
      );
    case "mail-cat":
      return (
        <G>
          <Path d="M 22 70 C 22 50 34 42 50 42 C 66 42 78 50 78 70 C 78 76 70 78 50 78 C 30 78 22 76 22 70 Z" fill="#F2C38F" {...ink(2.6)} />
          <Path d="M 30 48 L 32 30 L 44 42 Z M 70 48 L 68 30 L 56 42 Z" fill="#F2C38F" {...ink(2.4)} />
          <Path d="M 78 68 C 90 66 88 52 80 54" fill="none" {...ink(2.6)} />
          <Face cx={50} cy={58} mood="sleepy" s={0.85} />
          <Path d="M 30 62 h -8 M 30 66 h -7 M 70 62 h 8 M 70 66 h 7" {...ink(1.6)} />
        </G>
      );
  }
}

/**
 * Re-draw a sticker's art in thick white so it reads as a die-cut edge.
 * Walks the element tree and swaps fill/stroke for white.
 */
function whiteEdge(node: ReactNode): ReactNode {
  if (!node || typeof node !== "object") return node;
  if (Array.isArray(node))
    return node.map((n, i) =>
      n && typeof n === "object" && !Array.isArray(n)
        ? React.cloneElement(whiteEdge(n) as React.ReactElement, { key: i })
        : whiteEdge(n)
    );
  const el = node as React.ReactElement<Record<string, unknown>>;
  const props = el.props ?? {};
  const kids = props.children as ReactNode;
  // Only unwrap our own little drawing helpers. react-native-svg's shapes
  // are classes and can't be called as functions (that crashed the page).
  if (el.type === Face || el.type === MiniGrape) {
    // Inner components (Face, MiniGrape): render them, then whiten.
    return whiteEdge((el.type as (p: unknown) => ReactNode)(props));
  }
  return React.cloneElement(
    el,
    {
      ...(props.fill !== undefined && props.fill !== "none" ? { fill: "#FFFFFF" } : {}),
      stroke: "#FFFFFF",
      strokeWidth: 9,
      strokeLinejoin: "round",
      strokeLinecap: "round",
      opacity: 1,
    },
    kids ? whiteEdge(kids) : kids
  );
}

/** The bright yellow star every mailed sticker wears, bottom right. */
function MailStar({ color = "#FFD23F" }: { color?: string }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 6 : 14;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${82 + r * Math.cos(a)},${82 + r * Math.sin(a)}`;
  }).join(" ");
  return <Path d={`M ${pts} Z`} fill={color} stroke={LINE} strokeWidth={2.2} strokeLinejoin="round" />;
}

/**
 * A round sticker. `locked` shows a faint dashed outline with a question
 * mark, for stickers not earned yet.
 */
export function Sticker({
  kind,
  size = 64,
  locked,
  mystery,
  cutout,
}: {
  kind: StickerKind;
  size?: number;
  locked?: boolean;
  /** Not earned yet: a frosted, see-through hint of a sticker to come. */
  mystery?: boolean;
  /** Die-cut: just the drawing with a thin white edge, no round backing. */
  cutout?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {cutout ? (
        <G>
          {/* white die-cut edge: the drawing, fattened in white, behind it */}
          <G opacity={0.95}>
            <G>{whiteEdge(art(kind))}</G>
          </G>
          {art(kind)}
          {/* No star once stuck on the page (2026-12-07): the star only marks a
              physical sticker in the tray and challenges. */}
        </G>
      ) : mystery ? (
        <G>
          {/* just a soft silhouette: shape hints, no detail */}
          <G opacity={0.12}>{art(kind)}</G>
          <Circle cx="50" cy="50" r="46" fill="rgba(255,255,255,0.5)" stroke="rgba(255,255,255,0.85)" strokeWidth={1.5} strokeDasharray="5 5" />
          <SvgText x="50" y="60" fontSize="28" fontWeight="700" fill="rgba(107,91,68,0.45)" textAnchor="middle">?</SvgText>
          {(kind.startsWith("mail-") || kind.startsWith("share-")) && (
            <G opacity={0.55}>
              <MailStar color={kind.startsWith("share-") ? SHARE_STAR : undefined} />
            </G>
          )}
        </G>
      ) : locked ? (
        <G>
          <Circle cx="50" cy="50" r="44" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.7)" strokeWidth={2.4} strokeDasharray="6 6" />
          <SvgText x="50" y="60" fontSize="30" fontWeight="700" fill="rgba(255,255,255,0.8)" textAnchor="middle">?</SvgText>
        </G>
      ) : (
        <G>
          <Circle cx="51" cy="52" r="46" fill="#000" opacity={0.08} />
          <Circle cx="50" cy="50" r="46" fill="#FFFDF8" stroke="#EADFD0" strokeWidth={1.2} />
          {art(kind)}
          {kind.startsWith("mail-") && <MailStar />}
          {kind.startsWith("share-") && <MailStar color={SHARE_STAR} />}
        </G>
      )}
    </Svg>
  );
}
