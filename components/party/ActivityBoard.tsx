import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";

import { type Activity, activityToday } from "@/lib/party";

/**
 * Today at the market (2026-12-26, Gigi picked see-through bubbles and a
 * small pale tab). The first visit each day, the latest 5 float in on the
 * left (moved top left, bigger, 2026-12-26) and fade after 8 seconds. After that it's a tiny "Today" tab: tap it
 * to float them again. Something new pops in as one bubble for 5 seconds.
 * No scrolling back: only the latest 5, today only. When nothing has happened
 * yet today, the server sends yesterday's latest and the tab says "Yesterday"
 * (2026-12-28, migration 068).
 */
const SEEN_KEY = "crystal.party.activitySeenDay";
const SHOW_MS = 8000;
const NEW_MS = 5000;

const ago = (iso: string) => {
  const m = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 1 ? "now" : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h`;
};

export function ActivityBoard({ top }: { top: number }) {
  const [items, setItems] = useState<Activity[]>([]);
  const [shown, setShown] = useState<Activity[]>([]);
  const fade = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const newest = useRef<string | null>(null);

  const float = (list: Activity[], ms: number) => {
    if (!list.length) return;
    if (timer.current) clearTimeout(timer.current);
    setShown(list);
    fade.stopAnimation();
    Animated.timing(fade, { toValue: 1, duration: 350, useNativeDriver: true }).start();
    timer.current = setTimeout(() => {
      Animated.timing(fade, { toValue: 0, duration: 700, useNativeDriver: true }).start(() => setShown([]));
    }, ms);
  };

  useEffect(() => {
    let live = true;
    const load = async (first: boolean) => {
      const list = await activityToday().catch(() => [] as Activity[]);
      if (!live) return;
      setItems(list);
      const top1 = list[0]?.at ?? null;
      if (first) {
        newest.current = top1;
        // Once a day, on its own.
        const today = new Date().toDateString();
        const seen = await AsyncStorage.getItem(SEEN_KEY).catch(() => null);
        if (seen !== today && list.length) {
          void AsyncStorage.setItem(SEEN_KEY, today).catch(() => {});
          float(list, SHOW_MS);
        }
        return;
      }
      // Something new since the last look: one bubble, unless it's mine.
      if (top1 && top1 !== newest.current) {
        newest.current = top1;
        if (!list[0].mine) float([list[0]], NEW_MS);
      }
    };
    void load(true);
    const poll = setInterval(() => void load(false), 30000);
    return () => {
      live = false;
      clearInterval(poll);
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!items.length) return null;
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const label = items.every((a) => new Date(a.at) < midnight) ? "Yesterday" : "Today";
  const tabH = label === "Today" ? 64 : 88;
  return (
    // Top left, bigger and easier to read (2026-12-26, Gigi).
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, top, alignItems: "flex-start" }}>
      <Pressable
        onPress={() => float(items, SHOW_MS)}
        accessibilityRole="button"
        accessibilityLabel={`${label} at the market`}
        hitSlop={10}
        style={{ width: 24, height: tabH, borderTopRightRadius: 10, borderBottomRightRadius: 10, backgroundColor: "rgba(20,18,50,0.6)", alignItems: "center", justifyContent: "center" }}
      >
        <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700", transform: [{ rotate: "90deg" }], width: tabH - 8, textAlign: "center" }}>{label}</Text>
      </Pressable>
      {shown.length > 0 && (
        <Animated.View pointerEvents="none" style={{ opacity: fade, marginTop: -tabH, marginLeft: 32, width: 250, gap: 6 }}>
          {shown.map((a, i) => (
            <View key={`${a.at}-${i}`} style={{ backgroundColor: "rgba(20,18,50,0.78)", borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, opacity: shown.length > 1 ? [1, 1, 0.85, 0.7, 0.55][i] ?? 0.55 : 1 }}>
              <Text className="font-body" style={{ color: "#fff", fontSize: 15, lineHeight: 20 }}>
                <Text style={{ fontWeight: "800" }}>{a.mine ? "You" : a.first_name}</Text> {a.mine ? a.what.replace(/\btheir\b/, "your") : a.what}
                <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 13 }}>  {ago(a.at)}</Text>
              </Text>
            </View>
          ))}
        </Animated.View>
      )}
    </View>
  );
}
