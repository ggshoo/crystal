import { Pressable, Text, View } from "react-native";

import { Sticker } from "@/components/Sticker";
import { type Challenge, challengeTitle } from "@/lib/challenges";
import type { StickerKind } from "@/lib/stickers";

/**
 * "You earned a real sticker!" (2026-12-21). Shows on the done screen right
 * after the check-in that finishes a physical sticker challenge, and at the
 * top of home until they add an address. Tapping opens /mail.
 */
export function StickerWonCard({ challenge, onPress }: { challenge: Challenge; onPress: () => void }) {
  const gift = challenge.reward === "shareable";
  const title = gift ? "You earned a real sticker to share!" : "You earned a real sticker!";
  const button = gift ? "Choose who gets it" : "Tell us where to mail it";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title} Physical Sticker Challenge complete: ${challengeTitle(challenge)}. ${button}.`}
      className="mb-6 w-full items-center rounded-3xl px-5 py-5 hover:scale-105"
      style={{ backgroundColor: "#FFF9EE", borderWidth: 2, borderColor: "#8E5CB8", maxWidth: 380, shadowColor: "#8E5CB8", shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } }}
    >
      <View style={{ transform: [{ rotate: "-6deg" }] }}>
        <Sticker kind={challenge.sticker as StickerKind} size={84} />
      </View>
      <Text className="mt-3 text-center font-display text-2xl font-bold" style={{ color: "#2E2416" }}>
        {title}
      </Text>
      <Text className="mt-1 text-center font-body text-base font-semibold" style={{ color: "#6B5B44" }}>
        Physical Sticker Challenge complete{"\n"}
        {challengeTitle(challenge)}
      </Text>
      <View className="mt-4 rounded-full px-6 py-3" style={{ backgroundColor: "#8E5CB8" }}>
        <Text className="font-body text-base font-bold text-white">{button}</Text>
      </View>
    </Pressable>
  );
}
