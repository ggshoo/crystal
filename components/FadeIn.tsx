import { ReactNode } from "react";
import { Platform } from "react-native";
import Animated, { Easing, FadeIn as Fade, FadeInDown } from "react-native-reanimated";

type Props = {
  children: ReactNode;
  /** ms before this element begins its entrance */
  delay?: number;
  /** ms the entrance takes */
  duration?: number;
  /** kept for older callers; there's no spring any more */
  noSpring?: boolean;
  /** any pass-through className from NativeWind */
  className?: string;
};

/**
 * Soft entering motion: a gentle fade (with a small lift on web). Use staggered `delay` values across siblings
 * to make a screen "breathe in" rather than appear at once.
 */
export function FadeIn({
  children,
  delay = 0,
  duration = 800,
  className,
}: Props) {
  // A calm fade with no spring. The old spring looked fine on web but
  // bounced on phones, where Reanimated runs it for real (2026-12-09).
  const enter = (Platform.OS === "web" ? FadeInDown : Fade)
    .duration(Math.min(duration, 600))
    .delay(delay)
    .easing(Easing.out(Easing.cubic));

  return (
    <Animated.View entering={enter} className={className}>
      {children}
    </Animated.View>
  );
}
