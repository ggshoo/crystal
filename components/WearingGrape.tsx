import { View } from "react-native";
import Svg, { Circle, G, Path, Rect, Text as SvgText } from "react-native-svg";

import { ArtSticker } from "@/components/ArtSticker";
import { GrapeCompanion } from "@/components/GrapeCompanion";
import type { ItemSlug } from "@/lib/inventory";
import { DEFAULT_SPOT } from "@/lib/grape";

export type Outfit = "santa" | "scarf" | "skates" | "antlers" | "gift" | "chain" | "glasses" | "nose" | "chef" | "beard" | "sign";

/**
 * Crystal — a person's grape in their color, wearing one sticker (2026-12-16).
 * The sticker is drawn on its own, with no white backing, at (x, y): fractions
 * of the grape's width and height. Height is width × 1.3, like the grape.
 * Party grapes can also wear Christmas clothes and skates.
 */
export function WearingGrape({
  color,
  sticker,
  x = DEFAULT_SPOT.x,
  y = DEFAULT_SPOT.y,
  size = 56,
  stickerScale = 1,
  still = true,
  outfit,
  signSide = "right",
  equipped,
  emotionPrimary,
  plutchikEmotion,
}: {
  color?: string | null;
  sticker?: string | null;
  x?: number;
  y?: number;
  size?: number;
  /** Scale the worn sticker without changing the grape itself. */
  stickerScale?: number;
  still?: boolean;
  outfit?: Outfit[];
  /** Which way a held sign leans, so it points away from whoever is next to it. */
  signSide?: "left" | "right";
  /** Backpack items, passed on to the grape (e.g. the hat). */
  equipped?: ItemSlug[];
  emotionPrimary?: string;
  plutchikEmotion?: string;
}) {
  const h = size * 1.3;
  // The worn sticker is 60% of the grape's width (30% until 2026-12-28; Gigi asked for twice that, to be easy to see).
  const s = Math.round(size * 0.6 * stickerScale);
  const has = (o: Outfit) => !!outfit?.includes(o);
  return (
    <View style={{ width: size, height: h }} pointerEvents="none">
      {has("sign") && (
        // Behind the grape and past its box, so it never covers the face.
        <Svg width={size * 2} height={size * 1.5} viewBox="-50 -20 200 150" style={{ position: "absolute", left: -size * 0.5, top: -size * 0.2 }}>
          <SignShape side={signSide} />
        </Svg>
      )}
      {has("skates") && (
        <Svg width={size} height={size * 0.3} viewBox="0 0 100 30" style={{ position: "absolute", left: 0, top: h - size * 0.12 }}>
          <G stroke="#2A1E30" strokeWidth={2.2} strokeLinejoin="round">
            <Path d="M22 2 h14 v10 h6 v6 h-20 z" fill="#FFF6E3" />
            <Path d="M58 2 h14 v10 h6 v6 h-20 z" fill="#FFF6E3" />
            <Path d="M18 23 h28 M54 23 h28" strokeWidth={3} stroke="#8FA4B8" />
          </G>
        </Svg>
      )}
      <GrapeCompanion size={size} color={color} still={still} equipped={equipped} emotionPrimary={emotionPrimary} plutchikEmotion={plutchikEmotion} />
      {(has("santa") || has("scarf") || has("antlers") || has("chain") || has("glasses") || has("nose") || has("chef") || has("beard")) && (
        <Svg width={size} height={h} viewBox="0 0 100 130" style={{ position: "absolute", left: 0, top: 0 }}>
          <OutfitShapes outfit={outfit} />
        </Svg>
      )}
      {has("gift") && (
        <Svg width={size * 0.5} height={size * 0.5} viewBox="0 0 40 40" style={{ position: "absolute", left: size * 0.62, top: h * 0.6 }}>
          <G stroke="#2A1E30" strokeWidth={2} strokeLinejoin="round">
            <Rect x="4" y="12" width="32" height="24" rx="3" fill="#C8352E" />
            <Rect x="17" y="12" width="6" height="24" fill="#FFD86B" />
            <Path d="M20 12 C12 2 6 8 20 12 C34 8 28 2 20 12 Z" fill="#FFD86B" />
          </G>
        </Svg>
      )}
      {!!sticker && (
        <View style={{ position: "absolute", left: x * size - s / 2, top: y * h - s / 2, transform: [{ rotate: "-10deg" }] }}>
          <ArtSticker id={sticker} size={s} bare plain />
        </View>
      )}
    </View>
  );
}

