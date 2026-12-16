import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, Text, useWindowDimensions, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { CREAM, INK } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";
import { BOOTH_NAME, type Booth, boothDay, boothOpen, type PartyState, PLAZAS } from "@/lib/party";
import { PARTY_ICON, PARTY_ICON_GREY } from "@/lib/partyArt";

export const dayName = (n: number) => (n === 2 ? "Sunday" : n === 3 ? "Monday" : `day ${n}`);

/** The two round plazas. Booths sit on a ring around the center. */
export function PlazaMap({ plaza, party, onBooth, still, reveal }: { plaza: number; party?: PartyState | null; onBooth?: (b: Booth) => void; still?: boolean; reveal?: boolean }) {
  // Opening scene: booths pop in one by one, from the middle of the lane outward.
  const pops = useRef(Array.from({ length: 8 }, () => new Animated.Value(reveal ? 0 : 1))).current;
  const { width } = useWindowDimensions();
  const W = Math.min(width - 36, 524) * (still ? 0.86 : 1);
  const P = PLAZAS[plaza];
  const n = P.ring.length + 1; // every booth sits along one winding lane
  const H = W * (0.42 + n * 0.2);
  const cx = W / 2;
  const icon = W * 0.27;

  // The lane: an S-curve that winds down the plaza.
  const top = H * 0.05;
  const bot = H * 0.97;
  const amp = W * 0.22;
  // One bend per booth, so each booth sits at the outside of a bend, left then right.
  const lane = (t: number) => ({ x: cx + Math.sin(t * Math.PI * n + (plaza ? Math.PI : 0)) * amp, y: top + t * (bot - top) });
  const pts = Array.from({ length: 80 }, (_, i) => lane(i / 79));
  const path = pts.map((q, i) => `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(" ");
  const lights = Array.from({ length: 34 }, (_, i) => {
    const q = lane((i + 0.5) / 34);
    const side = i % 2 ? 1 : -1;
    return `<circle cx="${(q.x + side * W * 0.07).toFixed(1)}" cy="${q.y.toFixed(1)}" r="3" fill="${["#FFD86B", "#F28FA6", "#8FC1E3", "#A8CC8C"][i % 4]}"/>`;
  }).join("");
  const tree = (x: number, y: number, s: number) =>
    `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s})"><path d="M0 -26 L14 -4 L8 -4 L18 12 L-18 12 L-8 -4 L-14 -4 Z" fill="#4E7E5C" stroke="#2A1E30" stroke-width="2" stroke-linejoin="round"/><rect x="-3" y="12" width="6" height="6" fill="#8A6446"/><path d="M-8 -6 h16 M-12 6 h24" stroke="#fff" stroke-width="2.5" opacity=".75"/></g>`;
  const lamp = (x: number, y: number) =>
    `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle cy="-22" r="12" fill="#FFD86B" opacity=".25"/><path d="M0 0 V-20" stroke="#2A1E30" stroke-width="2.5"/><circle cy="-22" r="4.5" fill="#FFD86B" stroke="#2A1E30" stroke-width="1.5"/></g>`;
  // Booths alternate sides of the lane; trees and lamps fill the other side.
  const spots: { b: Booth; x: number; y: number; size: number }[] = [];
  const decor: string[] = [];
  const order: Booth[] = [...P.ring.slice(0, Math.ceil(P.ring.length / 2)), P.center, ...P.ring.slice(Math.ceil(P.ring.length / 2))];
  order.forEach((b, i) => {
    const q = lane((i + 0.5) / n);
    const big = b === P.center;
    spots.push({ b, x: q.x, y: q.y, size: big ? icon * 1.25 : icon });
    const side = q.x >= cx ? 1 : -1;
    const ox = cx - side * W * 0.27;
    decor.push(i % 2 ? lamp(ox, q.y + 12) : tree(ox, q.y + 4, 0.9));
  });
  useEffect(() => {
    if (!reveal) return;
    const mid = (spots.length - 1) / 2;
    const order = spots.map((_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
    Animated.stagger(
      170,
      order.map((i) => Animated.spring(pops[i], { toValue: 1, friction: 5, tension: 70, delay: 900, useNativeDriver: true }))
    ).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal, plaza]);
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">
<rect x="0" y="0" width="${W}" height="${H}" rx="${W * 0.08}" fill="${plaza === 0 ? "#3E3A72" : "#36406E"}"/>
<path d="${path}" fill="none" stroke="#2A2858" stroke-width="${W * 0.14}" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>
<path d="${path}" fill="none" stroke="#EDE4D3" stroke-width="${W * 0.11}" stroke-linecap="round" stroke-linejoin="round"/>
<path d="${path}" fill="none" stroke="#D9CDB8" stroke-width="2" stroke-dasharray="5 10"/>
${lights}
${decor.join("")}
${tree(W * 0.08, H * 0.03 + 24, 0.8)}${tree(W * 0.93, H * 0.98 - 14, 0.8)}
</svg>`;

  return (
    <View style={{ width: W, height: H, alignSelf: "center", marginTop: 8 }} pointerEvents={still ? "none" : "auto"}>
      <SvgXml xml={bg} width={W} height={H} style={{ position: "absolute" }} />
      <Walkers lane={lane} W={W} />
      {spots.map(({ b, x, y, size }, i) => {
        const open = party ? boothOpen(party.party, b, party.day) : true;
        const pop = pops[i] ?? pops[0];
        return (
          <Pressable
            key={b}
            onPress={() => onBooth?.(b)}
            disabled={still}
            accessibilityRole="button"
            accessibilityLabel={open || !party ? BOOTH_NAME[b] : `A surprise booth. Opens ${dayName(boothDay(party.party, b))}.`}
            style={{ position: "absolute", left: x - size / 2, top: y - size * 0.62, width: size, alignItems: "center" }}
          >
            <Animated.View style={{ opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] }}>
              {open ? (
                <BoothLife booth={b} size={size}>
                  <SvgXml xml={PARTY_ICON[b]} width={size} height={size * (150 / 180)} />
                </BoothLife>
              ) : (
                <SvgXml xml={PARTY_ICON_GREY[b]} width={size} height={size * (150 / 180)} />
              )}
            </Animated.View>
            <Animated.View style={{ opacity: pop, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: open ? CREAM : "#D9D3E4", marginTop: -6, maxWidth: size * 1.4 }}>
              <Text className="text-center font-body text-[11px] font-extrabold" style={{ color: open ? INK : "#6B6478" }} numberOfLines={2}>
                {open || !party ? BOOTH_NAME[b] : `🔒 Opens ${dayName(boothDay(party.party, b))}`}
              </Text>
            </Animated.View>
          </Pressable>
        );
      })}
      <Sky W={W} H={H} />
    </View>
  );
}


// ─── Each booth's own little animation (from the prototype) ─────────────────
type Fx = "sway" | "steam" | "smoke" | "glide" | "flash" | "glow" | "hop" | "twinkle" | "bubble" | "wave";
const FX: Record<Booth, Fx[]> = {
  gifts: ["twinkle", "sway"],
  santa: ["hop"],
  soup: ["steam"],
  gluhwein: ["steam"],
  fondue: ["bubble"],
  cheese: ["steam"],
  cabin: ["smoke", "glow"],
  match: ["hop"],
  wish: ["glow"],
  center: ["wave"],
  booth: ["flash"],
  trivia: ["wave"],
  rink: ["glide"],
};

function useLoop(ms: number, delay = 0) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true })]));
    l.start();
    return () => l.stop();
  }, [v, ms, delay]);
  return v;
}

function Puff({ size, x, color, delay, rise = 0.32 }: { size: number; x: number; color: string; delay: number; rise?: number }) {
  const v = useLoop(2000, delay);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: x,
        top: size * 0.12,
        width: size * 0.09,
        height: size * 0.09,
        borderRadius: size,
        backgroundColor: color,
        opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.85, 0] }),
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -size * rise] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.6] }) }],
      }}
    />
  );
}

export function BoothLife({ booth, size, children }: { booth: Booth; size: number; children: React.ReactNode }) {
  const fx = FX[booth] ?? [];
  const swing = useLoop(2600);
  const fast = useLoop(1300);
  const slow = useLoop(3200);
  const has = (f: Fx) => fx.includes(f);
  const transforms: object[] = [];
  if (has("sway") || has("wave")) transforms.push({ rotate: swing.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["-2.5deg", "2.5deg", "-2.5deg"] }) });
  if (has("hop")) transforms.push({ translateY: fast.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -5, 0] }) });
  if (has("glide")) transforms.push({ translateX: slow.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-6, 6, -6] }) });
  if (!transforms.length) transforms.push({ translateY: slow.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -3, 0] }) });
  return (
    <View style={{ width: size, height: size * (150 / 180) }}>
      {has("glow") && (
        <Animated.View
          pointerEvents="none"
          style={{ position: "absolute", left: size * 0.15, top: size * 0.05, width: size * 0.7, height: size * 0.7, borderRadius: size, backgroundColor: "#FFD86B", opacity: fast.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.08, 0.32, 0.08] }) }}
        />
      )}
      <Animated.View style={{ transform: transforms as never }}>{children}</Animated.View>
      {has("steam") && [0, 1, 2].map((i) => <Puff key={i} size={size} x={size * (0.42 + i * 0.07)} color="#FFFFFF" delay={i * 600} />)}
      {has("smoke") && [0, 1].map((i) => <Puff key={i} size={size} x={size * 0.62} color="#E8E2F2" delay={i * 1000} rise={0.4} />)}
      {has("bubble") && [0, 1, 2].map((i) => <Puff key={i} size={size} x={size * (0.38 + i * 0.1)} color="#8A5A3A" delay={i * 500} rise={0.18} />)}
      {has("twinkle") &&
        [0, 1, 2, 3].map((i) => (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: "absolute",
              left: size * [0.38, 0.58, 0.45, 0.62][i],
              top: size * [0.22, 0.32, 0.45, 0.52][i],
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: ["#FFD86B", "#F28FA6", "#8FC1E3", "#fff"][i],
              opacity: (i % 2 ? fast : slow).interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.2, 1, 0.2] }),
            }}
          />
        ))}
      {has("flash") && (
        <Animated.View
          pointerEvents="none"
          style={{ position: "absolute", left: size * 0.3, top: size * 0.1, width: size * 0.4, height: size * 0.4, borderRadius: size, backgroundColor: "#fff", opacity: slow.interpolate({ inputRange: [0, 0.82, 0.86, 0.92, 1], outputRange: [0, 0, 0.95, 0, 0] }) }}
        />
      )}
    </View>
  );
}

// ─── Things passing by on the map ───────────────────────────────────────────

/** Little grapes strolling down the lane, in different colors. */
function Walkers({ lane, W }: { lane: (t: number) => { x: number; y: number }; W: number }) {
  const walkers = [
    { color: "#F2A7BD", dur: 26000, delay: 0, sticker: "party:christmas-2026:gingerbread" },
    { color: "#B5D68E", dur: 31000, delay: 9000, sticker: null },
    { color: "#A9CFEA", dur: 28000, delay: 17000, sticker: "party:christmas-2026:candle" },
  ];
  return (
    <>
      {walkers.map((w, i) => (
        <Walker key={i} lane={lane} size={W * 0.075} {...w} reverse={i === 1} />
      ))}
    </>
  );
}

function Walker({ lane, size, color, dur, delay, sticker, reverse }: { lane: (t: number) => { x: number; y: number }; size: number; color: string; dur: number; delay: number; sticker: string | null; reverse?: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  const step = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(t, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true }), Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: true })]));
    const b = Animated.loop(Animated.sequence([Animated.timing(step, { toValue: 1, duration: 260, useNativeDriver: true }), Animated.timing(step, { toValue: 0, duration: 260, useNativeDriver: true })]));
    a.start();
    b.start();
    return () => {
      a.stop();
      b.stop();
    };
  }, [t, step, dur, delay]);
  const N = 24;
  const ins = Array.from({ length: N + 1 }, (_, i) => i / N);
  const pts = ins.map((u) => lane(reverse ? 1 - u : u));
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: -size / 2,
        top: -size * 1.3,
        opacity: t.interpolate({ inputRange: [0, 0.03, 0.97, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateX: t.interpolate({ inputRange: ins, outputRange: pts.map((p) => p.x) }) },
          { translateY: t.interpolate({ inputRange: ins, outputRange: pts.map((p) => p.y) }) },
          { translateY: step.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) },
          { rotate: step.interpolate({ inputRange: [0, 1], outputRange: ["-4deg", "4deg"] }) },
        ],
      }}
    >
      <WearingGrape color={color} sticker={sticker} size={size} />
    </Animated.View>
  );
}

/** A sleigh flying over now and then, and snow drifting down. */
function Sky({ W, H }: { W: number; H: number }) {
  const sleigh = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.delay(3500), Animated.timing(sleigh, { toValue: 1, duration: 7000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }), Animated.timing(sleigh, { toValue: 0, duration: 0, useNativeDriver: true }), Animated.delay(9000)]));
    a.start();
    return () => a.stop();
  }, [sleigh]);
  const flakes = Array.from({ length: 10 }, (_, i) => i);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: W, height: H, overflow: "hidden", borderRadius: W * 0.08 }}>
      {flakes.map((i) => (
        <Flake key={i} x={((i * 41) % 100) / 100 * W} H={H} delay={i * 900} dur={9000 + (i % 3) * 2500} />
      ))}
      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          top: H * 0.02,
          transform: [
            { translateX: sleigh.interpolate({ inputRange: [0, 1], outputRange: [-W * 0.4, W * 1.1] }) },
            { translateY: sleigh.interpolate({ inputRange: [0, 0.5, 1], outputRange: [H * 0.1, 0, H * 0.06] }) },
            { rotate: "-8deg" },
          ],
        }}
      >
        {PARTY_ICON.santa ? <SvgXml xml={PARTY_ICON.santa} width={W * 0.3} height={W * 0.25} /> : null}
      </Animated.View>
    </View>
  );
}

function Flake({ x, H, delay, dur }: { x: number; H: number; delay: number; dur: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true })]));
    a.start();
    return () => a.stop();
  }, [v, delay, dur]);
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: x,
        top: -8,
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: "#fff",
        opacity: 0.8,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, H + 16] }) }, { translateX: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 10, 0] }) }],
      }}
    />
  );
}
