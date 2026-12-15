import { Redirect, useRouter } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

import { FadeIn } from "@/components/FadeIn";
import { Scene } from "@/components/Scene";
import { shadeHex, tintOnWhite } from "@/lib/color";
import { findPrimary, findSecondary, findTertiary } from "@/lib/emotions";
import { getPlutchikLadder, plutchikLevels } from "@/lib/plutchik";
import { currentScene } from "@/lib/scene";
import { useReflectionStore } from "@/store/useReflectionStore";
import { trackCheckinStep } from "@/lib/analytics";

/**
 * Plutchik intensity picker. Shown after the user picks a Roberts tertiary.
 *
 * Roberts category + secondary determine which Plutchik ladder is shown
 * (see lib/plutchik.ts for the full mapping). User picks one of 3 intensity
 * levels (most → least intense, top to bottom).
 */
export default function PickIntensity() {
  const router = useRouter();
  const draft = useReflectionStore((s) => s.draft);
  const setField = useReflectionStore((s) => s.setField);
  const scene = currentScene();

  const primary = findPrimary(draft.emotion_primary);
  const secondary = findSecondary(draft.emotion_primary, draft.emotion_secondary);
  const tertiary = findTertiary(
    draft.emotion_primary,
    draft.emotion_secondary,
    draft.emotion_specific
  );

  if (!primary) return <Redirect href="/emotion/primary" />;
  if (!secondary) return <Redirect href="/emotion/primary" />;
  if (!tertiary) return <Redirect href="/emotion/primary" />;

  const ladder = getPlutchikLadder(primary.slug, secondary.slug);
  const levels = plutchikLevels(ladder);

  const pick = (slug: string) => {
    setField("plutchik_emotion", slug);
    trackCheckinStep("feeling_detail");
    router.push("/done");
  };

  const intensityLabel = (level: "high" | "mid" | "low") =>
    level === "high"
      ? "Most intense"
      : level === "low"
        ? "Least intense"
        : "In between";

  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 32,
          paddingBottom: 56,
          // Keep the column narrow and centred on wide screens (2026-11-30)
          width: "100%",
          maxWidth: 480,
          alignSelf: "center",
          flexGrow: 1,
          justifyContent: "center",
        }}
      >
        <FadeIn delay={0}>
          <View className="mb-3 flex-row items-center">
            <View
              className="mr-2 h-3 w-3 rounded-full"
              style={{ backgroundColor: primary.color }}
            />
            <Text
              className="font-display text-xs font-bold uppercase tracking-widest"
              style={{ color: scene.subInk }}
            >
              {primary.name} → {secondary.name} → {tertiary.name}
            </Text>
          </View>
        </FadeIn>

        <FadeIn delay={80}>
          <Text
            className="mb-2 font-display text-4xl font-medium tracking-tight"
            style={{ color: scene.ink }}
          >
            How intense?
          </Text>
        </FadeIn>
        {/* Cleaner (2026-12-11): no "Which feels closest?" and no level
            words on the tiles. Shade shows strength: darkest is the most
            intense, lightest the least. */}
        <View className="mb-6" />
        {levels.map((l, i) => {
          const selected = l.slug === draft.plutchik_emotion;
          const fill =
            l.level === "high"
              ? shadeHex(primary.color, 28)
              : l.level === "low"
                ? tintOnWhite(primary.color, 0.5)
                : primary.color;
          const ink = l.level === "low" ? "#2E2416" : "#FFFFFF";
          return (
            <FadeIn key={l.slug} delay={200 + i * 90}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${l.name}, ${intensityLabel(l.level)}`}
                accessibilityState={{ selected }}
                onPress={() => pick(l.slug)}
                className="mb-4 h-24 items-center justify-center rounded-tile web:transition-all web:duration-300 hover:scale-[1.03] active:scale-[0.98]"
                style={{
                  backgroundColor: fill,
                  borderWidth: selected ? 3 : 0,
                  borderColor: "#2E2416",
                  borderBottomWidth: selected ? 3 : 5,
                  borderBottomColor: selected ? "#2E2416" : shadeHex(fill, 30),
                }}
              >
                <Text className="font-display text-2xl font-extrabold capitalize" style={{ color: ink }}>
                  {l.name}
                </Text>
                {/* Just a hint at the ends (2026-12-15) */}
                {(i === 0 || i === levels.length - 1) && (
                  <Text className="font-body font-bold" style={{ fontSize: 11, color: ink, opacity: 0.75, marginTop: 2, letterSpacing: 1 }}>
                    {i === 0 ? "most" : "least"}
                  </Text>
                )}
              </Pressable>
            </FadeIn>
          );
        })}
      </ScrollView>
    </Scene>
  );
}
