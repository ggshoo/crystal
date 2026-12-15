import { Stack, usePathname, useRouter } from "expo-router";
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GrapeCompanion } from "@/components/GrapeCompanion";
import { currentScene } from "@/lib/scene";
import { useEquippedSlugs } from "@/store/useInventoryStore";
import { useReflectionStore } from "@/store/useReflectionStore";
import { useAuthStore } from "@/store/useAuthStore";
import { saveResume, STEP_NAMES } from "@/lib/checkinResume";
import { trackCheckinPaused } from "@/lib/analytics";
import { haptic } from "@/lib/haptics";

/**
 * Stack layout for the daily reflection flow.
 * Each screen pushes onto this stack: check-in → emotion/* → done/journal.
 *
 * A small grape sits in the top-right corner of every flow screen,
 * persisting across transitions. It progressively mirrors the user's
 * emotion as they move through the flow (default → primary emotion tint
 * once picked → intensity-aware face once intensity picked).
 *
 * Exception: Done and Journal screens already show a larger, prominent
 * grape inline with their content, so the corner one hides there to
 * avoid visual redundancy.
 */
export default function FlowLayout() {
  const pathname = usePathname();
  const draft = useReflectionStore((s) => s.draft);
  const equippedSlugs = useEquippedSlugs();
  const scene = currentScene();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);

  // Keep the spot saved as you go, so leaving any way (the button below, or
  // closing the app) can be picked up from home (2026-12-11).
  const step = pathname?.replace(/\/+$/, "") ?? "";
  const hasProgress = Object.keys(draft).length > 0;
  useEffect(() => {
    if (user && hasProgress && STEP_NAMES[step]) void saveResume(user.id, step, draft);
  }, [user, step, draft, hasProgress]);

  // "Finish later": home, with everything kept. Not while editing a past
  // entry (that has its own way back) or on the saving screen.
  const canPause = !!STEP_NAMES[step] && !draft.edit_id;
  const finishLater = async () => {
    haptic.tap();
    if (user) await saveResume(user.id, step, draft);
    trackCheckinPaused(STEP_NAMES[step] ?? step);
    if (router.canDismiss()) router.dismissAll();
    router.replace("/");
    setTimeout(() => useReflectionStore.getState().pause(), 400);
  };

  // Hide corner grape on screens that already show a larger inline grape
  const hideCornerGrape =
    pathname?.endsWith("/done") || pathname?.endsWith("/journal");

  return (
    <View className="flex-1">
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: {
            backgroundColor: scene.sky[0],
          },
          animation: "fade",
          animationDuration: 700,
        }}
      />

      {canPause && (
        <Pressable
          onPress={finishLater}
          accessibilityRole="button"
          accessibilityLabel="Finish later. Go home and pick up here next time"
          hitSlop={8}
          className="absolute z-30 items-center justify-center rounded-full hover:opacity-80"
          style={{
            top: insets.top + (hideCornerGrape ? 14 : 70),
            right: 18,
            width: 36,
            height: 36,
            backgroundColor: "rgba(255,255,255,0.6)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.85)",
          }}
        >
          <Text style={{ fontSize: 16, fontWeight: "800", color: scene.subInk, lineHeight: 18 }}>✕</Text>
        </Pressable>
      )}

      {!hideCornerGrape && (
        <View
          className="absolute right-5 top-6 z-20"
          pointerEvents="none"
        >
          <GrapeCompanion
            emotionPrimary={draft.emotion_primary}
            plutchikEmotion={draft.plutchik_emotion}
            size={52}
            equipped={equippedSlugs}
          />
        </View>
      )}
    </View>
  );
}
