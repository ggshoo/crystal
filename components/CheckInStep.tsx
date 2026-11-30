import { useRouter } from "expo-router";
import { ReactNode, useEffect, useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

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
  /** Word under each end of the scale, e.g. "Foggy" / "Clear". */
  lowWord: string;
  highWord: string;
  /** Fuller description shown via the (i). */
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
  lowWord,
  highWord,
  low,
  high,
  nextRoute,
}: Props) {
  // Wide screens get the scale in a card, one row of ten; phones get two
  // rows of five, full-bleed (mockup E, 2026-11-30).
  const { width } = useWindowDimensions();
  const wide = width >= 760;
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

        <View className="flex-1 items-center justify-center pb-24">
          <View
            style={
              wide
                ? {
                    width: 720,
                    paddingHorizontal: 56,
                    paddingTop: 44,
                    paddingBottom: 52,
                    borderRadius: 32,
                    backgroundColor: "rgba(255,251,242,0.94)",
                    shadowColor: "#5A3C1E",
                    shadowOpacity: 0.16,
                    shadowRadius: 30,
                    shadowOffset: { width: 0, height: 24 },
                  }
                : { width: "100%", maxWidth: 380 }
            }
          >
            {/* Title, then the question under it */}
            <FadeIn delay={150}>
              <Text
                className="text-center font-display font-extrabold"
                style={{
                  color: wide ? "#2E2416" : scene.ink,
                  fontSize: wide ? 60 : 52,
                  lineHeight: wide ? 64 : 56,
                  letterSpacing: -1.5,
                }}
              >
                {label}
              </Text>
              <Text
                className="mb-8 mt-1 text-center font-body font-semibold"
                style={{
                  color: wide ? "#6B5B44" : scene.subInk,
                  fontSize: wide ? 22 : 20,
                }}
              >
                {question}
              </Text>
            </FadeIn>

            <FadeIn delay={450}>
              {!wide && (
                <View className="mb-2 items-start">
                  <ScaleEnd word={lowWord} hint={low} align="left" color={scene.subInk} />
                </View>
              )}

              {/* Neutral tiles: every number looks the same until picked,
                  so the scale doesn't hint which end is "good". */}
              <View className="flex-row flex-wrap" style={{ gap: wide ? 8 : 9 }}>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
                  const selected = pending === n;
                  return (
                    <Pressable
                      key={n}
                      accessibilityRole="button"
                      accessibilityLabel={`${label} ${n} of 10`}
                      accessibilityState={{ selected }}
                      onPress={() => handleSelect(n)}
                      className="items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95"
                      style={{
                        width: wide ? `${(100 - 9 * 1.35) / 10}%` : `${(100 - 4 * 3) / 5}%`,
                        height: 56,
                        borderRadius: wide ? 14 : 16,
                        backgroundColor: selected ? "#6B4E99" : "#FFFBF2",
                        borderWidth: selected ? 3 : 2,
                        borderColor: selected ? "#FFFDF6" : "#E6DAC6",
                        shadowColor: selected ? "#4E3775" : "#2E2416",
                        shadowOpacity: selected ? 1 : 0.1,
                        shadowRadius: 0,
                        shadowOffset: { width: 0, height: selected ? 4 : 3 },
                        outlineWidth: selected ? 3 : 0,
                        outlineColor: "#6B4E99",
                        outlineStyle: "solid",
                      } as object}
                    >
                      <Text
                        className="font-display text-lg font-bold"
                        style={{ color: selected ? "#FFFFFF" : "#3E3226" }}
                      >
                        {n}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {wide ? (
                <View className="mt-3 flex-row justify-between" style={{ zIndex: 10 }}>
                  <ScaleEnd word={lowWord} hint={low} align="left" color="#6B5B44" />
                  <ScaleEnd word={highWord} hint={high} align="right" color="#6B5B44" />
                </View>
              ) : (
                <View className="mt-2 items-end" style={{ zIndex: 10 }}>
                  <ScaleEnd word={highWord} hint={high} align="right" color={scene.subInk} />
                </View>
              )}
            </FadeIn>
          </View>
        </View>
      </View>
    </Scene>
  );
}

/**
 * "Low" / "High" under the scale, each with a small (i). The full
 * description shows in a little card while hovering (web) or pressing
 * (phone), so the screen stays quiet until someone asks (2026-11-30).
 */
function ScaleEnd({
  word,
  hint,
  align,
  color,
}: {
  word: string;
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
      accessibilityLabel={`${word}: ${hint}`}
      accessibilityHint="Hover or press and hold to see what this means"
      className={right ? "items-end" : "items-start"}
      style={{ zIndex: show ? 10 : 0 }}
      hitSlop={8}
    >
      <View className="flex-row items-center gap-2">
        <Text className="font-body text-base font-semibold" style={{ color }}>
          {word}
        </Text>
        <View
          className="h-5 w-5 items-center justify-center rounded-full"
          style={{ borderWidth: 1.5, borderColor: color, opacity: 0.8 }}
        >
          <Text
            className="font-display font-extrabold"
            style={{ color, fontSize: 11, lineHeight: 13 }}
          >
            i
          </Text>
        </View>
      </View>
      {show && (
        <View
          pointerEvents="none"
          className="absolute rounded-tile px-4 py-3"
          style={{
            top: 30,
            [right ? "right" : "left"]: 0,
            width: 220,
            backgroundColor: "#FFFDF6",
            shadowColor: "#2E2416",
            shadowOpacity: 0.15,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 4 },
            elevation: 4,
          }}
        >
          <Text
            className="font-body text-sm font-semibold leading-relaxed"
            style={{ color: "#2E2416", textAlign: right ? "right" : "left" }}
          >
            {hint}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
