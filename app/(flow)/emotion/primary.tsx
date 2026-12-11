import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import Animated, { Easing, FadeIn as FadeInOpacity } from "react-native-reanimated";

import { ChunkyButton } from "@/components/ChunkyButton";
import { FadeIn } from "@/components/FadeIn";
import { FeelingsWheel, wheelCanHover } from "@/components/FeelingsWheel";
import { Scene } from "@/components/Scene";
import { findPrimary, findSecondary, findTertiary } from "@/lib/emotions";
import { currentScene } from "@/lib/scene";
import { useReflectionStore } from "@/store/useReflectionStore";
import { haptic } from "@/lib/haptics";
import { trackCheckinStep } from "@/lib/analytics";

const wheelEntrance = FadeInOpacity.duration(850).delay(100).easing(Easing.out(Easing.cubic));

/**
 * The feelings wheel journey: inner wheel → middle ring → outer ring, all on
 * this one screen (components/FeelingsWheel.tsx). Replaces the old wheel +
 * two tile screens; emotion/secondary.tsx and emotion/specific.tsx are no
 * longer linked from the flow.
 */
export default function PickFeeling() {
  const router = useRouter();
  const draft = useReflectionStore((s) => s.draft);
  const setEmotionPrimary = useReflectionStore((s) => s.setEmotionPrimary);
  const setEmotionSecondary = useReflectionStore((s) => s.setEmotionSecondary);
  const setEmotionSpecific = useReflectionStore((s) => s.setEmotionSpecific);
  const scene = currentScene();
  const { width, height } = useWindowDimensions();
  // With a mouse the whole wheel stays in view, so give it more room.
  const hoverMode = wheelCanHover();
  // Bigger with a mouse (2026-12-11): the wheel takes nearly all the height.
  const size = hoverMode
    ? Math.min(width - 24, height - 110, 1100)
    : Math.min(width - 24, height * 0.6, 520);

  const [sel, setSel] = useState<{
    primary?: string;
    secondary?: string;
    tertiary?: string;
  }>({
    primary: draft.emotion_primary,
    secondary: draft.emotion_secondary,
    tertiary: draft.emotion_specific,
  });

  // While hovering, the title and path follow the mouse; a click locks it.
  const [preview, setPreview] = useState<{ primary?: string; secondary?: string; tertiary?: string }>({});
  const showP = sel.primary ?? preview.primary;
  const showS = sel.primary && sel.secondary ? sel.secondary : preview.secondary;

  const P = findPrimary(showP);
  const S = findSecondary(showP, showS);
  const T = findTertiary(sel.primary, sel.secondary, sel.tertiary);

  // Hovering an outer feeling shows its name big up top, easy to read.
  const hoverT = !T && P && S ? S.tertiaries.find((t) => t.slug === preview.tertiary) : undefined;
  const title = hoverT
    ? `${hoverT.name}?`
    : !P
    ? "What's coming up?"
    : !S
      ? `What kind of ${P.name.toLowerCase()}?`
      : T
        ? `${T.name}.`
        : "A little closer.";
  const subtitle = !P
    ? hoverMode
      ? "Hover to explore, click to choose"
      : ""
    : !S
      ? P.name
      : T
        ? `${P.name} → ${S.name} → ${T.name}`
        : `${P.name} → ${S.name}`;

  const confirm = () => {
    if (!P || !S || !T || !sel.secondary) return;
    setEmotionPrimary(P.slug);
    setEmotionSecondary(S.slug);
    setEmotionSpecific(T.slug);
    trackCheckinStep("feeling");
    router.push("/emotion/intensity");
  };

  return (
    <Scene edges={["top", "bottom"]}>
      <View className={`flex-1 items-center px-3 ${hoverMode ? "pt-4" : "pt-6"}`}>
        <FadeIn delay={0}>
          <Text
            className="mb-2 text-center font-display text-4xl font-medium tracking-tight"
            style={{ color: scene.ink }}
          >
            {title}
          </Text>
        </FadeIn>
        <Text
          className={`${hoverMode ? "mb-1" : "mb-6"} max-w-xs text-center font-body text-base font-semibold leading-relaxed`}
          style={{ color: scene.subInk, minHeight: 24 }}
        >
          {subtitle}
        </Text>

        <Animated.View entering={wheelEntrance}>
          <FeelingsWheel
            size={size}
            primary={sel.primary}
            secondary={sel.secondary}
            tertiary={sel.tertiary}
            onChange={(v) => {
              haptic.tap();
              setSel(v);
            }}
            onPreview={setPreview}
          />
        </Animated.View>

        {/* With a mouse the button floats at the bottom so the wheel gets the room */}
        <View
          className={hoverMode ? "" : "mt-6"}
          style={
            hoverMode
              ? { position: "absolute", bottom: 24, left: 0, right: 0, alignItems: "center" }
              : { minHeight: 64 }
          }
        >
          {T && (
            <FadeIn delay={0} duration={400}>
              <ChunkyButton
                label="That's it"
                variant="primary"
                onPress={confirm}
              />
            </FadeIn>
          )}
        </View>
      </View>
    </Scene>
  );
}
