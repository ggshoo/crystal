/**
 * Crystal: the elf band (2026-12-21). Elves dressed as Elvis on a little
 * wooden stage in the corner of the square. One plays on the first day, two
 * on the second, three on the last. They bop while the music plays and stand
 * still when it's off. Tap the band to turn the music off or on.
 */
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { onMusic, setSoundOn, SONG_TITLE } from "@/lib/partySound";
import { ELVIS_ELVES, stageSvg } from "@/lib/partyScene";

function useBeat(ms: number, on: boolean) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) {
      v.stopAnimation();
      Animated.timing(v, { toValue: 0, duration: 200, useNativeDriver: true }).start();
      return;
    }
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: ms / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: ms / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    l.start();
    return () => l.stop();
  }, [v, ms, on]);
  return v;
}

export function ElfBand({ count, size }: { count: number; size: number }) {
  const [music, setMusic] = useState<"song" | "jingle" | null>(null);
  // The first tap anywhere on the square starts the music. If that tap was on
  // the band, it shouldn't turn it straight off again.
  const startedAt = useRef(0);
  useEffect(
    () =>
      onMusic((m) => {
        setMusic((was) => {
          if (m && !was) startedAt.current = Date.now();
          return m;
        });
      }),
    []
  );
  const on = !!music;
  const beat = useBeat(520, on);
  const sway = useBeat(1040, on);
  const elves = ELVIS_ELVES.slice(0, Math.max(1, Math.min(count, ELVIS_ELVES.length)));
  const k = size / 37;
  const gap = 35 * k;
  const stageW = elves.length * 35 + 12;
  const tall = size * (88 / 64);
  const tap = () => {
    if (on && Date.now() - startedAt.current < 900) return;
    void setSoundOn(!on);
  };
  return (
    <Pressable
      onPress={tap}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={music ? `The elf band is playing ${SONG_TITLE[music]}. Turn the music off.` : "The elf band is resting. Turn the music on."}
      style={{ width: (stageW + 4) * k, height: tall + 14 * k }}
    >
      <View style={{ position: "absolute", left: 0, top: tall - 7 * k }}>
        <SvgXml xml={stageSvg(stageW)} width={(stageW + 4) * k} height={22 * k} />
      </View>
      {elves.map((xml, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            left: 7 * k + i * gap,
            top: 0,
            transformOrigin: "50% 95%",
            transform: [
              { translateY: (i % 2 ? sway : beat).interpolate({ inputRange: [0, 1], outputRange: [0, -3 * k] }) },
              { rotate: sway.interpolate({ inputRange: [0, 0.25, 0.75, 1], outputRange: i % 2 ? ["0deg", "5deg", "-5deg", "0deg"] : ["0deg", "-5deg", "5deg", "0deg"] }) },
            ],
          }}
        >
          <SvgXml xml={xml} width={size} height={tall} />
        </Animated.View>
      ))}
    </Pressable>
  );
}
