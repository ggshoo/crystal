import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { ArtSticker } from "@/components/ArtSticker";
import { Btn, Host, INK } from "@/components/party/ui";
import { claimLiftPass, partyStickerId } from "@/lib/party";

/**
 * Crystal — the snow day movie (2026-12-27, Gigi). The day Snow Day Slopes
 * opens, walking into the market starts a long snowstorm: the wind keeps
 * changing, blowing the snow one way, then the other, then swirling. Then
 * the storm clears, the sun comes out over fresh snow, and Mayor Vienka
 * gives the news, one line at a time: a snowstorm has arrived... that
 * means... a perfect SKI DAY! Let's hit the slopes! Then the surprise booth
 * is open, and she hands everyone a Ski Lift Pass: free rides all day (065).
 */
const STORM = 7; // seconds of snowstorm
const CLEAR = 3; // seconds for the sky to clear and the sun to come out
const LINES = ["A snowstorm has arrived…", "That means…", "A perfect SKI DAY!", "Let's hit the slopes!"];
const LINE_S = 2;
const N = 170;

/** The wind over time: it changes direction and strength through the storm. */
function windAt(t: number) {
  const gust = Math.sin(t * 0.8) * 220 + Math.sin(t * 2.1 + 1) * 90; // left and right gusts
  const lift = Math.sin(t * 1.3 + 2) * 50; // swirls up and down
  const calm = t < STORM ? 1 : Math.max(0, 1 - (t - STORM) / CLEAR);
  return { x: gust * calm, y: lift * calm };
}

