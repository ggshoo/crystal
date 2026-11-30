import { useRouter } from "expo-router";
import { ReactNode, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { FadeIn } from "@/components/FadeIn";
import { Scene } from "@/components/Scene";
import { currentScene } from "@/lib/scene";
import { useReflectionStore } from "@/store/useReflectionStore";

type DimensionKey = "mind_score" | "body_score" | "heart_score";

type Props = {
  /** 1 / 2 / 3 — drives the progress indicator. */
  step: 1 | 2 | 3;
  /** Field on the reflection draft to write to. */
  dimensionKey: DimensionKey;
  /** Big hero word — "Mind" / "Body" / "Heart". */
  label: string;
  /**
   * Sub-question prose. Pass JSX to bold the key emotional word, e.g.
   * `<>How are your <Text className="font-semibold text-ink">thoughts</Text> today?</>`
   */
  question: ReactNode;
  low: string;
  high: string;
  /** Where to go after the user makes a selection. */
  nextRoute: string;
};

export function CheckInStep({
  step,
  dimensionKey,
  label,
  question,
  low,
  high,
  nextRoute,
}: Props) {
  const router = useRouter();
  const value = useReflectionStore((s) => s.draft[dimensionKey]);
  const setField = useReflectionStore((s) => s.setField);
  const scene = currentScene();

  const [pending, setPending] = useState<number | undefined>(value);

  useEffect(() => {
    setPending(value);
  }, [value]);

  const handleSelect = (n: number) => {
    setField(dimensionKey, n);
    setPending(n);
    const t = setTimeout(() => router.push(nextRoute), 500);
    return () => clearTimeout(t);
  };

  return (
    <Scene edges={["top", "bottom"]}>
      <View className="flex-1 px-6 pt-10">
        <FadeIn delay={0}>
          <View className="mb-12 flex-row justify-center gap-2">
            {[1, 2, 3].map((i) => (
              <View
                key={i}
                className="h-2 w-10 rounded-full"
                style={{
                  backgroundColor: i <= step ? "#E97451" : "#FFFFFF88",
                }}
              />
            ))}
          </View>
        </FadeIn>

        {/* HERO label — Mind / Body / Heart */}
        <FadeIn delay={150}>
          <Text
            className="mb-16 text-center font-display text-6xl font-extrabold tracking-tight"
            style={{ color: scene.ink }}
          >
            {label}
          </Text>
        </FadeIn>

        <FadeIn delay={550}>
          {/* Rating row.
              Mobile constraint: 10 buttons × fixed 44px = 440px, which
              overflows ~327px content width on a phone (cuts off 9 & 10).
              Each button now lives in a flex-1 wrapper so the row scales
              to fit, capped at 44px per button on wider screens so the
              row doesn't sprawl on a desktop. Selected scale reduced to
              1.15 so it doesn't overlap neighbors at tight widths. */}
          <View className="mb-4 flex-row items-center">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
              const selected = pending === n;
              return (
                <View key={n} className="flex-1 items-center px-0.5">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${label} ${n} of 10`}
                    accessibilityState={{ selected }}
                    onPress={() => handleSelect(n)}
                    className="aspect-square w-full max-w-11 items-center justify-center rounded-full transition-all duration-300 hover:scale-110 active:scale-95"
                    style={{
                      backgroundColor: selected ? "#E97451" : "#FFFDF6",
                      borderBottomWidth: selected ? 4 : 3,
                      borderWidth: 2,
                      borderColor: selected ? "#B9502E" : "#E4D6BC",
                      transform: [{ scale: selected ? 1.1 : 1 }],
                    }}
                  >
                    <Text
                      className="font-display text-base font-extrabold"
                      style={{ color: selected ? "#FFFFFF" : "#6B5B44" }}
                    >
                      {n}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </FadeIn>

        <FadeIn delay={700}>
          <View className="mt-4 flex-row justify-between">
            <ScaleEnd title="Low" hint={low} align="left" color={scene.subInk} />
            <ScaleEnd title="High" hint={high} align="right" color={scene.subInk} />
          </View>
        </FadeIn>
      </View>
    </Scene>
  );
}

/**
 * "Low" / "High" under the scale. The description (Foggy, Clear, ...) only
 * shows while hovering on web, or while pressing on a phone (decided
 * 2026-11-29: fewer words on screen).
 */
function ScaleEnd({
  title,
  hint,
  align,
  color,
}: {
  title: string;
  hint: string;
  align: "left" | "right";
  color: string;
}) {
  const [show, setShow] = useState(false);
  const right = align === "right";
  return (
    <Pressable
      onHoverIn={() => setShow(true)}
      onHoverOut={() => setShow(false)}
      onPressIn={() => setShow(true)}
      onPressOut={() => setShow(false)}
      accessibilityLabel={`${title}: ${hint}`}
      className={right ? "items-end" : "items-start"}
      hitSlop={8}
    >
      <Text
        className="font-display text-xl font-extrabold uppercase tracking-widest"
        style={{ color }}
      >
        {title}
      </Text>
      <Text
        className="mt-1 font-body text-sm font-semibold"
        style={{ color, opacity: show ? 1 : 0 }}
      >
        {hint}
      </Text>
    </Pressable>
  );
}
