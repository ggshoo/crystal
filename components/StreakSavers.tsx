import { Text, View } from "react-native";

import { SeedIcon } from "@/components/SeedIcon";

/**
 * Crystal — streak saver cards (2026-12-18). Seeds and R&R days are both
 * "streak savers". Each card shows, as a picture, how you earn one:
 *   Seed:     seven days joined in a row  →  🌱
 *   R&R day:  seven check-ins, any days    →  🌦️
 * With `progress`, the dots fill in toward the next one.
 */
export function SaverCard({
  kind,
  have,
  max,
  progress,
}: {
  kind: "seed" | "rain";
  /** How many are saved now (omit in the intro). */
  have?: number;
  max: number;
  /** Days toward the next one, 0 to 7 (omit to show an example). */
  progress?: number;
}) {
  const seed = kind === "seed";
  const bg = seed ? "#EEF6E8" : "#EAF4FB";
  const ink = seed ? "#3F6B4C" : "#3E6E94";
  const soft = seed ? "#5C6E4E" : "#4E6A80";
  const full = have !== undefined && have >= max;
  const filled = progress === undefined ? 7 : full ? 7 : Math.max(0, Math.min(7, progress));
  const icon = seed ? <SeedIcon size={22} /> : <Text style={{ fontSize: 22 }}>🌦️</Text>;

  return (
    <View className="rounded-2xl px-4 py-3" style={{ backgroundColor: bg, alignSelf: "stretch" }}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center" style={{ gap: 6 }}>
          {seed ? <SeedIcon size={16} /> : <Text style={{ fontSize: 15 }}>🌦️</Text>}
          <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
            {seed ? "Seed" : "R&R day"}
          </Text>
        </View>
        {have !== undefined && (
          <Text className="font-body text-sm font-extrabold" style={{ color: ink }}>
            {have} of {max} saved
          </Text>
        )}
      </View>

      {/* How you earn one, as a picture. */}
      <View className="mt-2 flex-row items-center" style={{ gap: 8 }}>
        <View className="flex-1 flex-row items-center" style={{ justifyContent: seed ? "space-between" : "space-around" }}>
          {seed && <View style={{ position: "absolute", left: 6, right: 6, top: 8, height: 3, borderRadius: 2, backgroundColor: ink, opacity: 0.35 }} />}
          {Array.from({ length: 7 }, (_, i) => {
            const on = i < filled;
            return (
              <View
                key={i}
                style={{
                  width: 19,
                  height: 19,
                  borderRadius: 10,
                  backgroundColor: on ? ink : "#FFFFFF",
                  borderWidth: 2,
                  borderColor: ink,
                  alignItems: "center",
                  justifyContent: "center",
                  // R&R dots sit loose, not in a line: any 7 days count.
                  transform: seed ? [] : [{ translateY: i % 2 ? 4 : -4 }],
                }}
              >
                {on && (
                  <Text style={{ color: "#fff", fontSize: 10, fontWeight: "900", lineHeight: 12 }}>✓</Text>
                )}
              </View>
            );
          })}
        </View>
        <Text style={{ color: ink, fontSize: 16, fontWeight: "900" }}>→</Text>
        {icon}
      </View>
      <Text className="mt-1.5 font-body text-xs font-bold" style={{ color: ink }}>
        {seed ? "Earn one: check in 7 days in a row" : "Earn one: check in 7 times, any days"}
      </Text>

      {/* What it does. */}
      <Text className="mt-1 font-body text-xs font-semibold" style={{ color: soft }}>
        {seed ? "Use: miss a day and it covers it for you." : "Use: missed a day? Check in before noon the next morning and it still counts."}
      </Text>

      {progress !== undefined && (
        <Text className="mt-1 font-body text-xs" style={{ color: soft }}>
          {full ? "You're full. Use one to earn more." : `${filled} of 7 done. ${7 - filled} to go.`}
        </Text>
      )}
    </View>
  );
}
