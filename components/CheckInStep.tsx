import { useRouter } from "expo-router";
import { PHONE_LAYOUT } from "@/lib/phoneLayout";
import { roboto } from "@/lib/fonts";
import { ReactNode, useEffect, useRef, useState } from "react";
import { PanResponder, Platform, Pressable, Text, View, useWindowDimensions } from "react-native";

import { ChunkyButton } from "@/components/ChunkyButton";

import { FadeIn } from "@/components/FadeIn";
import { glassSurface } from "@/components/Glass";
import { Scene } from "@/components/Scene";
import { currentScene } from "@/lib/scene";
import { useReflectionStore } from "@/store/useReflectionStore";
import { haptic } from "@/lib/haptics";
import { trackCheckinStep } from "@/lib/analytics";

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
   * `<>How are your <Text className="font-body font-semibold text-ink">thoughts</Text> today?</>`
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
  // The scale is one row of ten everywhere; wide screens just get
  // roomier tiles (2026-12-09).
  const { width } = useWindowDimensions();
  const wide = width >= 760;
  const router = useRouter();
  const value = useReflectionStore((s) => s.draft[dimensionKey]);
  const setField = useReflectionStore((s) => s.setField);
  const scene = currentScene();

  const [pending, setPending] = useState<number | undefined>(value);
  const [hover, setHover] = useState<number | undefined>(undefined);

  useEffect(() => {
    setPending(value);
  }, [value]);

  const handleSelect = (n: number) => {
    haptic.tap();
    setField(dimensionKey, n);
    setPending(n);
    // Phones wait for Next, so a slip of the thumb is easy to fix (2026-12-09).
    if (IS_PHONE) return;
    trackCheckinStep(dimensionKey.replace("_score", ""));
    const t = setTimeout(() => router.push(nextRoute), 500);
    return () => clearTimeout(t);
  };

  // Phones (idea D): slide a finger along the row to pick; the big number
  // and word above follow it. Lifting keeps the last number.
  const rowRef = useRef<any>(null);
  const rowBox = useRef({ x: 0, y: 0, w: 1, h: 1 });
  const lastPick = useRef<number | undefined>(undefined);
  const pickAt = (pageX: number, pageY: number) => {
    const { x, y, w, h } = rowBox.current;
    const col = Math.min(4, Math.max(0, Math.floor(((pageX - x) / w) * 5)));
    const row = pageY - y > h / 2 ? 1 : 0;
    const n = row * 5 + col + 1;
    if (n !== lastPick.current) {
      lastPick.current = n;
      haptic.tap();
      setPending(n);
      setField(dimensionKey, n);
    }
  };
  const scrub = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { pageX, pageY } = e.nativeEvent;
        rowRef.current?.measureInWindow((x: number, y: number, w: number, h: number) => {
          rowBox.current = { x, y, w: Math.max(1, w), h: Math.max(1, h) };
          pickAt(pageX, pageY);
        });
      },
      onPanResponderMove: (e) => pickAt(e.nativeEvent.pageX, e.nativeEvent.pageY),
    })
  ).current;
  const word = (n: number) =>
    n <= 2 ? lowWord : n <= 4 ? `A bit ${lowWord.toLowerCase()}` : n <= 6 ? "In between" : n <= 8 ? `Mostly ${highWord.toLowerCase()}` : highWord;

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
            style={[
              glassSurface,
              {
                width: "100%",
                maxWidth: wide ? 720 : 400,
                borderRadius: 28,
                paddingHorizontal: wide ? 56 : IS_PHONE ? 16 : 22,
                paddingTop: wide ? 44 : 32,
                paddingBottom: wide ? 48 : 28,
              },
            ]}
          >
            {/* Title, then the question under it */}
            <FadeIn delay={150}>
              <Text
                className="text-center font-display font-medium"
                style={{
                  color: scene.ink,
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
                  color: scene.subInk,
                  fontSize: wide ? 22 : 20,
                }}
              >
                {question}
              </Text>
            </FadeIn>

            {IS_PHONE && (
              <View className="mb-5 items-center" style={{ minHeight: 96 }}>
                {pending !== undefined ? (
                  <>
                    <Text className="font-body" style={{ color: scene.ink, fontSize: 64, lineHeight: 70, ...roboto("700") }}>
                      {pending}
                    </Text>
                    <Text className="font-display text-2xl font-medium" style={{ color: scene.subInk }}>
                      {word(pending)}
                    </Text>
                  </>
                ) : (
                  <Text className="mt-8 font-body text-base font-semibold" style={{ color: scene.subInk }}>
                    Tap a number
                  </Text>
                )}
              </View>
            )}

            <FadeIn delay={450}>
              {/* One row of ten on every screen. Picking (or hovering) a
                  number fills the row up to it, so it reads as a scale.
                  Same glass color at both ends, so neither end looks
                  like the "good" answer (2026-12-09). */}
              {/* Phones: two rows (1–5 over 6–10) of big tiles (2026-12-09). */}
              <View
                ref={rowRef}
                className="flex-row"
                style={IS_PHONE ? { flexWrap: "wrap", rowGap: 12, justifyContent: "space-between" } : { gap: wide ? 8 : 5 }}
                {...({ onMouseLeave: () => setHover(undefined) } as object)}
                {...(IS_PHONE ? scrub.panHandlers : {})}
              >
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
                  const shown = hover ?? pending;
                  const selected = pending === n;
                  const lit = shown !== undefined && n <= shown;
                  const tip = shown === n;
                  return (
                    <Pressable
                      key={n}
                      accessibilityRole="button"
                      accessibilityLabel={`${label} ${n} of 10`}
                      accessibilityState={{ selected }}
                      onPress={() => handleSelect(n)}
                      onHoverIn={() => setHover(n)}
                      className="items-center justify-center web:transition-all web:duration-150 active:scale-95"
                      style={{
                        ...(IS_PHONE ? { width: "18%", height: 76 } : { flex: 1, height: wide ? 60 : 52 }),
                        borderRadius: IS_PHONE ? 18 : wide ? 14 : 10,
                        backgroundColor: tip
                          ? "rgba(255,255,255,0.62)"
                          : lit
                            ? "rgba(255,255,255,0.36)"
                            : "rgba(255,255,255,0.12)",
                        borderWidth: tip ? 1.5 : 1,
                        borderColor: tip ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.4)",
                        transform: [{ scale: tip ? 1.06 : 1 }],
                        boxShadow: tip
                          ? "inset 0 1px 0 rgba(255,255,255,0.7), 0 0 16px rgba(255,255,255,0.4)"
                          : "inset 0 1px 0 rgba(255,255,255,0.3)",
                      } as object}
                    >
                      <Text
                        className="font-display font-bold"
                        style={{
                          color: scene.ink,
                          fontSize: IS_PHONE ? 28 : wide ? 18 : 15,
                          fontWeight: tip ? "800" : "500",
                        }}
                      >
                        {n}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View className="mt-3 flex-row justify-between" style={{ zIndex: 10 }}>
                <ScaleEnd word={lowWord} hint={low} align="left" color={scene.subInk} />
                <ScaleEnd word={highWord} hint={high} align="right" color={scene.subInk} />
              </View>
            </FadeIn>
          </View>
          {IS_PHONE && (
            <View style={{ position: "absolute", left: 0, right: 0, bottom: 16 }}>
              <ChunkyButton
                label="Next"
                variant="primary"
                full
                disabled={pending === undefined}
                onPress={() => {
                  haptic.press();
                  trackCheckinStep(dimensionKey.replace("_score", ""));
                  router.push(nextRoute);
                }}
              />
            </View>
          )}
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

const IS_PHONE = PHONE_LAYOUT;
