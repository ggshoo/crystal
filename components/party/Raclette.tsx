import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import { BoothShell, EarnedSticker, useEarn } from "@/components/party/BoothShell";
import { Leaderboard, ResultCard } from "@/components/party/Games";
import { Body, Btn, Card, INK, Kicker, RED, SUB } from "@/components/party/ui";
import { submitScore } from "@/lib/party";

/**
 * Crystal — Vermont Raclette (2026-12-17), in place of the cheese melt.
 * Fill as many orders as you can in one minute. Three dishes:
 *   Raclette on potatoes:  potatoes, then raclette
 *   Raclette on baguette:  baguette, then raclette
 *   Raclette flammkuchen:  flatbread, cured meat and apple jam (either order),
 *                          then raclette
 * The base goes first and the raclette goes last. The wheel melts under the
 * heater, and you can only scrape it once it has melted again.
 * Scores go to the server as the "cheese" game (5 points an order).
 */

type Part = "potatoes" | "baguette" | "flatbread" | "meat" | "jam" | "raclette";
type Dish = "potatoes" | "baguette" | "flamm";

const DISH: Record<Dish, { name: string; parts: Part[] }> = {
  potatoes: { name: "Raclette on potatoes", parts: ["potatoes", "raclette"] },
  baguette: { name: "Raclette on baguette", parts: ["baguette", "raclette"] },
  flamm: { name: "Raclette flammkuchen", parts: ["flatbread", "meat", "jam", "raclette"] },
};
const PART: Record<Part, { label: string; icon: string }> = {
  potatoes: { label: "Potatoes", icon: "🥔" },
  baguette: { label: "Baguette", icon: "🥖" },
  flatbread: { label: "Flatbread", icon: "🫓" },
  meat: { label: "Cured meat", icon: "🥓" },
  jam: { label: "Apple jam", icon: "🍎" },
  raclette: { label: "Raclette", icon: "🧀" },
};
const BASES: Part[] = ["potatoes", "baguette", "flatbread"];
const SECONDS = 60;
const MELT_MS = 1300;

const pick = (): Dish => {
  const r = Math.random();
  return r < 0.38 ? "potatoes" : r < 0.72 ? "baguette" : "flamm";
};

