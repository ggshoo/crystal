import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, { Easing, FadeIn as FadeInView, ZoomIn } from "react-native-reanimated";

import { ChunkyButton } from "@/components/ChunkyButton";
import { FadeIn } from "@/components/FadeIn";
import { GrapeCompanion } from "@/components/GrapeCompanion";
import { Scene } from "@/components/Scene";
import { currentScene } from "@/lib/scene";
import { trackCelebrationSeen, trackCheckinSaved, trackCheckinStep, trackStickerPicked, trackStickerPickShown } from "@/lib/analytics";
import {
  findPrimary,
  findSecondary,
  findTertiary,
} from "@/lib/emotions";
import { Envelope } from "@/components/Envelope";
import { Sticker } from "@/components/Sticker";
import { type Celebration, setCelebration, takeCelebration } from "@/lib/celebration";
import { computeStreak, fetchAllEntries, fetchTodaysEntry } from "@/lib/history";
import { ArtSticker } from "@/components/ArtSticker";
import {
  dailyChoices,
  dailyFor,
  dailyRewardMode,
  dayId,
  earnedMilestones,
  missedPick,
  mostRecentMissedDay,
  stickerById,
  type DailyPick,
  UNLOCK_PICK,
  unlockFor,
  unlockSticker,
} from "@/lib/book";
import { allPicks, setDailyPick } from "@/lib/social";
import { supabase } from "@/lib/supabase";
import { uuid } from "@/lib/uuid";
import { useAuthStore } from "@/store/useAuthStore";
import { useEquippedSlugs } from "@/store/useInventoryStore";
import { useReflectionStore } from "@/store/useReflectionStore";
import { haptic } from "@/lib/haptics";

type SaveState = "saving" | "saved" | "error";

/**
 * Phase 5.3 — Done screen.
 *
 * Saves the in-progress reflection to Supabase (anonymous session), shows a
 * calm confirmation, and lets the user return home.
 */
