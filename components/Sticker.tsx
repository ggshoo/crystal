import { ReactNode } from "react";
import { Circle, Ellipse, G, Path, Svg, Text as SvgText } from "react-native-svg";

import type { StickerKind } from "@/lib/stickers";

/**
 * Crystal — stickers for the sticker book. Round die-cut stickers with a
 * white edge, drawn in the grape's style: flat colors, a warm outline, dot
 * eyes. 100 × 100 box.
 */

const LINE = "#4A3448";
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
    case "streak7":
      return (
        <G>
          <MiniGrape cx={50} cy={56} r={21} />
          <Path d="M 32 40 Q 32 20 50 20 Q 68 20 68 40 Z" fill="#D9767A" {...ink(2.4)} />
          <Path d="M 30 37 h 40 a 3.5 3.5 0 0 1 0 7 h -40 a 3.5 3.5 0 0 1 0 -7 z" fill="#C25E63" {...ink(2.2)} />
          <Circle cx="50" cy="18" r="5" fill="#FFF6E3" {...ink(2)} />
        </G>
      );
    case "streak14":
      return (
        <G>
          {["#F29A6B", "#FFD86B", "#A8CC8C", "#A9C7EA"].map((c, i) => (
            <Path key={c} d={`M ${18 + i * 6} 70 A ${32 - i * 6} ${32 - i * 6} 0 0 1 ${82 - i * 6} 70`} fill="none" stroke={c} strokeWidth={6} />
          ))}
          <Path d="M 18 70 A 32 32 0 0 1 82 70" fill="none" {...ink(2)} />
          <Path d="M 42 70 A 8 8 0 0 1 58 70" fill="none" {...ink(2)} />
          <Ellipse cx="22" cy="72" rx="9" ry="6" fill="#fff" {...ink(2)} />
          <Ellipse cx="78" cy="72" rx="9" ry="6" fill="#fff" {...ink(2)} />
        </G>
      );
    case "streak30":
      return (
        <G>
          <MiniGrape cx={50} cy={58} r={20} />
          <Path d="M 34 40 L 36 22 L 43 31 L 50 18 L 57 31 L 64 22 L 66 40 Z" fill="#FFD86B" {...ink(2.4)} />
          <Circle cx="50" cy="30" r="2.4" fill="#F29A6B" />
        </G>
      );
  }
}

/**
 * A round sticker. `locked` shows a faint dashed outline with a question
 * mark, for stickers not earned yet.
 */
export function Sticker({ kind, size = 64, locked }: { kind: StickerKind; size?: number; locked?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {locked ? (
        <G>
          <Circle cx="50" cy="50" r="44" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.7)" strokeWidth={2.4} strokeDasharray="6 6" />
          <SvgText x="50" y="60" fontSize="30" fontWeight="700" fill="rgba(255,255,255,0.8)" textAnchor="middle">?</SvgText>
        </G>
      ) : (
        <G>
          <Circle cx="51" cy="52" r="46" fill="#000" opacity={0.08} />
          <Circle cx="50" cy="50" r="46" fill="#FFFDF8" stroke="#EADFD0" strokeWidth={1.2} />
          {art(kind)}
        </G>
      )}
    </Svg>
  );
}
