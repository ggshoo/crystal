import type { ReactNode } from "react";
import type { ViewStyle } from "react-native";
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  usePinchGesture,
  useRotationGesture,
  useSimultaneousGestures,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from "react-native-reanimated";

/**
 * A sticker on a phone's sticker book page (2026-12-24).
 * One finger on it drags it right away. Two fingers pinch to size it and
 * twist to turn it, all at once and smoothly, like photos. A tap picks it
 * (for Give, Copy, Take off). Moves run on the phone's own gesture system,
 * so the page scrolls when a finger starts off a sticker.
 */
export function PhoneSticker({
  rot,
  style,
  onStart,
  onCommit,
  onTap,
  children,
}: {
  /** Current turn in degrees. */
  rot: number;
  /** Where the sticker sits (absolute left/top). */
  style: ViewStyle;
  onStart: () => void;
  /** Gesture over: how far it moved (points), how much it grew, how much it turned (degrees). */
  onCommit: (dx: number, dy: number, scale: number, deg: number) => void;
  onTap: () => void;
  children: ReactNode;
}) {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const sc = useSharedValue(1);
  const rt = useSharedValue(0);
  const live = useSharedValue(0);

  const commit = (dx: number, dy: number, s: number, r: number) => {
    onCommit(dx, dy, s, r);
    // The new spot is saved; drop the live offset once the page has redrawn.
    requestAnimationFrame(() => {
      tx.value = 0;
      ty.value = 0;
      sc.value = 1;
      rt.value = 0;
    });
  };
  const begin = () => {
    "worklet";
    live.value += 1;
    if (live.value === 1) runOnJS(onStart)();
  };
  const end = () => {
    "worklet";
    live.value = Math.max(0, live.value - 1);
    if (live.value === 0) runOnJS(commit)(tx.value, ty.value, sc.value, (rt.value * 180) / Math.PI);
  };

  const pan = usePanGesture({
    minDistance: 3,
    hitSlop: 14,
    onActivate: begin,
    onUpdate: (e) => {
      "worklet";
      tx.value = e.translationX;
      ty.value = e.translationY;
    },
    onDeactivate: end,
  });
  const pinch = usePinchGesture({
    hitSlop: 40,
    onActivate: begin,
    onUpdate: (e) => {
      "worklet";
      sc.value = Math.min(4, Math.max(0.15, e.scale));
    },
    onDeactivate: end,
  });
  const turn = useRotationGesture({
    hitSlop: 40,
    onActivate: begin,
    onUpdate: (e) => {
      "worklet";
      rt.value = e.rotation;
    },
    onDeactivate: end,
  });
  const tap = useTapGesture({
    hitSlop: 10,
    onActivate: () => {
      "worklet";
      runOnJS(onTap)();
    },
  });
  const moves = useSimultaneousGestures(pan, pinch, turn);
  const gesture = useCompetingGestures(tap, moves);

  const animated = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { rotate: `${rot + (rt.value * 180) / Math.PI}deg` },
      { scale: sc.value },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[style, animated]}>{children}</Animated.View>
    </GestureDetector>
  );
}
