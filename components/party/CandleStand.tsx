import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { GOLD, INK } from "@/components/party/ui";

/**
 * Crystal — the votive candle stand in the Christmas Wish Cathedral
 * (2026-12-16). Like the stands in a Catholic church: a black iron rack with
 * three stepped shelves of red glass cups, 10 to a shelf, 30 to a stand.
 * When a stand is full, the next one opens.
 *
 * `spots` maps a spot number (0, 1, 2, ... across all stands) to a candle id.
 * With `placing` on, empty cups glow and tapping one calls onPlace(spot).
 * Tapping a lit candle calls onRead(id).
 */
export const PER_ROW = 10;
export const ROWS = 3;
export const PER_STAND = PER_ROW * ROWS;

export function CandleStand({
  spots,
  placing,
  fresh,
  stand,
  onPlace,
  onRead,
  selected,
}: {
  spots: Map<number, string>;
  placing: boolean;
  fresh: number | null;
  stand: number;
  onPlace: (spot: number) => void;
  onRead: (id: string) => void;
  selected: string | null;
}) {
  const [W, setW] = useState(300);
  const H = W * 0.82;
  // Front row at the bottom, the back row stepped up and a little smaller.
  const rows = [
    { y: H * 0.2, s: 0.86 },
    { y: H * 0.42, s: 0.93 },
    { y: H * 0.64, s: 1 },
  ];
  const inset = W * 0.07;
  const span = W - inset * 2;

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ width: "100%", height: H, marginTop: 12, backgroundColor: "#221C2B", borderRadius: 16, overflow: "hidden" }}>
      <Svg width={W} height={H} style={{ position: "absolute" }}>
        <Defs>
          <LinearGradient id="iron" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#3A3340" />
            <Stop offset="1" stopColor="#1F1A24" />
          </LinearGradient>
          <LinearGradient id="brass" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#B8893A" />
            <Stop offset="0.5" stopColor="#F2D27A" />
            <Stop offset="1" stopColor="#B8893A" />
          </LinearGradient>
        </Defs>
        {/* Back panel with a little cross on top. */}
        <Path d={`M${inset * 0.6} ${H * 0.12} H${W - inset * 0.6} V${H * 0.84} H${inset * 0.6} Z`} fill="#2A2230" opacity={0.55} />
        <Rect x={W / 2 - 3} y={H * 0.0} width={6} height={H * 0.11} fill="url(#brass)" />
        <Rect x={W / 2 - 11} y={H * 0.03} width={22} height={5} fill="url(#brass)" />
        {/* Three stepped shelves. */}
        {rows.map((r, i) => {
          const w = span * (0.9 + 0.05 * i);
          const x = (W - w) / 2 - 6;
          return (
            <Path key={i} d={`M${x} ${r.y + 16} H${x + w + 12} L${x + w + 4} ${r.y + 26} H${x + 8} Z`} fill="url(#iron)" stroke="#120E16" strokeWidth={1.5} />
          );
        })}
        {rows.map((r, i) => {
          const w = span * (0.9 + 0.05 * i);
          const x = (W - w) / 2 - 6;
          return <Rect key={`b${i}`} x={x} y={r.y + 14} width={w + 12} height={3} fill="url(#brass)" />;
        })}
        {/* Legs and a base rail. */}
        <Rect x={inset * 0.8} y={H * 0.2} width={5} height={H * 0.72} fill="url(#iron)" />
        <Rect x={W - inset * 0.8 - 5} y={H * 0.2} width={5} height={H * 0.72} fill="url(#iron)" />
        <Rect x={inset * 0.5} y={H * 0.9} width={W - inset} height={7} rx={3} fill="url(#iron)" />
        <Rect x={inset * 0.5} y={H * 0.9} width={W - inset} height={2} fill="url(#brass)" />
        {/* The offering box in the middle of the base. */}
        <Rect x={W / 2 - 22} y={H * 0.82} width={44} height={H * 0.08} rx={3} fill="#3A2A24" stroke="#120E16" strokeWidth={1.5} />
        <Rect x={W / 2 - 10} y={H * 0.835} width={20} height={3} rx={1.5} fill="#120E16" />
      </Svg>

      {rows.map((r, ri) =>
        Array.from({ length: PER_ROW }, (_, ci) => {
          const spot = stand * PER_STAND + ri * PER_ROW + ci;
          const id = spots.get(spot);
          const w = span * (0.9 + 0.05 * ri);
          const x0 = (W - w) / 2;
          const cx = x0 + (w / PER_ROW) * (ci + 0.5);
          const size = (w / PER_ROW) * 0.78;
          return (
            <Votive
              key={spot}
              x={cx}
              y={r.y}
              size={size}
              lit={!!id}
              fresh={fresh === spot}
              open={placing && !id}
              picked={!!id && id === selected}
              onPress={() => (id ? onRead(id) : placing ? onPlace(spot) : undefined)}
              label={id ? "A lit candle. Tap to read its wish." : placing ? "An empty spot. Tap to place your candle here." : "An empty spot"}
            />
          );
        })
      )}
    </View>
  );
}

