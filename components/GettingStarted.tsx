import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { trackHomeSlotSeen, trackHomeSlotTapped } from "@/lib/analytics";
import type { HistoryEntry } from "@/lib/history";
import { fetchPage, myFriends } from "@/lib/social";
import { loadPage } from "@/lib/stickerBook";

/**
 * Home, after today's check-in, in someone's first week (2026-12-21): a short
 * list of what to do next. Goes away once everything is ticked or the week is up.
 * Guests can't add friends, so they don't see that line; the "Save an account"
 * card at the top of home covers it.
 */
const WEEK = 7 * 24 * 60 * 60 * 1000;

export function GettingStarted({ userId, isGuest, entries, days, refresh }: { userId: string; isGuest: boolean; entries: HistoryEntry[]; days: number; refresh: number }) {
  const router = useRouter();
  const first = entries.length ? Math.min(...entries.map((e) => new Date(e.occurred_at).getTime())) : 0;
  const firstWeek = first > 0 && Date.now() - first < WEEK;
  const [facts, setFacts] = useState<{ placed: boolean; friend: boolean } | null>(null);
  useEffect(() => {
    if (!firstWeek) return;
    let off = false;
    void (async () => {
      const [here, saved, friends] = await Promise.all([
        loadPage(userId),
        fetchPage(userId).catch(() => null),
        isGuest ? Promise.resolve([]) : myFriends(),
      ]);
      if (!off) setFacts({ placed: here.length > 0 || !!saved?.length, friend: friends.length > 0 });
    })();
    return () => {
      off = true;
    };
  }, [userId, isGuest, firstWeek, refresh]);

  const steps: { text: string; done: boolean; to?: "/stickers" | "/friends" }[] = facts
    ? [
        { text: "Check in", done: true },
        { text: "Put your sticker in your book", done: facts.placed, to: "/stickers" },
        ...(isGuest ? [] : [{ text: "Add a friend", done: facts.friend, to: "/friends" as const }]),
        { text: "Come back tomorrow for a new sticker", done: days >= 2 },
      ]
    : [];
  const show = firstWeek && steps.some((s) => !s.done);
  useEffect(() => {
    if (show) trackHomeSlotSeen("getting_started");
  }, [show]);
  if (!show) return null;

  return (
    <View className="mt-5 w-full rounded-2xl px-4 py-3" style={{ backgroundColor: "rgba(255,255,255,0.85)", borderWidth: 1.5, borderColor: "#8E5CB840" }}>
      <Text className="mb-1 font-body text-xs font-bold uppercase tracking-widest" style={{ color: "#8E5CB8" }}>
        Getting started · {steps.filter((s) => s.done).length} of {steps.length}
      </Text>
      {steps.map((s, i) => (
        <Pressable
          key={s.text}
          disabled={s.done || !s.to}
          onPress={() => {
            if (!s.to) return;
            trackHomeSlotTapped("getting_started");
            router.push(s.to);
          }}
          accessibilityRole={s.to && !s.done ? "button" : undefined}
          accessibilityLabel={`${s.text}${s.done ? ", done" : ""}`}
          className="flex-row items-center"
          style={{ gap: 10, minHeight: 44, borderTopWidth: i ? 1 : 0, borderTopColor: "rgba(46,36,22,0.08)" }}
        >
          <View
            className="items-center justify-center rounded-full"
            style={{ width: 24, height: 24, backgroundColor: s.done ? "#4E7E5C" : "#FFFFFF", borderWidth: s.done ? 0 : 2, borderColor: "#CDBFE0" }}
          >
            {s.done && <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 13 }}>✓</Text>}
          </View>
          <Text className="flex-1 font-body text-sm font-bold" style={{ color: s.done ? "#8A7A66" : "#2E2416" }}>
            {s.text}
          </Text>
          {!!s.to && !s.done && <Text style={{ color: "#8E5CB8", fontWeight: "800", fontSize: 16 }}>→</Text>}
        </Pressable>
      ))}
    </View>
  );
}