export default function Done() {
  // Streak before and after this save, for the count-up (2026-11-29).
  const [streakFrom, setStreakFrom] = useState<number | null>(null);
  const [streakTo, setStreakTo] = useState<number | null>(null);
  // ?celebrate=1: shown after the journal; don't save again.
  const { celebrate } = useLocalSearchParams<{ celebrate?: string }>();
  const celebrating = celebrate === "1";
  const celebrationRef = useRef<{ from: number; to: number; earned: Celebration["earned"] }>({
    from: 0,
    to: 0,
    earned: null,
  });
  useEffect(() => {
    if (!celebrating) return;
    const c = takeCelebration();
    if (c) {
      haptic.win();
      trackCelebrationSeen({ new_milestones: c.earned?.specials.length ?? 0, pack_unlocked: false });
      setStreakFrom(c.streakFrom);
      setStreakTo(c.streakTo);
      setEarned(c.earned);
    }
    setState("saved");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrating]);
  const [earned, setEarned] = useState<{
    feeling: string;
    isNew: boolean;
    specials: string[];
    /** This check-in completed 7 days in a row: a letter is on its way. */
    mail: boolean;
  } | null>(null);
  const [streakShown, setStreakShown] = useState<number | null>(null);

  const router = useRouter();
  const draft = useReflectionStore((s) => s.draft);
  const reset = useReflectionStore((s) => s.reset);
  const user = useAuthStore((s) => s.user);
  const authInitialized = useAuthStore((s) => s.initialized);

  // Most days award today's sticker automatically. A stable 5%/5% roll opens
  // either the ordinary picker or the rarer decor/missed-day picker.
  const [picking, setPicking] = useState(false);
  const [kept, setKept] = useState<string | null>(null);
  const [rewardMode, setRewardMode] = useState<"automatic" | "choice" | "special">("automatic");
  const [choices, setChoices] = useState<{ pick: DailyPick; art: ReturnType<typeof dailyFor>; isDaysOwn: boolean; isDecor: boolean }[]>([]);
  useEffect(() => {
    if (!earned || !user) return;
    const today = new Date();
    void Promise.all([allPicks(user.id), fetchAllEntries(user.id)]).then(([picks, all]) => {
      const mode = dailyRewardMode(today, user.id);
      const p = picks[dayId(today)];
      const u = mode === "special" || p === UNLOCK_PICK ? unlockFor(all, picks, today) : null;
      setRewardMode(mode);
      if (p != null) {
        setKept(p === UNLOCK_PICK && u ? unlockSticker(today, u).id : dailyFor(today, p).id);
        setChoices([]);
        setPicking(false);
        return;
      }
      if (!earned.isNew || mode === "automatic") {
        setKept(dailyFor(today).id);
        setChoices([]);
        setPicking(false);
        return;
      }

      const ordinaryChoices = dailyChoices(today);
      const missed = mostRecentMissedDay(all, today);
      const next: { pick: DailyPick; art: ReturnType<typeof dailyFor>; isDaysOwn: boolean; isDecor: boolean }[] =
        mode === "choice"
          ? ordinaryChoices.map((pick) => ({ pick, art: dailyFor(today, pick), isDaysOwn: pick === ordinaryChoices[0], isDecor: false }))
          : [
              ...(u ? [{ pick: UNLOCK_PICK as DailyPick, art: unlockSticker(today, u), isDaysOwn: false, isDecor: true }] : []),
              ...(missed ? [{ pick: missedPick(missed), art: dailyFor(missed), isDaysOwn: false, isDecor: false }] : []),
            ];
      // If no special reward is available (for example, after all unlocks are
      // earned and there are no missed days), fall back to today's sticker.
      if (!next.length) {
        setRewardMode("automatic");
        setKept(dailyFor(today).id);
        setPicking(false);
        return;
      }
      setChoices(next);
      setPicking(true);
      trackStickerPickShown();
    });
  }, [earned, user]);
  const keep = (choice: { pick: DailyPick; art: ReturnType<typeof dailyFor>; isDaysOwn: boolean; isDecor: boolean }) => {
    if (!user) return;
    haptic.press();
    const today = new Date();
    setKept(choice.art.id);
    setPicking(false);
    trackStickerPicked({ choice_index: choices.findIndex((c) => c.pick === choice.pick), is_days_own: choice.isDaysOwn, is_decor: choice.isDecor });
    void setDailyPick(user.id, dayId(today), choice.pick);
  };
  const authError = useAuthStore((s) => s.error);

  const [state, setState] = useState<SaveState>("saving");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const equippedSlugs = useEquippedSlugs();
  const scene = currentScene();

  // Prevent double-submission if the effect re-runs (auth state arrives later)
  const [leaving, setLeaving] = useState(false);
  const submittedRef = useRef(false);

  // Guards — if any required field is missing, route the user back to start.
  // Split so we can redirect to the right step instead of always to check-in.
  const missingCheckIn =
    draft.mind_score === undefined ||
    draft.body_score === undefined ||
    draft.heart_score === undefined;
  const missingEmotionPath =
    !draft.emotion_primary ||
    !draft.emotion_secondary ||
    !draft.emotion_specific;
  const missingIntensity = !draft.plutchik_emotion;
  const incomplete = missingCheckIn || missingEmotionPath || missingIntensity;

  const primary = findPrimary(draft.emotion_primary);
  const secondary = findSecondary(
    draft.emotion_primary,
    draft.emotion_secondary
  );
  const tertiary = findTertiary(
    draft.emotion_primary,
    draft.emotion_secondary,
    draft.emotion_specific
  );

  useEffect(() => {
    if (celebrating) return; // already saved; just celebrating
    if (incomplete) return;
    if (!authInitialized) return; // wait for the session to load
    if (!user) {
      setState("error");
      setErrorMsg(
        authError ??
          "You're signed out. Sign in to save this check-in."
      );
      return;
    }
    if (submittedRef.current) return;
    submittedRef.current = true;

    void save();

    async function save() {
      try {
        // Look up the emotion_details.id by joining hierarchy
        const { data: rows, error: lookupError } = await supabase
          .from("emotion_details")
          .select(
            "id, emotion_subcategories!inner(name, emotion_categories!inner(name))"
          )
          .eq("name", draft.emotion_specific!)
          .eq("emotion_subcategories.name", draft.emotion_secondary!)
          .eq(
            "emotion_subcategories.emotion_categories.name",
            draft.emotion_primary!
          )
          .limit(1);

        if (lookupError) throw new Error(lookupError.message);
        const emotionId = rows?.[0]?.id;
        if (!emotionId) throw new Error("Emotion not found in database.");

        // Editing a past entry from History: save over that row, keep its
        // date, no celebration, then on to its journal (2026-12-09).
        if (draft.edit_id) {
          const { error: editError } = await supabase
            .from("daily_checkins")
            .update({
              mind_score: draft.mind_score!,
              body_score: draft.body_score!,
              heart_score: draft.heart_score!,
              emotion_id: emotionId,
              plutchik_emotion: draft.plutchik_emotion ?? null,
              capture_mode: "deep",
            })
            .eq("id", draft.edit_id);
          if (editError) throw new Error(editError.message);
          useReflectionStore.getState().setField("daily_checkin_id", draft.edit_id);
          router.replace("/journal");
          return;
        }

        // One reflection per day per user. If today's row already exists,
        // UPDATE it; otherwise INSERT a new one.
        const existingTodaysEntry = await fetchTodaysEntry(user!.id);

        let dailyCheckinId: string;

        if (existingTodaysEntry && !draft.another) {
          const { error: updateError } = await supabase
            .from("daily_checkins")
            .update({
              mind_score: draft.mind_score!,
              body_score: draft.body_score!,
              heart_score: draft.heart_score!,
              emotion_id: emotionId,
              plutchik_emotion: draft.plutchik_emotion ?? null,
              occurred_at: new Date().toISOString(),
            })
            .eq("id", existingTodaysEntry.id);
          if (updateError) throw new Error(updateError.message);
          dailyCheckinId = existingTodaysEntry.id;
        } else {
          const { data: inserted, error: insertError } = await supabase
            .from("daily_checkins")
            .insert({
              user_id: user!.id,
              mind_score: draft.mind_score!,
              body_score: draft.body_score!,
              heart_score: draft.heart_score!,
              emotion_id: emotionId,
              plutchik_emotion: draft.plutchik_emotion ?? null,
              client_uuid: uuid(),
            })
            .select()
            .single();
          if (insertError) throw new Error(insertError.message);
          if (!inserted) throw new Error("Insert returned no row.");
          dailyCheckinId = inserted.id;
        }

        // Store the row id so the Journal screen can link a journal_entries
        // row back to this check-in.
        useReflectionStore
          .getState()
          .setField("daily_checkin_id", dailyCheckinId);

        // Fire analytics after successful save (fire-and-forget)
        trackCheckinSaved({
          capture_mode: "deep",
          is_edit: !!existingTodaysEntry && !draft.another,
          another: !!draft.another,
        });
        trackCheckinStep("saved", { edit: !!draft.edit_id });

        try {
          const all = await fetchAllEntries(user!.id);
          const after = computeStreak(all);
          // A first save today adds a day; editing today's entry doesn't.
          celebrationRef.current.from = existingTodaysEntry ? after : Math.max(0, after - 1);
          celebrationRef.current.to = after;
          // Stickers earned by this check-in: today's feeling sticker (new
          // only on the day's first save) plus any special it unlocked.
          const today = new Date().toDateString();
          const withoutToday = all.filter((e) => new Date(e.occurred_at).toDateString() !== today);
          // Today's daily sticker (never tied to the feeling) plus milestones reached today.
          const had = new Set(earnedMilestones(withoutToday).map((m) => m.id));
          const specials = earnedMilestones(all)
            .map((m) => m.id)
            .filter((id) => !had.has(id));
          celebrationRef.current.earned = {
            feeling: dailyFor(new Date()).id,
            isNew: !existingTodaysEntry,
            specials,
            // Physical stickers come from challenges now; claims show on home.
            mail: false,
          };
        } catch {
          // Streak is a nice-to-have here; the save already worked.
        }

        // Straight to journaling (2026-12-03); the celebration waits for
        // after the journal. Read the values from the setters' latest call.
        setCelebration({
          streakFrom: celebrationRef.current.from,
          streakTo: celebrationRef.current.to,
          earned: celebrationRef.current.earned,
        });
        router.replace("/journal");
      } catch (e) {
        setState("error");
        setErrorMsg(e instanceof Error ? e.message : String(e));
        submittedRef.current = false; // allow retry
      }
    }
  }, [incomplete, authInitialized, user, authError, draft]);

  // While heading home, the draft gets cleared; don't let that bounce us
  // back into the check-in (that race left a blank screen).
  if (!leaving && !celebrating) {
    if (missingCheckIn) return <Redirect href="/check-in" />;
    if (missingEmotionPath) return <Redirect href="/emotion/primary" />;
    if (missingIntensity) return <Redirect href="/emotion/intensity" />;
  }

  const handleReturnHome = () => {
    setLeaving(true);
    if (router.canDismiss()) router.dismissAll();
    router.replace("/");
    setTimeout(reset, 400);
  };

  const handleRetry = () => {
    setState("saving");
    setErrorMsg(null);
    submittedRef.current = false;
  };

  // Show yesterday's number, then tick up to today's.
  useEffect(() => {
    if (state !== "saved" || streakFrom === null || streakTo === null) return;
    setStreakShown(streakFrom);
    if (streakTo === streakFrom) return;
    const t = setTimeout(() => setStreakShown(streakTo), 900);
    return () => clearTimeout(t);
  }, [state, streakFrom, streakTo]);

  return (
    <Scene edges={["top", "bottom"]}>
      <View className="flex-1 items-center justify-center px-8">
        {state === "saving" && (
          <>
            <ActivityIndicator size="large" color={primary?.color ?? "#E97451"} />
            <Text
              className="mt-6 font-body text-base font-semibold"
              style={{ color: scene.subInk }}
            >
              Saving…
            </Text>
          </>
        )}

        {state === "saved" && (
          <>
            {primary && (
              <FadeIn delay={0} duration={650}>
                <View className="mb-10 items-center">
                  <View className="mb-6">
                    <GrapeCompanion
                      emotionPrimary={primary.slug}
                      plutchikEmotion={draft.plutchik_emotion ?? undefined}
                      size={96}
                      equipped={equippedSlugs}
                    />
                  </View>
                  <Text
                    className="font-display text-4xl font-medium capitalize"
                    style={{ color: scene.ink }}
                  >
                    {tertiary?.name}
                  </Text>
                </View>
              </FadeIn>
            )}

            {/* Streak ticks up: yesterday's number, then today's */}
            {streakShown !== null && (
              <FadeIn delay={200} duration={500}>
                <View
                  className="mb-6 items-center"
                  accessible
                  accessibilityLabel={`${streakTo} day streak`}
                >
                  <Animated.Text
                    key={streakShown}
                    entering={
                      streakShown === streakTo && streakTo !== streakFrom
                        ? ZoomIn.duration(420).easing(Easing.out(Easing.cubic))
                        : undefined
                    }
                    className="font-display font-extrabold"
                    style={{
                      color:
                        streakShown === streakTo && streakTo !== streakFrom
                          ? primary?.color ?? scene.ink
                          : scene.ink,
                      fontSize: 64,
                      lineHeight: 70,
                    }}
                  >
                    {streakShown}
                  </Animated.Text>
                  <Text
                    className="font-body text-xs font-semibold uppercase tracking-widest"
                    style={{ color: scene.subInk }}
                  >
                    day streak
                  </Text>
                </View>
              </FadeIn>
            )}

            {/* A rare choice reward */}
            {earned && picking && (
              <Animated.View entering={FadeInView.delay(900).duration(400)} className="mb-8 items-center">
                <Text className="font-display text-2xl font-medium" style={{ color: scene.ink }}>
                  {rewardMode === "special" ? "Choose one reward" : "Pick today's sticker"}
                </Text>
                <Text className="mt-1 max-w-xs text-center font-body text-xs" style={{ color: scene.subInk }}>
                  {rewardMode === "special" ? "Choose a decor piece or a sticker from a day you missed." : "Some check-in days let you choose; most award today's sticker automatically."}
                </Text>
                <View className="mb-4" />
                <View className="flex-row" style={{ gap: 10 }}>
                  {choices.map((choice, i) => {
                    const art = choice.art;
                    return (
                      <Animated.View key={String(choice.pick)} entering={ZoomIn.delay(1100 + i * 180).duration(380).easing(Easing.out(Easing.cubic))}>
                        <Pressable
                          onPress={() => keep(choice)}
                          accessibilityRole="button"
                          accessibilityLabel={`Keep ${art.name}`}
                          className="items-center rounded-3xl px-3 pb-3 pt-4 hover:scale-105"
                          style={{ width: 104, backgroundColor: "rgba(255,250,242,0.9)" }}
                        >
                          <ArtSticker id={art.id} size={64} />
                          <Text numberOfLines={1} className="mt-2 font-body text-xs font-bold" style={{ color: "#2E2416" }}>
                            {art.name}
                          </Text>
                        </Pressable>
                      </Animated.View>
                    );
                  })}
                </View>
              </Animated.View>
            )}

            {/* Sticker reveal: peels onto the page after the streak ticks */}
            {earned && !picking && (
              <Pressable
                onPress={() => router.push("/stickers")}
                accessibilityRole="button"
                accessibilityLabel="Open sticker book"
                className="mb-8 items-center"
              >
                <View className="flex-row items-end gap-4">
                  {[...earned.specials, kept ?? earned.feeling].map((k, i) => (
                    <Animated.View
                      key={k}
                      entering={ZoomIn.delay(1400 + i * 350).duration(420).easing(Easing.out(Easing.cubic))}
                    >
                      {/* tilt on an inner view so it doesn't fight the zoom */}
                      <View style={{ transform: [{ rotate: i % 2 ? "6deg" : "-8deg" }] }}>
                        <ArtSticker id={k} size={i === earned.specials.length ? 76 : 64} />
                      </View>
                    </Animated.View>
                  ))}
                  {/* tomorrow's, still a mystery */}
                  <Animated.View entering={FadeInView.delay(2100 + earned.specials.length * 350)} className="items-center">
                    <Sticker kind="checkin" size={44} locked />
                    <Text className="font-body text-[10px] font-semibold" style={{ color: scene.subInk }}>
                      tomorrow
                    </Text>
                  </Animated.View>
                </View>
                <Animated.Text
                  entering={FadeInView.delay(1800 + earned.specials.length * 350)}
                  className="mt-2 font-body text-xs font-semibold"
                  style={{ color: scene.subInk }}
                >
                  {earned.specials.length
                    ? `New: ${earned.specials.map((k) => stickerById(k)?.name).join(", ")}`
                    : earned.isNew
                      ? "+1 sticker"
                      : "Today's sticker"}
                </Animated.Text>
              </Pressable>
            )}

            {earned?.mail && (
              <Animated.View entering={FadeInView.delay(2600)} className="mb-8">
                <Pressable
                  onPress={() => router.push("/mail")}
                  accessibilityRole="button"
                  className="flex-row items-center gap-3 rounded-full px-4 py-2 hover:scale-105"
                  style={{ backgroundColor: "rgba(255,255,255,0.55)" }}
                >
                  <Envelope size={34} />
                  <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                    7 days in a row. You've got mail!
                  </Text>
                </Pressable>
              </Animated.View>
            )}

            <FadeIn delay={650} duration={500}>
              <View className="mb-4" style={celebrating ? { display: "none" } : undefined}>
                <ChunkyButton
                  label="Continue to journal"
                  variant="primary"
                  onPress={() => router.push("/journal")}
                />
              </View>
            </FadeIn>

            <FadeIn delay={800} duration={500}>
              <Pressable
                accessibilityRole="button"
                className="px-4 py-2 web:transition-all web:duration-300 hover:opacity-70"
                onPress={handleReturnHome}
              >
                <Text
                  className="font-body text-sm font-bold underline"
                  style={{ color: scene.subInk }}
                >
                  Return home
                </Text>
              </Pressable>
            </FadeIn>
          </>
        )}

        {state === "error" && (
          <>
            <Text
              className="mb-3 font-display text-3xl font-extrabold tracking-tight"
              style={{ color: scene.ink }}
            >
              Couldn't save.
            </Text>
            <Text
              className="mb-10 text-center font-body text-sm font-semibold leading-relaxed"
              style={{ color: scene.subInk }}
            >
              {errorMsg}
            </Text>
            <View className="mb-4">
              <ChunkyButton label="Try again" variant="primary" onPress={handleRetry} />
            </View>
            <Pressable
              accessibilityRole="button"
              className="px-4 py-2"
              onPress={handleReturnHome}
            >
              <Text
                className="font-body text-sm font-bold underline"
                style={{ color: scene.subInk }}
              >
                Go home without saving
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </Scene>
  );
}
