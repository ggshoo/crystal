import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, Text } from "react-native";

import { MindBodyHeart } from "@/components/MindBodyHeart";
import { WINDOW_DAYS } from "@/components/Patterns";
import { Scene } from "@/components/Scene";
import { fetchAllEntries, type HistoryEntry } from "@/lib/history";
import { currentScene } from "@/lib/scene";
import { useAuthStore } from "@/store/useAuthStore";

/** A closer look at Mind, Body and Heart, opened from History (2026-12-21). */
export default function MindBodyHeartPage() {
  const router = useRouter();
  const scene = currentScene();
  const user = useAuthStore((s) => s.user);
  const ready = useAuthStore((s) => s.initialized);
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);

  useEffect(() => {
    if (!ready || !user) return;
    let cancelled = false;
    fetchAllEntries(user.id).then((r) => !cancelled && setEntries(r));
    return () => {
      cancelled = true;
    };
  }, [ready, user]);

  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 56, width: "100%", maxWidth: 640, alignSelf: "center" }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.push("/history"))} className="mb-4 self-start px-2 py-2 hover:opacity-70">
          <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
            ← History
          </Text>
        </Pressable>
        <Text className="font-display text-3xl font-medium" style={{ color: scene.ink }}>
          Mind, Body, Heart
        </Text>
        <Text className="mb-4 mt-1 font-body text-sm" style={{ color: scene.subInk }}>
          What the last {WINDOW_DAYS} days have been like. Tap a line to see where it comes from.
        </Text>
        {entries === null ? <ActivityIndicator color="#E97451" /> : <MindBodyHeart entries={entries} scene={scene} />}
        {/* Where the framework came from, as Gigi asked (2026-12-21). */}
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL("https://www.wearehealingtogether.org/our-work")} hitSlop={8} className="mt-1 rounded-2xl px-4 py-3 hover:opacity-80" style={{ backgroundColor: "rgba(255,253,246,0.7)" }}>
          <Text className="text-center font-body text-xs leading-relaxed" style={{ color: "#6B5B44" }}>
            We learned to check in with mind, body and heart from <Text className="font-bold underline">Healing Together</Text>, formerly Gratitude Alliance.
          </Text>
        </Pressable>
      </ScrollView>
    </Scene>
  );
}
