import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  runOnJS,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { haptic } from "@/lib/haptics";

type Props = {
  from: number;
  to: number;
  /** Today's feeling color, for the new number, ring and dots. */
  color: string;
  ink: string;
  subInk: string;
  /** Wrote something in the journal (not skipped). */
  journaled: boolean;
};

const BOX = 120;
const ROW = 70;
const TICK_AT = 750;
const DOTS = 6;
const out = Easing.out(Easing.cubic);

/**
 * The small "you did it" after a check-in and journal (2026-12-20).
 * Yesterday's number rolls up and away, today's rises in, a thin ring
 * breathes out once and six small dots drift off. One haptic, one short
 * line. No confetti, no sound. Reduced motion shows the end state.
 */
export function StreakCelebration({ from, to, color, ink, subInk, journaled }: Props) {
  const reduceMotion = useReducedMotion();
  const grew = to > from;
  const animate = grew && !reduceMotion;
  const [ticked, setTicked] = useState(!animate);

  const roll = useSharedValue(animate ? 0 : 1); // 0 = old number, 1 = new number
  const burst = useSharedValue(0); // ring and dots, 0 to 1 once

  useEffect(() => {
    if (!animate) {
      if (grew) haptic.win();
      return;
    }
    const tick = () => {
      setTicked(true);
      haptic.win();
    };
    roll.value = withDelay(
      TICK_AT,
      withTiming(1, { duration: 460, easing: out }, (done) => {
        if (done) runOnJS(tick)();
      }),
    );
    burst.value = withDelay(TICK_AT + 120, withTiming(1, { duration: 1000, easing: out }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate]);

  const oldStyle = useAnimatedStyle(() => ({
    opacity: 1 - roll.value,
    transform: [{ translateY: -ROW * roll.value }],
  }));
  const newStyle = useAnimatedStyle(() => ({
    opacity: roll.value,
    transform: [{ translateY: ROW * (1 - roll.value) }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: burst.value === 0 ? 0 : 0.45 * (1 - burst.value),
    transform: [{ scale: 0.7 + 0.45 * burst.value }],
  }));

  const line =
    to === 1
      ? "Day one. A good place to start."
      : grew
        ? `${journaled ? "Checked in and journaled." : "Checked in."} That's ${to} days in a row.`
        : null;

  return (
    <View className="mb-6 items-center" accessible accessibilityLabel={`${to} day streak${line ? `. ${line}` : ""}`}>
      <View style={{ width: BOX, height: BOX, alignItems: "center", justifyContent: "center" }}>
        {animate && (
          <>
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: "absolute",
                  width: 104,
                  height: 104,
                  borderRadius: 52,
                  borderWidth: 2,
                  borderColor: color,
                },
                ringStyle,
              ]}
            />
            {Array.from({ length: DOTS }, (_, i) => (
              <Dot key={i} i={i} burst={burst} color={color} />
            ))}
          </>
        )}
        {/* The numbers roll inside a clipped row, like a counter. */}
        <View style={{ height: ROW, width: BOX, overflow: "hidden", alignItems: "center" }}>
          {animate && (
            <Animated.Text
              className="font-display font-extrabold"
              style={[{ position: "absolute", color: ink, fontSize: 64, lineHeight: ROW }, oldStyle]}
            >
              {from}
            </Animated.Text>
          )}
          <Animated.Text
            className="font-display font-extrabold"
            style={[{ color: grew ? color : ink, fontSize: 64, lineHeight: ROW }, newStyle]}
          >
            {to}
          </Animated.Text>
        </View>
      </View>
      <Text className="-mt-1 font-body text-xs font-semibold uppercase tracking-widest" style={{ color: subInk }}>
        day streak
      </Text>
      {/* Space is kept for the line so nothing below jumps when it shows. */}
      {line && (
        <View style={{ minHeight: 44, marginTop: 12, maxWidth: 260 }}>
          {ticked && (
            <Animated.Text
              entering={reduceMotion ? undefined : FadeIn.delay(250).duration(500)}
              className="font-body text-sm font-semibold"
              style={{ color: ink, textAlign: "center" }}
            >
              {line}
            </Animated.Text>
          )}
        </View>
      )}
    </View>
  );
}

function Dot({ i, burst, color }: { i: number; burst: SharedValue<number>; color: string }) {
  // Spread evenly, turned a little so none sits straight up.
  const angle = ((i / DOTS) * 360 + 20) * (Math.PI / 180);
  const style = useAnimatedStyle(() => {
    const t = burst.value;
    const r = 46 + 22 * t;
    return {
      opacity: t === 0 ? 0 : t < 0.25 ? t * 3.2 : 0.8 * (1 - (t - 0.25) / 0.75),
      transform: [{ translateX: Math.cos(angle) * r }, { translateY: Math.sin(angle) * r }, { scale: 1 - 0.4 * t }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", width: 6, height: 6, borderRadius: 3, backgroundColor: color }, style]}
    />
  );
}
