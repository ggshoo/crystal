import type { ReactNode } from "react";
import type { ViewStyle } from "react-native";
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from "react-native-gesture-handler";
import Animated, { runOnJS, type SharedValue, useAnimatedStyle, useSharedValue } from "react-native-reanimated";

/**
 * A sticker on a phone's sticker book page (2026-12-24).
 * One finger on it drags it right away; a tap picks it. Pinching and twisting
 * are caught by the whole page (2026-12-24, second pass), so two fingers work
 * anywhere on the page, even on a small sticker: the page tells this sticker
 * through `pinch` when it is the one being sized and turned.
 */
export function PhoneSticker({
  id,
  pinch,
  locked,
  picked,
  rot,
  style,
  onStart,
  onCommit,
  onTap,
  children,
}: {
  id: string;
  /** Set by the page while two fingers size and turn a sticker. */
  pinch: { target: SharedValue<string>; scale: SharedValue<number>; turn: SharedValue<number> };
  /** Another sticker is picked: this one ignores drags until that one is put down. */
  locked?: boolean;
  /** This sticker is picked: it drags at once. Otherwise a quick swipe scrolls the book and a short hold picks it up. */
  picked?: boolean;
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
    enabled: !locked,
    // A finger resting a moment (0.22 s) on a sticker that isn't picked picks
    // it up; a quick swipe scrolls the book instead (2026-12-24).
    activateAfterLongPress: picked ? 0 : 220,
    minDistance: 3,
    maxPointers: 1,
    hitSlop: 14,
    onActivate: begin,
    onUpdate: (e) => {
      "worklet";
      // No check on the page's pinch here (removed 2026-12-25): if a pinch
      // ever failed to clear it, no sticker could move at all. A sticker that
      // isn't picked needs a short hold before it drags, so pinch fingers
      // that land on it slide off before it lifts.
      tx.value = e.translationX;
      ty.value = e.translationY;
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
  const gesture = useCompetingGestures(tap, pan);

  const animated = useAnimatedStyle(() => {
    const me = pinch.target.value === id;
    const s2 = me ? pinch.scale.value : 1;
    const r2 = me ? pinch.turn.value : 0;
    return {
      transform: [
        { translateX: tx.value },
        { translateY: ty.value },
        { rotate: `${rot + ((rt.value + r2) * 180) / Math.PI}deg` },
        { scale: sc.value * s2 },
      ],
    };
  });

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[style, animated]}>{children}</Animated.View>
    </GestureDetector>
  );
}
