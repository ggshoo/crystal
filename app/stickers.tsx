import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { FadeIn } from "@/components/FadeIn";
import { glassSurface } from "@/components/Glass";
import { Scene } from "@/components/Scene";
import { Sticker } from "@/components/Sticker";
import { fetchAllEntries, HistoryEntry } from "@/lib/history";
import { currentScene } from "@/lib/scene";
import {
  earnedSpecials,
  FEELING_STICKER_NAME,
  SPECIALS,
  stickerForEntry,
  stickerStats,
} from "@/lib/stickers";
import { useAuthStore } from "@/store/useAuthStore";

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

/**
 * Sticker book (2026-12-02; replaces the backpack). One page per month with
 * each day's sticker on its date, and a shelf of special stickers on top.
 */
export default function StickerBook() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const authInitialized = useAuthStore((s) => s.initialized);
  const scene = currentScene();
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [offset, setOffset] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    if (!authInitialized || !user) return;
    let cancelled = false;
    fetchAllEntries(user.id).then((r) => {
      if (!cancelled) setEntries(r);
    });
    return () => {
      cancelled = true;
    };
  }, [authInitialized, user]);

  const stats = stickerStats(entries ?? []);
  const specials = new Set(earnedSpecials(stats));
  const total = stats.total + specials.size;

  const byDay = new Map<string, HistoryEntry>();
  for (const e of entries ?? []) {
    const k = dayKey(new Date(e.occurred_at));
    if (!byDay.has(k)) byDay.set(k, e);
  }

  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - offset, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array.from({ length: first.getDay() }, () => null),
    ...Array.from({ length: days }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1)),
  ];
  while (cells.length % 7) cells.push(null);
  const oldest = entries?.length ? new Date(entries[entries.length - 1].occurred_at) : now;
  const canGoBack = first.getTime() > new Date(oldest.getFullYear(), oldest.getMonth(), 1).getTime();
  const monthLabel = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const pickedEntry = picked ? byDay.get(picked) : undefined;

  const Arrow = ({ dir, label, enabled, onPress }: { dir: string; label: string; enabled: boolean; onPress: () => void }) => (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-9 w-9 items-center justify-center rounded-full transition-all duration-200 hover:scale-110"
      style={{ backgroundColor: "rgba(255,255,255,0.72)", borderWidth: 1, borderColor: "rgba(255,255,255,0.9)", opacity: enabled ? 1 : 0.3 }}
    >
      <Text className="font-body text-lg font-bold" style={{ color: "#2E2416", lineHeight: 20 }}>
        {dir}
      </Text>
    </Pressable>
  );

  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 56, width: "100%", maxWidth: 640, alignSelf: "center" }}
      >
        <Pressable onPress={() => router.push("/")} className="mb-6 self-start px-2 py-2 hover:opacity-70">
          <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
            ← Home
          </Text>
        </Pressable>

        <View className="mb-5 flex-row items-end justify-between">
          <Text className="font-display text-4xl font-medium tracking-tight" style={{ color: scene.ink }}>
            Sticker book
          </Text>
          {entries && (
            <Text className="mb-1 font-body text-sm font-semibold" style={{ color: scene.subInk }}>
              {total} {total === 1 ? "sticker" : "stickers"}
            </Text>
          )}
        </View>

        {entries === null ? (
          <View className="items-center py-10">
            <ActivityIndicator color="#E97451" />
          </View>
        ) : (
          <>
            {/* Special stickers */}
            <FadeIn delay={80}>
              <View className="mb-6 rounded-3xl px-4 py-4" style={glassSurface}>
                <Text className="mb-3 font-body text-[11px] font-bold uppercase tracking-widest" style={{ color: scene.subInk }}>
                  Special
                </Text>
                <View className="flex-row flex-wrap justify-between gap-y-3">
                  {SPECIALS.map((s) => {
                    const has = specials.has(s.kind);
                    return (
                      <View key={s.kind} className="items-center" style={{ width: 92 }}>
                        <Sticker kind={s.kind} size={60} locked={!has} />
                        <Text className="mt-1 text-center font-body text-xs font-bold" style={{ color: scene.ink, opacity: has ? 1 : 0.6 }}>
                          {has ? s.name : "?"}
                        </Text>
                        <Text className="text-center font-body text-[10px]" style={{ color: scene.subInk }}>
                          {s.how}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </FadeIn>

            {/* This month's page */}
            <FadeIn delay={160}>
              <View className="rounded-3xl px-4 py-4" style={glassSurface}>
                <View className="mb-4 flex-row items-center justify-center gap-4">
                  <Arrow dir="‹" label="Previous month" enabled={canGoBack} onPress={() => { setOffset(offset + 1); setPicked(null); }} />
                  <Text className="min-w-[130px] text-center font-body text-base font-bold" style={{ color: scene.ink }}>
                    {monthLabel}
                  </Text>
                  <Arrow dir="›" label="Next month" enabled={offset > 0} onPress={() => { setOffset(offset - 1); setPicked(null); }} />
                </View>
                <View className="mb-1 flex-row justify-between">
                  {WEEKDAYS.map((w, i) => (
                    <View key={i} style={{ width: 52 }} className="items-center">
                      <Text className="font-body text-[10px] font-bold" style={{ color: scene.subInk }}>
                        {w}
                      </Text>
                    </View>
                  ))}
                </View>
                {Array.from({ length: cells.length / 7 }, (_, r) => (
                  <View key={r} className="mb-1 flex-row justify-between">
                    {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
                      if (!d) return <View key={i} style={{ width: 52, height: 58 }} />;
                      const k = dayKey(d);
                      const e = byDay.get(k);
                      return (
                        <Pressable
                          key={i}
                          disabled={!e}
                          onPress={() => setPicked(picked === k ? null : k)}
                          className="items-center transition-all duration-200 hover:scale-110"
                          style={{ width: 52, height: 58 }}
                        >
                          {e ? (
                            <Sticker kind={stickerForEntry(e)} size={46} />
                          ) : (
                            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: "rgba(255,255,255,0.14)" }} />
                          )}
                          <Text className="font-body text-[10px] font-semibold" style={{ color: scene.subInk }}>
                            {d.getDate()}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
                {pickedEntry && (
                  <Text className="mt-2 text-center font-body text-sm font-semibold" style={{ color: scene.ink }}>
                    {FEELING_STICKER_NAME[stickerForEntry(pickedEntry)]}
                    {pickedEntry.emotion ? ` · ${pickedEntry.emotion.specific_name}` : ""}
                  </Text>
                )}
              </View>
            </FadeIn>

            {entries.length === 0 && (
              <Text className="mt-6 text-center font-body text-sm font-semibold" style={{ color: scene.subInk }}>
                Check in to earn your first sticker.
              </Text>
            )}
          </>
        )}
      </ScrollView>
    </Scene>
  );
}
