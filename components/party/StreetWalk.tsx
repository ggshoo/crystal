import { useEffect, useRef } from "react";
import { Animated, Easing, Text, useWindowDimensions, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { GOLD } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";

const WALK_SCENE = {
  fadeIn: 640,
  walk: 4200,
  fadeOut: 1200,
  revealDestinationAfter: 640 + 4200 / 2,
} as const;

/**
 * Crystal — walking between the two squares (2026-12-16). A snowy village
 * street slides past while your grape walks along it, like strolling from
 * Market Square to Village Green. `dir` 1 walks right, -1 walks left.
 * Calls onHalf when the street fills the screen (swap the square then) and
 * onDone at the end.
 */
export function StreetWalk({
  to,
  dir,
  me,
  onHalf,
  onDone,
}: {
  to: string;
  dir: 1 | -1;
  me?: { color: string | null; sticker: string | null; x?: number; y?: number } | null;
  onHalf: () => void;
  onDone: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(0)).current;
  const step = useRef(new Animated.Value(0)).current;
  const onHalfRef = useRef(onHalf);
  const onDoneRef = useRef(onDone);
  const streetW = width * 3;

  useEffect(() => {
    onHalfRef.current = onHalf;
    onDoneRef.current = onDone;
  }, [onHalf, onDone]);

  useEffect(() => {
    const bob = Animated.loop(
      Animated.sequence([
        Animated.timing(step, { toValue: 1, duration: 240, useNativeDriver: true }),
        Animated.timing(step, { toValue: 0, duration: 240, useNativeDriver: true }),
      ])
    );
    bob.start();
    Animated.sequence([
      Animated.timing(fade, { toValue: 1, duration: WALK_SCENE.fadeIn, useNativeDriver: true }),
      Animated.timing(slide, { toValue: 1, duration: WALK_SCENE.walk, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(fade, { toValue: 0, duration: WALK_SCENE.fadeOut, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
    ]).start(() => {
      bob.stop();
      onDoneRef.current();
    });
    const half = setTimeout(() => onHalfRef.current(), WALK_SCENE.revealDestinationAfter);
    return () => {
      clearTimeout(half);
      bob.stop();
    };
  }, [fade, slide, step]);

  const groundY = height * 0.62;
  const street = streetSvg(streetW, height, groundY);
  const shift = streetW - width;
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width, height, opacity: fade, overflow: "hidden", backgroundColor: "#1E1D47" }}>
      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: dir === 1 ? [0, -shift] : [-shift, 0] }) }],
        }}
      >
        <SvgXml xml={street} width={streetW} height={height} />
      </Animated.View>
      <Animated.View
        style={{
          position: "absolute",
          left: width / 2 - 36,
          top: groundY - 92,
          transform: [
            { scaleX: dir },
            { translateY: step.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) },
            { rotate: step.interpolate({ inputRange: [0, 1], outputRange: ["-5deg", "5deg"] }) },
          ],
        }}
      >
        <WearingGrape color={me?.color} sticker={me?.sticker} x={me?.x} y={me?.y} size={72} outfit={["scarf"]} />
      </Animated.View>
      <View style={{ position: "absolute", left: 0, right: 0, top: height * 0.16, alignItems: "center" }}>
        <Text className="font-body text-xs font-bold uppercase" style={{ color: GOLD, letterSpacing: 3 }}>
          Walking to
        </Text>
        <Text className="mt-1 font-display" style={{ color: "#FFF7EC", fontSize: 28 }}>
          {dir === 1 ? `${to} →` : `← ${to}`}
        </Text>
      </View>
    </Animated.View>
  );
}