export function SnowDayIntro({ onGo, onClose }: { onGo: () => void; onClose: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const [t, setT] = useState(0);
  const [line, setLine] = useState(0);
  const flakes = useRef(Array.from({ length: N }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1.4 + Math.random() * 3.6, fall: 60 + Math.random() * 120, d: Math.random() * 6 })));
  const last = useRef(Date.now());
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - last.current) / 1000);
      last.current = now;
      const e = (now - start) / 1000;
      const w = windAt(e);
      for (const f of flakes.current) {
        f.x += (w.x * (0.6 + f.r / 6) + Math.sin(e * 3 + f.d) * 20) * dt;
        f.y += (f.fall + w.y) * dt;
        if (f.x < -10) f.x += W + 20;
        if (f.x > W + 10) f.x -= W + 20;
        if (f.y > H + 10) f.y -= H + 20;
        if (f.y < -10) f.y += H + 20;
      }
      setT(e);
    }, 33);
    return () => clearInterval(id);
  }, [W, H]);

  const talking = t >= STORM + CLEAR;
  // Mayor Vienka says one line every 2 seconds; a tap moves her on.
  const auto = talking ? Math.floor((t - STORM - CLEAR) / LINE_S) : 0;
  const at = Math.max(line, auto);
  const done = talking && at >= LINES.length;
  useEffect(() => {
    if (done) void claimLiftPass();
  }, [done]);

  const storm = t < STORM ? Math.min(1, t / 1.5) : Math.max(0, 1 - (t - STORM) / CLEAR); // how stormy, 0 to 1
  const sun = t < STORM ? 0 : Math.min(1, (t - STORM) / CLEAR); // the sun comes out
  const shown = Math.round(N * (0.25 + 0.75 * storm) * (1 - sun * 0.85));
  const rays = useMemo(() => Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6), []);
  const sunX = W * 0.78;
  const sunY = H * 0.16 + (1 - sun) * 60;

  return (
    <View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, zIndex: 100 }}>
      <Svg width={W} height={H} style={{ position: "absolute" }}>
        <Defs>
          <LinearGradient id="snowsky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#8FC8EE" />
            <Stop offset="1" stopColor="#E9F5FB" />
          </LinearGradient>
        </Defs>
        {/* The storm sky, then a clear blue one. */}
        <Rect x={0} y={0} width={W} height={H} fill="#2B3554" opacity={0.75 * (1 - sun)} />
        <Rect x={0} y={0} width={W} height={H} fill="url(#snowsky)" opacity={sun} />
        <Rect x={0} y={0} width={W} height={H} fill="#E8F1F8" opacity={0.45 * storm} />
        {/* The sun, with slowly turning rays. */}
        {sun > 0 && (
          <G opacity={sun}>
            {rays.map((a, i) => {
              const r0 = 46, r1 = 70 + Math.sin(t * 2 + i) * 6, aa = a + t * 0.2;
              return <Line key={i} x1={sunX + Math.cos(aa) * r0} y1={sunY + Math.sin(aa) * r0} x2={sunX + Math.cos(aa) * r1} y2={sunY + Math.sin(aa) * r1} stroke="#F7C948" strokeWidth={5} strokeLinecap="round" />;
            })}
            <Circle cx={sunX} cy={sunY} r={38} fill="#FFD94A" stroke="#2A1E30" strokeWidth={2} />
            <Path d={`M${sunX - 12} ${sunY - 4} q4 -4 8 0 M${sunX + 4} ${sunY - 4} q4 -4 8 0 M${sunX - 10} ${sunY + 9} q10 8 20 0`} stroke="#2A1E30" strokeWidth={2.2} fill="none" strokeLinecap="round" />
          </G>
        )}
        {/* Fresh snow piles up along the bottom. */}
        <Path d={`M0 ${H} L0 ${H - 40 - sun * 30} Q${W * 0.25} ${H - 70 - sun * 30} ${W * 0.5} ${H - 45 - sun * 30} T${W} ${H - 55 - sun * 30} L${W} ${H} Z`} fill="#FFFFFF" opacity={0.35 + 0.6 * Math.max(sun, Math.min(1, t / STORM))} />
        {sun > 0.3 && <Ellipse cx={W * 0.2} cy={H - 62} rx={30} ry={5} fill="#DDEFF8" opacity={sun} />}
        {flakes.current.slice(0, shown).map((f, i) => (
          <Circle key={i} cx={f.x} cy={f.y} r={f.r} fill="#FFFFFF" opacity={0.95} />
        ))}
      </Svg>

      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Skip" hitSlop={10} style={{ position: "absolute", top: 50, right: 18 }}>
        <Text className="font-body font-bold" style={{ color: talking ? INK : "#fff", fontSize: 15 }}>Skip ✕</Text>
      </Pressable>

      {/* Mayor Vienka gives the news, then hands over the lift pass. */}
      {talking && (
        <Pressable
          onPress={() => !done && setLine(at + 1)}
          accessibilityRole="button"
          accessibilityHint="Next line"
          style={{ flex: 1, justifyContent: "flex-end", alignItems: "center", paddingBottom: 40, paddingHorizontal: 16 }}
        >
          {!done ? (
            <View style={{ width: "100%", maxWidth: 420, alignItems: "center" }}>
              <View style={{ backgroundColor: "#FFF9EE", borderRadius: 22, borderWidth: 2, borderColor: INK, paddingHorizontal: 18, paddingVertical: 14, alignSelf: "stretch" }}>
                <Text className="font-body font-bold" style={{ color: "#B5443A", fontSize: 12, letterSpacing: 0.6 }}>MAYOR VIENKA</Text>
                <Text key={at} className="font-display font-bold" style={{ color: at === 2 ? "#1F4E8C" : INK, fontSize: at === 2 ? 34 : 26, lineHeight: at === 2 ? 40 : 32, marginTop: 2 }}>
                  {LINES[at]}
                </Text>
                <Text style={{ position: "absolute", right: 12, bottom: 8, color: "#B5443A", fontSize: 14, fontWeight: "800" }}>▸</Text>
              </View>
              <View style={{ width: 18, height: 18, backgroundColor: "#FFF9EE", borderLeftWidth: 2, borderBottomWidth: 2, borderColor: INK, transform: [{ rotate: "-45deg" }], marginTop: -10 }} />
              <Host booth="mayor" size={Math.min(190, H * 0.28)} />
            </View>
          ) : (
            <View style={{ width: "100%", maxWidth: 400, alignItems: "center" }}>
              <View style={{ alignSelf: "stretch", backgroundColor: "#FFFDF6", borderRadius: 24, borderWidth: 2, borderColor: INK, padding: 18, alignItems: "center", gap: 8 }}>
                <Text className="text-center font-body font-bold" style={{ color: "#B5443A", fontSize: 14, letterSpacing: 1 }}>SURPRISE!</Text>
                <Text className="text-center font-display font-bold" style={{ color: INK, fontSize: 25, lineHeight: 30 }}>Snow Day Slopes is open</Text>
                <ArtSticker id={partyStickerId("lift-pass")} size={100} />
                <Text className="text-center font-body" style={{ color: "#6B5B4E", fontSize: 16, lineHeight: 22 }}>
                  "Here's your Ski Lift Pass: free rides all day! It's in your sticker book. Pick a green, blue or black run and ski down without a crash."
                </Text>
                <View style={{ alignSelf: "stretch", marginTop: 4 }}>
                  <Btn label="Hit the slopes" color="#2F66B8" onPress={onGo} />
                </View>
                <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
                  <Text className="font-body font-bold" style={{ color: "#6B5B4E", fontSize: 15 }}>Maybe later</Text>
                </Pressable>
              </View>
              <Host booth="mayor" size={Math.min(120, H * 0.16)} />
            </View>
          )}
        </Pressable>
      )}
    </View>
  );
}