function Votive({ x, y, size, lit, fresh, open, picked, onPress, label }: { x: number; y: number; size: number; lit: boolean; fresh: boolean; open: boolean; picked: boolean; onPress: () => void; label: string }) {
  const flick = useRef(new Animated.Value(0)).current;
  const grow = useRef(new Animated.Value(lit && !fresh ? 1 : 0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!lit) return;
    if (fresh) {
      grow.setValue(0);
      Animated.sequence([Animated.delay(250), Animated.timing(grow, { toValue: 1, duration: 900, easing: Easing.out(Easing.back(2)), useNativeDriver: true })]).start();
    } else grow.setValue(1);
    const d = 380 + Math.random() * 260;
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(flick, { toValue: 1, duration: d, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(flick, { toValue: 0, duration: d * 1.2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    a.start();
    return () => a.stop();
  }, [lit, fresh, flick, grow]);

  useEffect(() => {
    if (!open) return;
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 700, useNativeDriver: true }),
      ])
    );
    a.start();
    return () => a.stop();
  }, [open, pulse]);

  const cupH = size * 1.05;
  return (
    <Pressable
      onPress={onPress}
      disabled={!lit && !open}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={{ position: "absolute", left: x - size / 2, top: y + 15 - cupH - size * 0.9, width: size, height: cupH + size * 0.9 }}
    >
      {lit && (
        <>
          {/* Warm glow behind the flame. */}
          <Animated.View
            style={{
              position: "absolute",
              left: -size * 0.35,
              top: size * 0.05,
              width: size * 1.7,
              height: size * 1.7,
              borderRadius: size,
              backgroundColor: GOLD,
              opacity: Animated.multiply(grow, flick.interpolate({ inputRange: [0, 1], outputRange: [0.16, 0.28] })),
            }}
          />
          {/* The flame. */}
          <Animated.View
            style={{
              position: "absolute",
              left: size * 0.5 - size * 0.14,
              top: size * 0.3,
              width: size * 0.28,
              height: size * 0.6,
              borderTopLeftRadius: size * 0.14,
              borderTopRightRadius: size * 0.14,
              borderBottomLeftRadius: size * 0.14,
              borderBottomRightRadius: size * 0.14,
              backgroundColor: "#FFB547",
              transform: [
                { translateY: size * 0.3 },
                { scaleY: Animated.multiply(grow, flick.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.12] })) },
                { scaleX: grow },
                { translateY: -size * 0.3 },
                { rotate: flick.interpolate({ inputRange: [0, 1], outputRange: ["-4deg", "4deg"] }) },
              ],
            }}
          >
            <View style={{ position: "absolute", left: size * 0.07, bottom: size * 0.04, width: size * 0.14, height: size * 0.3, borderRadius: size * 0.07, backgroundColor: "#FFF3C4" }} />
          </Animated.View>
        </>
      )}
      {open && (
        <Animated.View
          style={{
            position: "absolute",
            left: -2,
            top: size * 0.9 - 2,
            width: size + 4,
            height: cupH + 4,
            borderRadius: 6,
            borderWidth: 2,
            borderColor: GOLD,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
          }}
        />
      )}
      <Svg width={size} height={cupH} style={{ position: "absolute", left: 0, top: size * 0.9 }}>
        <Defs>
          <LinearGradient id="glass" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={lit ? "#8E1B1B" : "#5A1616"} />
            <Stop offset="0.45" stopColor={lit ? "#E0453A" : "#7A2626"} />
            <Stop offset="1" stopColor={lit ? "#8E1B1B" : "#4A1212"} />
          </LinearGradient>
        </Defs>
        <Path d={`M${size * 0.08} ${cupH * 0.08} H${size * 0.92} L${size * 0.84} ${cupH * 0.96} H${size * 0.16} Z`} fill="url(#glass)" stroke={picked ? GOLD : "#2A0E0E"} strokeWidth={picked ? 2 : 1} />
        <Ellipse cx={size / 2} cy={cupH * 0.08} rx={size * 0.42} ry={cupH * 0.06} fill={lit ? "#FFE2A8" : "#3A1010"} opacity={lit ? 0.9 : 1} />
        {!lit && <Path d={`M${size / 2} ${cupH * 0.08} v${-cupH * 0.12}`} stroke={INK} strokeWidth={1.4} />}
        <Rect x={size * 0.2} y={cupH * 0.2} width={size * 0.08} height={cupH * 0.6} rx={size * 0.04} fill="#fff" opacity={0.25} />
      </Svg>
    </Pressable>
  );
}

/** Stand number for a spot, and a small pager label. */
export const standOf = (spot: number) => Math.floor(spot / PER_STAND);

export function StandPager({ stand, count, setStand }: { stand: number; count: number; setStand: (n: number) => void }) {
  if (count <= 1) return null;
  return (
    <View className="mt-2 flex-row items-center justify-center" style={{ gap: 14 }}>
      <Pressable onPress={() => setStand(Math.max(0, stand - 1))} disabled={stand === 0} accessibilityLabel="Previous candle stand" hitSlop={8}>
        <Text style={{ color: stand === 0 ? "#B8B0C4" : INK, fontSize: 18, fontWeight: "800" }}>←</Text>
      </Pressable>
      <Text className="font-body text-[17px] font-bold" style={{ color: INK }}>
        Stand {stand + 1} of {count}
      </Text>
      <Pressable onPress={() => setStand(Math.min(count - 1, stand + 1))} disabled={stand >= count - 1} accessibilityLabel="Next candle stand" hitSlop={8}>
        <Text style={{ color: stand >= count - 1 ? "#B8B0C4" : INK, fontSize: 18, fontWeight: "800" }}>→</Text>
      </Pressable>
    </View>
  );
}
