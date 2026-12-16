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
  const H = W * 1.12;
  const P = PLAZAS[plaza];
  const cx = W / 2;
  const cy = H * 0.5;
  const rx = W * 0.36;
  const ry = H * 0.36;
  const icon = W * 0.27;
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.timing(bob, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(bob, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true })]));
    a.start();
    return () => a.stop();
  }, [bob]);
  const ty = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });

  const bg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">
<ellipse cx="${cx}" cy="${cy}" rx="${W * 0.49}" ry="${H * 0.47}" fill="${plaza === 0 ? "#3E3A72" : "#36406E"}"/>
<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#EDE4D3" stroke-width="${W * 0.085}" opacity=".9"/>
<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#D9CDB8" stroke-width="2" stroke-dasharray="6 9"/>
${Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2;
  const x = cx + Math.cos(a) * W * 0.47;
  const y = cy + Math.sin(a) * H * 0.45;
  return `<circle cx="${x}" cy="${y}" r="3.2" fill="${["#FFD86B", "#F28FA6", "#8FC1E3", "#A8CC8C"][i % 4]}"/>`;
}).join("")}
</svg>`;

  const spots: { b: Booth; x: number; y: number; size: number }[] = [{ b: P.center, x: cx, y: cy, size: icon * 1.35 }];
  P.ring.forEach((b, i) => {
    const a = -Math.PI / 2 + (i / P.ring.length) * Math.PI * 2;
    spots.push({ b, x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry, size: icon });
  });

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

