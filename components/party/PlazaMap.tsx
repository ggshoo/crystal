import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, Text, useWindowDimensions, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { CREAM, INK } from "@/components/party/ui";
import { BOOTH_NAME, type Booth, boothDay, boothOpen, type PartyState, PLAZAS } from "@/lib/party";
import { PARTY_ICON, PARTY_ICON_GREY } from "@/lib/partyArt";

export const dayName = (n: number) => (n === 2 ? "Sunday" : n === 3 ? "Monday" : `day ${n}`);

/** The two round plazas. Booths sit on a ring around the center. */
export function PlazaMap({ plaza, party, onBooth, still }: { plaza: number; party?: PartyState | null; onBooth?: (b: Booth) => void; still?: boolean }) {
  const { width } = useWindowDimensions();
  const W = Math.min(width - 36, 524) * (still ? 0.86 : 1);
  const P = PLAZAS[plaza];
  const n = P.ring.length + 1; // every booth sits along one winding lane
  const H = W * (0.42 + n * 0.2);
  const cx = W / 2;
  const icon = W * 0.27;
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.timing(bob, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(bob, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true })]));
    a.start();
    return () => a.stop();
  }, [bob]);
  const ty = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });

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
      {spots.map(({ b, x, y, size }) => {
        const open = party ? boothOpen(party.party, b, party.day) : true;
        return (
          <Pressable
            key={b}
            onPress={() => onBooth?.(b)}
            disabled={still}
            accessibilityRole="button"
            accessibilityLabel={open || !party ? BOOTH_NAME[b] : `A surprise booth. Opens ${dayName(boothDay(party.party, b))}.`}
            style={{ position: "absolute", left: x - size / 2, top: y - size * 0.62, width: size, alignItems: "center" }}
          >
            <Animated.View style={{ transform: [{ translateY: open ? ty : 0 }] }}>
              <SvgXml xml={(open ? PARTY_ICON : PARTY_ICON_GREY)[b]} width={size} height={size * (150 / 180)} />
            </Animated.View>
            <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: open ? CREAM : "#D9D3E4", marginTop: -6, maxWidth: size * 1.4 }}>
              <Text className="text-center font-body text-[11px] font-extrabold" style={{ color: open ? INK : "#6B6478" }} numberOfLines={2}>
                {open || !party ? BOOTH_NAME[b] : `🔒 Opens ${dayName(boothDay(party.party, b))}`}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

