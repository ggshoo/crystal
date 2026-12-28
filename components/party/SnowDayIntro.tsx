import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Rect } from "react-native-svg";

import { ArtSticker } from "@/components/ArtSticker";
import { Btn, INK } from "@/components/party/ui";
import { claimLiftPass, partyStickerId } from "@/lib/party";

/**
 * Crystal — the snow day movie (2026-12-27, Gigi). The day Snow Day Slopes
 * opens, walking into the market starts a snowstorm over the square, then the
 * news, one line at a time: a snowstorm has arrived... that means... a
 * perfect SKI DAY! Let's hit the slopes! Then the surprise booth is open,
 * and everyone gets a Ski Lift Pass sticker: free rides all day (065).
 */
const LINES = ["A snowstorm has arrived…", "That means…", "A perfect SKI DAY!", "Let's hit the slopes!"];
const LINE_MS = 1700;

export function SnowDayIntro({ onGo, onClose }: { onGo: () => void; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const [t, setT] = useState(0);
  const flakes = useMemo(
    () => Array.from({ length: 140 }, () => ({ x: Math.random() * width, y: Math.random() * height, r: 1.5 + Math.random() * 3.5, v: 70 + Math.random() * 140, d: Math.random() * 6 })),
    [width, height]
  );
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setT((Date.now() - start) / 1000), 33);
    return () => clearInterval(id);
  }, []);
  const at = Math.floor((t * 1000) / LINE_MS);
  const done = at >= LINES.length;
  useEffect(() => {
    if (done) void claimLiftPass();
  }, [done]);
  // The storm builds: the white haze thickens over the first two seconds.
  const haze = Math.min(0.55, t * 0.28);
  return (
    <View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, zIndex: 100 }}>
      <Svg width={width} height={height} style={{ position: "absolute" }}>
        <Rect x={0} y={0} width={width} height={height} fill="#1B2440" opacity={0.55} />
        <Rect x={0} y={0} width={width} height={height} fill="#E8F1F8" opacity={haze} />
        {flakes.map((f, i) => (
          <Circle key={i} cx={(f.x + t * 90 + Math.sin(t * 2 + f.d) * 18) % width} cy={(f.y + t * f.v) % height} r={f.r} fill="#FFFFFF" opacity={0.95} />
        ))}
      </Svg>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Skip" hitSlop={10} style={{ position: "absolute", top: 50, right: 18 }}>
        <Text className="font-body font-bold" style={{ color: "#fff", fontSize: 15 }}>Skip ✕</Text>
      </Pressable>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
        {!done ? (
          <Text
            key={at}
            className="text-center font-display font-bold"
            style={{ color: at === 2 ? "#1F4E8C" : INK, fontSize: at === 2 ? 40 : 30, lineHeight: at === 2 ? 46 : 36, backgroundColor: "rgba(255,255,255,0.88)", paddingHorizontal: 20, paddingVertical: 12, borderRadius: 22, overflow: "hidden" }}
          >
            {LINES[at]}
          </Text>
        ) : (
          <View style={{ width: "100%", maxWidth: 380, backgroundColor: "#FFFDF6", borderRadius: 24, borderWidth: 2, borderColor: INK, padding: 20, alignItems: "center", gap: 10 }}>
            <ArtSticker id={partyStickerId("lift-pass")} size={110} />
            <Text className="text-center font-body font-bold" style={{ color: "#B5443A", fontSize: 14, letterSpacing: 1 }}>
              SURPRISE!
            </Text>
            <Text className="text-center font-display font-bold" style={{ color: INK, fontSize: 26, lineHeight: 31 }}>
              Snow Day Slopes is open
            </Text>
            <Text className="text-center font-body" style={{ color: "#6B5B4E", fontSize: 16, lineHeight: 22 }}>
              Here's your Ski Lift Pass: free rides all day! It's in your sticker book. Pick a green, blue or black run and ski down without a crash. Finish a run for an après-ski beer sticker.
            </Text>
            <View style={{ alignSelf: "stretch", marginTop: 4 }}>
              <Btn label="Hit the slopes" color="#2F66B8" onPress={onGo} />
            </View>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
              <Text className="font-body font-bold" style={{ color: "#6B5B4E", fontSize: 15 }}>Maybe later</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}
