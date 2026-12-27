import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

/**
 * The physical sticker challenge on home, as one slim row (2026-12-26, Gigi
 * picked option A). Tap it to open a progress bar and a link to the
 * challenge; tap again to fold it. It remembers open or folded.
 */
const KEY = "crystal.home.challengeOpen";

export function ChallengeRow({
  width,
  label,
  value,
  goal,
  detail,
  ink,
  subInk,
  onOpen,
}: {
  width: number;
  label: string;
  value: number;
  goal: number;
  detail: string;
  ink: string;
  subInk: string;
  onOpen: () => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setOpen(v === "1"))
      .catch(() => {});
  }, []);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    AsyncStorage.setItem(KEY, next ? "1" : "0").catch(() => {});
  };
  const done = Math.min(value, goal);
  const pct = goal > 0 ? done / goal : 0;
  return (
    <View className="mt-4 rounded-2xl" style={{ width, backgroundColor: "rgba(255,255,255,0.3)", borderWidth: 1, borderColor: "rgba(255,255,255,0.6)" }}>
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${label}, ${done} of ${goal}`}
        className="flex-row items-center px-4 py-2.5"
        style={{ gap: 8 }}
      >
        <Text style={{ fontSize: 15, color: "#C9962E" }}>★</Text>
        <Text className="flex-1 font-body text-sm font-bold" style={{ color: ink }} numberOfLines={1}>
          {label}
        </Text>
        <Text className="font-body text-sm font-bold" style={{ color: subInk }}>
          {done}/{goal}
        </Text>
        <Text style={{ fontSize: 12, color: subInk, transform: [{ rotate: open ? "180deg" : "0deg" }] }}>▾</Text>
      </Pressable>
      {open && (
        <View className="px-4 pb-3">
          <View style={{ height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.55)", overflow: "hidden" }}>
            <View style={{ width: `${Math.round(pct * 100)}%`, height: 8, borderRadius: 4, backgroundColor: "#C9962E" }} />
          </View>
          <View className="mt-2 flex-row items-center justify-between">
            <Text className="font-body text-xs font-semibold" style={{ color: subInk }}>
              {detail}
            </Text>
            <Pressable onPress={onOpen} accessibilityRole="link" hitSlop={8}>
              <Text className="font-body text-xs font-bold" style={{ color: ink }}>
                See challenge ›
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}
