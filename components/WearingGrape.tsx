import { View } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import { ArtSticker } from "@/components/ArtSticker";
import { GrapeCompanion } from "@/components/GrapeCompanion";
import type { ItemSlug } from "@/lib/inventory";
import { DEFAULT_SPOT } from "@/lib/grape";

export type Outfit = "santa" | "scarf" | "skates" | "antlers" | "gift";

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
  still = true,
  outfit,
  equipped,
}: {
  color?: string | null;
  sticker?: string | null;
  x?: number;
  y?: number;
  size?: number;
  still?: boolean;
  outfit?: Outfit[];
  /** Backpack items, passed on to the grape (e.g. the hat). */
  equipped?: ItemSlug[];
}) {
  const h = size * 1.3;
  const s = Math.round(size * 0.3);
  const has = (o: Outfit) => !!outfit?.includes(o);
  return (
    <View style={{ width: size, height: h }} pointerEvents="none">
      {has("skates") && (
        <Svg width={size} height={size * 0.3} viewBox="0 0 100 30" style={{ position: "absolute", left: 0, top: h - size * 0.12 }}>
          <G stroke="#2A1E30" strokeWidth={2.2} strokeLinejoin="round">
            <Path d="M22 2 h14 v10 h6 v6 h-20 z" fill="#FFF6E3" />
            <Path d="M58 2 h14 v10 h6 v6 h-20 z" fill="#FFF6E3" />
            <Path d="M18 23 h28 M54 23 h28" strokeWidth={3} stroke="#8FA4B8" />
          </G>
        </Svg>
      )}
      <GrapeCompanion size={size} color={color} still={still} equipped={equipped} />
      {(has("santa") || has("scarf") || has("antlers")) && (
        <Svg width={size} height={h} viewBox="0 0 100 130" style={{ position: "absolute", left: 0, top: 0 }}>
          {has("antlers") && (
            <G stroke="#8A6446" strokeWidth={4} strokeLinecap="round" fill="none">
              <Path d="M34 36 L26 14 M29 22 L18 18 M27 16 L30 6" />
              <Path d="M66 36 L74 14 M71 22 L82 18 M73 16 L70 6" />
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