/** The Merry Christmas sign, held up beside the grape and leaning outward. */
function SignShape({ side = "right" }: { side?: "left" | "right" }) {
  const right = side === "right";
  const x = right ? 104 : -4;
  return (
    <>
      <Path d={right ? "M80 96 L103 8" : "M20 96 L-3 8"} stroke="#2A1E30" strokeWidth={6.4} strokeLinecap="round" />
      <Path d={right ? "M80 96 L103 8" : "M20 96 L-3 8"} stroke="#8A6446" strokeWidth={3.8} strokeLinecap="round" />
      <G transform={`rotate(${right ? 12 : -12} ${x} 4)`}>
        <Rect x={x - 21} y="-9" width="42" height="26" rx="4" fill="#FFF9EC" stroke="#B5443A" strokeWidth={2.4} />
        <SvgText x={x} y="2" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#B5443A">Merry</SvgText>
        <SvgText x={x} y="12" textAnchor="middle" fontSize="8" fontWeight="800" fill="#4E7E5C">Christmas</SvgText>
      </G>
    </>
  );
}

/** The worn props, drawn in the grape's 100 x 130 box. */
function OutfitShapes({ outfit }: { outfit?: Outfit[] }) {
  const has = (o: Outfit) => !!outfit?.includes(o);
  return (
    <>
    {has("antlers") && (
      <G stroke="#8A6446" strokeWidth={4} strokeLinecap="round" fill="none">
        <Path d="M34 36 L26 14 M29 22 L18 18 M27 16 L30 6" />
        <Path d="M66 36 L74 14 M71 22 L82 18 M73 16 L70 6" />
        <Path d="M22 38 Q50 48 78 38" stroke="#B5443A" strokeWidth={3.5} />
      </G>
    )}
    {has("chef") && (
      <G stroke="#2A1E30" strokeWidth={2.4} strokeLinejoin="round">
        <Path d="M26 40 Q14 22 30 16 Q36 2 50 8 Q64 2 70 16 Q86 22 74 40 Z" fill="#FFFFFF" />
        <Rect x="24" y="36" width="52" height="11" rx="3" fill="#FFFFFF" />
        <Path d="M38 24 v12 M50 20 v16 M62 24 v12" stroke="#D9D3C4" strokeWidth={1.6} />
      </G>
    )}
    {has("santa") && (
      <G stroke="#2A1E30" strokeWidth={2.4} strokeLinejoin="round">
        <Path d="M20 44 Q36 6 72 14 Q86 18 88 34 L80 36 Q76 24 66 24 Q58 34 80 44 Z" fill="#C8352E" />
        <Rect x="16" y="38" width="68" height="11" rx="5.5" fill="#FFFFFF" />
        <Circle cx="86" cy="36" r="6" fill="#FFFFFF" />
      </G>
    )}
    {has("scarf") && (
      <G stroke="#2A1E30" strokeWidth={2} strokeLinejoin="round">
        <Path d="M18 106 Q50 118 82 106 L84 114 Q50 127 16 114 Z" fill="#C8352E" />
        <Path d="M64 112 L70 128 L60 129 L57 114 Z" fill="#C8352E" />
        <Path d="M30 110 L32 118 M46 113 L46 121 M62 113 L60 121" stroke="#4E7E5C" strokeWidth={3} />
      </G>
    )}
    {has("chain") && <Path d="M22 104 Q50 122 78 104" fill="none" stroke="#E1B84C" strokeWidth={4} strokeLinecap="round" strokeDasharray="3 3" />}
    {has("glasses") && (
      <G stroke="#2A1E30" strokeWidth={2.4} fill="none">
        <Circle cx="35" cy="81" r="12" />
        <Circle cx="65" cy="81" r="12" />
        <Path d="M47 81 H53" />
      </G>
    )}
    {has("nose") && <Circle cx="50" cy="96" r="6" fill="#C8352E" stroke="#2A1E30" strokeWidth={1.8} />}
    {has("beard") && (
      <G stroke="#2A1E30" strokeWidth={2.2} strokeLinejoin="round">
        <Path d="M31 103 Q27 118 37 124 Q44 129 50 127 Q56 129 63 124 Q73 118 69 103 Q64 109 57 107 Q53 111 50 110 Q47 111 43 107 Q36 109 31 103 Z" fill="#FFFFFF" />
      </G>
    )}
    </>
  );
}

/** Where each prop sits in the grape's 100 x 130 box, for drawing it alone. */
const PROP_BOX: Partial<Record<Outfit, string>> = {
  santa: "12 6 84 46",
  chef: "10 0 80 50",
  antlers: "14 2 72 50",
  glasses: "18 62 64 38",
  nose: "40 86 20 20",
  chain: "20 98 60 26",
  scarf: "12 100 76 32",
  beard: "24 98 52 34",
  sign: "68 -16 62 116",
};

/** Crystal: one prop on its own, with no grape (photo booth, 2026-12-20). */
export function PropArt({ outfit, size = 40 }: { outfit: Outfit; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox={PROP_BOX[outfit] ?? "0 0 100 130"} preserveAspectRatio="xMidYMid meet">
      {outfit === "sign" ? <SignShape /> : <OutfitShapes outfit={[outfit]} />}
    </Svg>
  );
}
