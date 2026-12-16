import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { WearingGrape } from "@/components/WearingGrape";

/**
 * Crystal — a home card announcing "Your grape" (2026-12-16). Shows on
 * Dec 16 and 17, 2026 (local date) to signed-in people who haven't set their
 * grape yet. Closing it hides it on this device.
 */
const DAYS = ["2026-12-16", "2026-12-17"];
const KEY = "crystal.news.grape.closed";

export function GrapeNewsCard({ hasGrape, isGuest }: { hasGrape: boolean; isGuest: boolean }) {
  const router = useRouter();
  const [closed, setClosed] = useState<boolean | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setClosed(v === "1"))
      .catch(() => setClosed(false));
  }, []);
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (isGuest || hasGrape || closed !== false || !DAYS.includes(today)) return null;
  const close = () => {
    setClosed(true);
    void AsyncStorage.setItem(KEY, "1").catch(() => {});
  };
  return (
    <Pressable
      onPress={() => router.push("/profile")}
      accessibilityRole="button"
      accessibilityLabel="New: dress up your grape. Pick a color and wear a sticker."
      className="mb-4 w-full max-w-md flex-row items-center rounded-3xl px-4 py-3"
      style={{ backgroundColor: "#F3ECF8", gap: 12, borderWidth: 1.5, borderColor: "#D9C7E8" }}
    >
      <View className="flex-row" style={{ marginLeft: -2 }}>
        <WearingGrape color="#F2A7BD" sticker="party:christmas-2026:gingerbread" size={34} />
        <View style={{ marginLeft: -8 }}>
          <WearingGrape color="#B5D68E" size={34} />
        </View>
      </View>
      <View style={{ flex: 1 }}>
        <Text className="font-body text-[10.5px] font-bold uppercase" style={{ color: "#8E5CB8", letterSpacing: 1.4 }}>
          New
        </Text>
        <Text className="font-display text-[17px]" style={{ color: "#2E2416", lineHeight: 21 }}>
          Dress up your grape
        </Text>
        <Text className="mt-0.5 font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
          Pick a color and wear a sticker from your book. Friends will see it.
        </Text>
      </View>
      <Pressable onPress={close} accessibilityLabel="Close" hitSlop={10} className="px-1 py-1">
        <Text className="font-body text-base font-bold" style={{ color: "#8A7A66" }}>
          ✕
        </Text>
      </Pressable>
    </Pressable>
  );
}
