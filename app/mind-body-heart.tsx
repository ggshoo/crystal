import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text } from "react-native";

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
      </ScrollView>
    </Scene>
  );
}