export function Raclette() {
  const { got, claim } = useEarn();
  const [playing, setPlaying] = useState(false);
  const [left, setLeft] = useState(SECONDS);
  const [served, setServed] = useState(0);
  const [orders, setOrders] = useState<Dish[]>([pick(), pick(), pick()]);
  const [plate, setPlate] = useState<Part[]>([]);
  const [note, setNote] = useState<{ text: string; good: boolean } | null>(null);
  const [over, setOver] = useState<{ n: number; pts: number | null } | null>(null);
  const [key, setKey] = useState(0);
  const [melted, setMelted] = useState(true);
  const melt = useRef(new Animated.Value(1)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const servedRef = useRef(0);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const order = orders[0];
  const recipe = DISH[order].parts;

  // The clock.
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [playing]);
  useEffect(() => {
    if (playing && left <= 0) void end();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, playing]);

  const say = (text: string, good: boolean) => {
    setNote({ text, good });
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(null), 1100);
  };

  const remelt = () => {
    setMelted(false);
    melt.setValue(0);
    Animated.timing(melt, { toValue: 1, duration: MELT_MS, easing: Easing.linear, useNativeDriver: false }).start(({ finished }) => finished && setMelted(true));
  };

  const start = () => {
    servedRef.current = 0;
    setServed(0);
    setOrders([pick(), pick(), pick()]);
    setPlate([]);
    setOver(null);
    setNote(null);
    setLeft(SECONDS);
    melt.setValue(1);
    setMelted(true);
    setPlaying(true);
  };

  const end = async () => {
    setPlaying(false);
    const n = servedRef.current;
    const r = await submitScore("cheese", "", n);
    setOver({ n, pts: r?.points_earned ?? null });
    if (n >= 1) await claim("cheese");
    setKey((k) => k + 1);
  };

  const serve = () => {
    servedRef.current += 1;
    setServed(servedRef.current);
    say(`Order up! ${DISH[order].name}`, true);
    pop.setValue(0);
    Animated.sequence([
      Animated.timing(pop, { toValue: 1, duration: 160, useNativeDriver: true }),
      Animated.timing(pop, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start();
    setTimeout(() => {
      setPlate([]);
      setOrders((o) => [...o.slice(1), pick()]);
    }, 280);
  };

  const add = (p: Part) => {
    if (!playing) return;
    if (plate.length === 0) {
      if (!BASES.includes(p)) return say("Start with the base", false);
      if (p !== recipe[0]) return say(`This order needs ${PART[recipe[0]].label.toLowerCase()}`, false);
      return setPlate([p]);
    }
    if (!recipe.includes(p) || plate.includes(p)) return say("That's not on this order", false);
    if (p === "raclette") {
      const missing = recipe.filter((x) => x !== "raclette" && !plate.includes(x));
      if (missing.length) return say(`Add the ${missing.map((m) => PART[m].label.toLowerCase()).join(" and ")} first`, false);
      if (!melted) return say("The cheese is still melting…", false);
      remelt();
      setPlate([...plate, p]);
      return serve();
    }
    setPlate([...plate, p]);
  };

  const mm = Math.floor(Math.max(0, left) / 60);
  const ss = String(Math.max(0, left) % 60).padStart(2, "0");

  return (
    <BoothShell booth="cheese" line="Welcome to Vermont Raclette! Fill as many orders as you can in one minute. Base first, raclette last. Wait for the wheel to melt before you scrape.">
      {got && <EarnedSticker slot="cheese" />}
      <Card>
        <View className="flex-row items-center justify-between">
          <Kicker color={RED}>{playing ? `Orders filled: ${served}` : "Vermont Raclette"}</Kicker>
          <Text className="font-body text-base font-extrabold" style={{ color: playing && left <= 10 ? RED : INK }}>
            ⏱ {mm}:{ss}
          </Text>
        </View>

        {/* The order ticket, with a check by each part done. */}
        <View style={{ marginTop: 10, borderRadius: 14, backgroundColor: "#FFFDF7", borderWidth: 1.5, borderColor: "#E2D7C4", padding: 12 }}>
          <Text className="font-body text-[11px] font-bold uppercase" style={{ color: SUB, letterSpacing: 1.4 }}>
            {playing ? "Now serving" : "First order"}
          </Text>
          <Text className="mt-1 font-display text-xl" style={{ color: INK }}>
            {DISH[order].name}
          </Text>
          <View className="mt-2 flex-row flex-wrap" style={{ gap: 6 }}>
            {recipe.map((p) => {
              const done = plate.includes(p);
              return (
                <View key={p} className="flex-row items-center rounded-full px-2.5 py-1" style={{ backgroundColor: done ? "#DCEBD8" : "#F2EADB", gap: 4 }}>
                  <Text style={{ fontSize: 14 }}>{done ? "✓" : PART[p].icon}</Text>
                  <Text className="font-body text-xs font-bold" style={{ color: done ? "#3F6B4C" : INK }}>
                    {PART[p].label}
                  </Text>
                </View>
              );
            })}
          </View>
          <Text className="mt-2 font-body text-xs" style={{ color: SUB }}>
            Next: {orders.slice(1).map((o) => DISH[o].name.replace("Raclette ", "")).join(", ")}
          </Text>
        </View>

        {/* The plate and the wheel. */}
        <View className="mt-3 flex-row items-end justify-between">
          <Animated.View style={{ transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }}>
            <Plate parts={plate} />
          </Animated.View>
          <Wheel melt={melt} melted={melted} />
        </View>
        <Text className="mt-1 min-h-[20px] text-center font-body text-sm font-extrabold" style={{ color: note ? (note.good ? "#3F6B4C" : RED) : SUB }}>
          {note?.text ?? (playing ? (melted ? "The wheel is melted. Ready to scrape." : "Melting…") : "Base first, raclette last.")}
        </Text>

        {/* The ingredients. */}
        <View className="mt-2 flex-row flex-wrap justify-between" style={{ gap: 8 }}>
          {(["potatoes", "baguette", "flatbread", "meat", "jam", "raclette"] as Part[]).map((p) => (
            <Pressable
              key={p}
              onPress={() => add(p)}
              disabled={!playing}
              accessibilityRole="button"
              accessibilityLabel={p === "raclette" ? "Scrape the raclette" : `Add ${PART[p].label}`}
              className="items-center rounded-2xl py-2 active:opacity-70"
              style={{
                width: "31%",
                backgroundColor: p === "raclette" ? (melted ? "#FFD86B" : "#F2E6C4") : "#fff",
                borderWidth: 1.5,
                borderColor: p === "raclette" ? "#E0A82E" : "#E2D7C4",
                opacity: playing ? 1 : 0.55,
              }}
            >
              <Text style={{ fontSize: 26 }}>{PART[p].icon}</Text>
              <Text className="font-body text-[11px] font-bold" style={{ color: INK }}>
                {p === "raclette" ? "Scrape cheese" : PART[p].label}
              </Text>
            </Pressable>
          ))}
        </View>

        {!playing && (
          <View style={{ marginTop: 14 }}>
            <Btn label={over ? "Play again" : "Open the stall (1 minute)"} onPress={start} />
          </View>
        )}
      </Card>

      {!playing && !over && (
        <Card>
          <Kicker color={RED}>The menu</Kicker>
          {(Object.keys(DISH) as Dish[]).map((d) => (
            <Body key={d} style={{ marginTop: 8 }}>
              <Text style={{ fontWeight: "800" }}>{DISH[d].name}</Text>: {DISH[d].parts.map((p) => PART[p].label.toLowerCase()).join(", ")}
            </Body>
          ))}
          <Body style={{ marginTop: 8, color: SUB }}>For the flammkuchen, the meat and jam can go on in either order.</Body>
        </Card>
      )}

      {over && <ResultCard title={over.n ? `${over.n} order${over.n === 1 ? "" : "s"} filled!` : "No orders this time"} sub={over.n ? "Every order counts on the leaderboard." : "Base first, then raclette when the wheel is melted."} pointsEarned={over.pts} onAgain={start} />}
      <Leaderboard game="cheese" unit={(n) => `${n} order${n === 1 ? "" : "s"}`} refreshKey={key} />
    </BoothShell>
  );
}

/** The plate, drawn layer by layer as parts go on. */
function Plate({ parts }: { parts: Part[] }) {
  const has = (p: Part) => parts.includes(p);
  return (
    <Svg width={170} height={96} viewBox="0 0 170 96">
      <G stroke={INK} strokeWidth={2} strokeLinejoin="round">
        <Ellipse cx={85} cy={66} rx={80} ry={24} fill="#FFFFFF" />
        <Ellipse cx={85} cy={64} rx={62} ry={16} fill="#F7F3EA" strokeWidth={1} />
        {has("potatoes") && (
          <>
            <Ellipse cx={62} cy={58} rx={17} ry={12} fill="#D9A15E" />
            <Ellipse cx={88} cy={54} rx={17} ry={12} fill="#E0AE6A" />
            <Ellipse cx={112} cy={60} rx={15} ry={11} fill="#D9A15E" />
          </>
        )}
        {has("baguette") && (
          <>
            {[52, 84, 116].map((x) => (
              <G key={x}>
                <Ellipse cx={x} cy={58} rx={15} ry={10} fill="#C98B47" />
                <Ellipse cx={x} cy={56} rx={11} ry={6.5} fill="#FFF3DD" strokeWidth={1.4} />
              </G>
            ))}
          </>
        )}
        {has("flatbread") && <Rect x={34} y={44} width={102} height={26} rx={13} fill="#E8C68E" />}
        {has("meat") && (
          <>
            {[50, 78, 106].map((x) => (
              <Path key={x} d={`M${x} 52 q8 -6 16 0 q-6 6 -16 0 z`} fill="#D8707A" strokeWidth={1.4} />
            ))}
          </>
        )}
        {has("jam") && (
          <>
            {[[60, 62], [90, 60], [118, 62], [74, 50], [104, 50]].map(([x, y]) => (
              <Circle key={`${x}-${y}`} cx={x} cy={y} r={4} fill="#B5443A" strokeWidth={1} />
            ))}
          </>
        )}
        {has("raclette") && <Path d="M38 50 q10 -10 24 -4 q12 -10 26 -4 q14 -8 26 -2 q12 -2 18 8 v4 q-4 10 -9 2 q-5 10 -10 1 q-6 12 -12 1 q-6 10 -12 0 q-5 9 -11 0 q-5 9 -10 0 q-5 8 -10 -2 z" fill="#FFC23D" />}
      </G>
      {has("raclette") && <Path d="M64 34 q-4 -6 0 -12 M86 30 q-4 -6 0 -12 M108 34 q-4 -6 0 -12" fill="none" stroke="#B8B0C4" strokeWidth={2} strokeLinecap="round" />}
    </Svg>
  );
}

/** The half wheel under the heater, with a melt meter. */
function Wheel({ melt, melted }: { melt: Animated.Value; melted: boolean }) {
  return (
    <View style={{ width: 96, alignItems: "center" }}>
      <Svg width={96} height={70} viewBox="0 0 96 70">
        <G stroke={INK} strokeWidth={2} strokeLinejoin="round">
          <Rect x={8} y={4} width={80} height={12} rx={3} fill="#C8352E" />
          <Path d="M12 17 h72" stroke="#FFB547" strokeWidth={2.5} />
          <Path d="M14 24 h60 v30 h-60 z" fill="#FFD86B" />
          <Path d="M14 24 h60" stroke="#E0A82E" strokeWidth={4} />
          <Path d="M14 54 h60" stroke="#E0A82E" strokeWidth={4} />
          {melted && <Path d="M16 26 h56 v5 q-4 9 -8 2 q-4 10 -9 1 q-5 8 -9 0 q-4 7 -10 0 q-4 6 -8 0 q-4 6 -8 -1 z" fill="#FFC23D" strokeWidth={1.6} />}
          <Path d="M74 20 h10 v40" fill="none" strokeWidth={2.4} />
        </G>
      </Svg>
      <View style={{ width: 80, height: 8, borderRadius: 4, backgroundColor: "#EFE6D6", overflow: "hidden", borderWidth: 1, borderColor: "#D8CBB9" }}>
        <Animated.View style={{ height: "100%", width: melt.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }), backgroundColor: melted ? "#4E7E5C" : "#E8A33A" }} />
      </View>
    </View>
  );
}
