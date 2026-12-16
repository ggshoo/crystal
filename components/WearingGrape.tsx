import { View } from "react-native";

import { ArtSticker } from "@/components/ArtSticker";
import { GrapeCompanion } from "@/components/GrapeCompanion";
import { DEFAULT_SPOT } from "@/lib/grape";

/**
 * Crystal — a person's grape in their color, wearing one sticker (2026-12-16).
 * The sticker is drawn on its own, with no white backing, at (x, y): fractions
 * of the grape's width and height. Height is width × 1.3, like the grape.
 */
export function WearingGrape({
  color,
  sticker,
  x = DEFAULT_SPOT.x,
  y = DEFAULT_SPOT.y,
  size = 56,
  still = true,
}: {
  color?: string | null;
  sticker?: string | null;
  x?: number;
  y?: number;
  size?: number;
  still?: boolean;
}) {
  const h = size * 1.3;
  const s = Math.round(size * 0.36);
  return (
    <View style={{ width: size, height: h }} pointerEvents="none">
      <GrapeCompanion size={size} color={color} still={still} />
      {!!sticker && (
        <View style={{ position: "absolute", left: x * size - s / 2, top: y * h - s / 2, transform: [{ rotate: "-10deg" }] }}>
          <ArtSticker id={sticker} size={s} bare plain />
        </View>
      )}
    </View>
  );
}
