import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { coreOf, wordOf } from "@/components/Analytics";
import { glassSurface } from "@/components/Glass";
import { Scene } from "@/components/Scene";
import { findPrimary } from "@/lib/emotions";
import { fetchAllEntries, formatEntryDate, type HistoryEntry } from "@/lib/history";
import { currentScene } from "@/lib/scene";
import { useAuthStore } from "@/store/useAuthStore";

const INK = "#2E2416";
const SUB = "#6B5B44";
const DAY = 86_400_000;

/**
 * One core feeling over the last 30 days (2026-12-08): how often, the words
 * chosen under it, and a few lines you wrote on those days.
 */
export default function FeelingPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const scene = currentScene();
  const user = useAuthStore((s) => s.user);
  const ready = useAuthStore((s) => s.initialized);
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const primary = findPrimary(slug);

  useEffect(() => {
    if (!ready || !user) return;
    let cancelled = false;
    fetchAllEntries(user.id).then((r) => !cancelled && setEntries(r));
    return () => {
      cancelled = true;
    };
  }, [ready, user]);

  const now = Date.now();
  const mine = (entries ?? []).filter((e) => coreOf(e)?.slug === slug);
  const last30 = mine.filter((e) => now - new Date(e.occurred_at).getTime() < 30 * DAY);
  const prev30 = mine.filter((e) => {
    const age = now - new Date(e.occurred_at).getTime();
    return age >= 30 * DAY && age < 60 * DAY;
  });
  const change =
    prev30.length === 0 ? "" : last30.length > prev30.length ? " · more than before" : last30.length < prev30.length ? " · less than before" : " · same as before";

  const words = new Map<string, number>();
  for (const e of last30) {
    const w = wordOf(e);
    if (w) words.set(w, (words.get(w) ?? 0) + 1);
  }
  const wordList = [...words.entries()].sort((a, b) => b[1] - a[1]);
  const maxN = Math.max(1, ...wordList.map(([, n]) => n));

  const written = last30
    .map((e) => {
      const j = e.journal;
      const text = (j && [j.why_feeling, j.what_is_hard, j.reflection, j.what_is_life_giving].find((v) => v && v.trim())) || e.quick_note;
      return text ? { e, text: text.trim() } : null;
    })
    .filter((x): x is { e: HistoryEntry; text: string } => !!x)
    .slice(0, 5);

  const color = primary?.color ?? "#ccc";
  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 56, width: "100%", maxWidth: 640, alignSelf: "center" }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.push("/history"))} className="mb-4 self-start px-2 py-2 hover:opacity-70">
          <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
            ← Patterns
          </Text>
        </Pressable>

        {entries === null ? (
          <ActivityIndicator color="#E97451" />
        ) : (
          <>
            <View className="mb-4 flex-row items-center rounded-3xl px-4 py-4" style={[glassSurface, { gap: 12 }]}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color }} />
              <View className="flex-1">
                <Text className="font-display text-3xl font-medium" style={{ color: scene.ink }}>
                  {primary?.name ?? slug}
                </Text>
                <Text className="font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                  {last30.length} time{last30.length === 1 ? "" : "s"} in 30 days{change}
                </Text>
              </View>
            </View>

            {wordList.length > 0 && (
              <View className="mb-4 rounded-3xl px-4 py-4" style={glassSurface}>
                <Text className="mb-2 font-body text-[10.5px] font-bold uppercase" style={{ color: scene.subInk, letterSpacing: 1 }}>
                  The words
                </Text>
                {wordList.map(([w, n]) => (
                  <View key={w} className="mb-2 flex-row items-center">
                    <Text className="w-28 font-body text-sm font-semibold" style={{ color: scene.ink }} numberOfLines={1}>
                      {w}
                    </Text>
                    <View className="mx-2 h-2 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: "rgba(107,91,68,0.12)" }}>
                      <View style={{ width: `${(n / maxN) * 100}%`, height: "100%", backgroundColor: color }} />
                    </View>
                    <Text className="w-5 text-right font-body text-xs font-bold" style={{ color: scene.subInk }}>
                      {n}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {written.length > 0 && (
              <View className="mb-4 rounded-3xl px-4 py-4" style={glassSurface}>
                <Text className="mb-2 font-body text-[10.5px] font-bold uppercase" style={{ color: scene.subInk, letterSpacing: 1 }}>
                  What you wrote
                </Text>
                {written.map(({ e, text }) => (
                  <View key={e.id} className="mb-2 rounded-2xl px-3 py-2.5" style={{ backgroundColor: "rgba(255,255,255,0.75)" }}>
                    <Text className="font-body text-[11px] font-bold" style={{ color: SUB }}>
                      {formatEntryDate(e.occurred_at)} · {wordOf(e)}
                    </Text>
                    <Text className="mt-0.5 font-body text-sm" style={{ color: INK }} numberOfLines={3}>
                      {text}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {last30.length === 0 && (
              <Text className="mt-4 text-center font-body text-sm" style={{ color: scene.subInk }}>
                Not in the last 30 days.
              </Text>
            )}
          </>
        )}
      </ScrollView>
    </Scene>
  );
}