/** A row of New England houses and shops along a snowy lane. */
function streetSvg(W: number, H: number, gy: number): string {
  const colors = ["#B5443A", "#FBF8F1", "#4E7E5C", "#F2D27A", "#8FC1E3", "#FBF8F1", "#C8834A", "#9B6BC8"];
  let x = 10;
  let i = 0;
  const parts: string[] = [];
  while (x < W) {
    const w = 90 + ((i * 37) % 50);
    const h = 90 + ((i * 53) % 60);
    const c = colors[i % colors.length];
    const top = gy - h;
    const roof = i % 3 === 0 ? `<path d="M${x - 6} ${top} L${x + w / 2} ${top - 34} L${x + w + 6} ${top} Z" fill="#5E4A44"/>` : `<path d="M${x - 4} ${top} L${x + w / 2} ${top - 26} L${x + w + 4} ${top} Z" fill="#7A2A26"/>`;
    const snow = `<path d="M${x - 6} ${top} L${x + w / 2} ${top - (i % 3 === 0 ? 34 : 26)} L${x + w + 6} ${top}" fill="none" stroke="#fff" stroke-width="5"/>`;
    const wins = [0.22, 0.62]
      .map((f) => `<rect x="${x + w * f}" y="${top + 18}" width="${w * 0.18}" height="${w * 0.2}" fill="#FFD86B" stroke="#2A1E30" stroke-width="2"/>`)
      .join("");
    const door = `<rect x="${x + w * 0.42}" y="${gy - 34}" width="${w * 0.16}" height="34" fill="#3A2A24" stroke="#2A1E30" stroke-width="2"/><circle cx="${x + w * 0.5}" cy="${gy - 44}" r="6" fill="#4E7E5C" stroke="#2A1E30" stroke-width="1.5"/>`;
    const steeple =
      i % 5 === 2
        ? `<rect x="${x + w / 2 - 9}" y="${top - 70}" width="18" height="40" fill="#FBF8F1" stroke="#2A1E30" stroke-width="2"/><path d="M${x + w / 2 - 12} ${top - 70} L${x + w / 2} ${top - 96} L${x + w / 2 + 12} ${top - 70} Z" fill="#4E7E5C" stroke="#2A1E30" stroke-width="2"/>`
        : "";
    parts.push(`<g stroke="#2A1E30" stroke-width="2.5" stroke-linejoin="round">${steeple}<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${c}"/>${roof}</g>${snow}${wins}${door}`);
    // A lamp post and a little tree between houses.
    const lx = x + w + 16;
    parts.push(`<path d="M${lx} ${gy} V${gy - 70}" stroke="#2A1E30" stroke-width="3"/><circle cx="${lx}" cy="${gy - 74}" r="16" fill="#FFD86B" opacity=".25"/><circle cx="${lx}" cy="${gy - 74}" r="6" fill="#FFD86B" stroke="#2A1E30" stroke-width="2"/>`);
    if (i % 2 === 1) parts.push(`<path d="M${lx + 22} ${gy} l14 -40 l14 40 z" fill="#4E7E5C" stroke="#2A1E30" stroke-width="2"/>`);
    x += w + 44;
    i++;
  }
  const stars = Array.from({ length: 40 }, (_, k) => `<circle cx="${(k * 97) % W}" cy="${(k * 53) % (gy * 0.5)}" r="${k % 3 === 0 ? 1.8 : 1.1}" fill="#fff" opacity=".8"/>`).join("");
  const flakes = Array.from({ length: 70 }, (_, k) => `<circle cx="${(k * 131) % W}" cy="${(k * 71) % H}" r="${k % 4 === 0 ? 3 : 2}" fill="#fff" opacity=".7"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="#1E1D47"/>${stars}
<path d="M0 ${gy * 0.78} Q${W * 0.25} ${gy * 0.68} ${W * 0.5} ${gy * 0.78} T${W} ${gy * 0.76} V${gy} H0 Z" fill="#2E2C5E"/>
${parts.join("")}
<rect x="0" y="${gy}" width="${W}" height="${H - gy}" fill="#EEEAF6"/>
<rect x="0" y="${gy + 14}" width="${W}" height="${(H - gy) * 0.3}" fill="#D2C7B4"/>
<path d="M0 ${gy + 14 + (H - gy) * 0.15} H${W}" stroke="#fff" stroke-width="3" stroke-dasharray="2 14" stroke-linecap="round"/>
${flakes}
</svg>`;
}
