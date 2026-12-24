import { Pressable, Text, View } from "react-native";

import { haptic } from "@/lib/haptics";

const PURPLE = "#8E5CB8";

/**
 * Your sticker book pages as small numbered tiles (2026-12-24). A filled tile
 * is shared with this friend; an outlined one stays private. Tap to switch.
 * Replaces the row of 👀 and 🔒 chips, which read as noisy.
 */
export function PageTiles({
  total,
  visible,
  onToggle,
  who,
}: {
  total: number;
  visible: number[];
  onToggle: (page: number) => void;
  who: string;
}) {
  return (
    <View>
      <View className="flex-row flex-wrap justify-center" style={{ gap: 8 }}>
        {Array.from({ length: total }, (_, n) => {
          const on = visible.includes(n);
          return (
            <Pressable
              key={n}
              onPress={() => {
                haptic.tap();
                onToggle(n);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`Page ${n + 1}, ${on ? `shared with ${who}` : "private"}`}
              className="items-center justify-center rounded-xl hover:opacity-80"
              style={{
                width: 42,
                height: 42,
                backgroundColor: on ? PURPLE : "transparent",
                borderWidth: 1.5,
                borderColor: on ? PURPLE : "rgba(74,52,72,0.25)",
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: "700", color: on ? "#fff" : "#8A7A62" }}>{n + 1}</Text>
            </Pressable>
          );
        })}
      </View>
      <View className="mt-3 flex-row items-center justify-center" style={{ gap: 14 }}>
        <View className="flex-row items-center" style={{ gap: 5 }}>
          <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: PURPLE }} />
          <Text className="font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
            Shared
          </Text>
        </View>
        <View className="flex-row items-center" style={{ gap: 5 }}>
          <View style={{ width: 12, height: 12, borderRadius: 4, borderWidth: 1.5, borderColor: "rgba(74,52,72,0.3)" }} />
          <Text className="font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
            Private
          </Text>
        </View>
      </View>
    </View>
  );
}
