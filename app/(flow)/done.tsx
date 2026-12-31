import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { Easing, FadeIn as FadeInView, ZoomIn } from "react-native-reanimated";

import { ChunkyButton } from "@/components/ChunkyButton";
import { FadeIn } from "@/components/FadeIn";
import { GrapeCompanion } from "@/components/GrapeCompanion";
import { SaveAccountCard } from "@/components/SaveAccountCard";
import { Scene } from "@/components/Scene";
import { currentScene } from "@/lib/scene";
import { trackHelpsOffer } from "@/lib/analytics";
import { HARD_SCORE } from "@/lib/strategies";
import { trackCelebrationSeen, trackCheckinSaved, trackPushEnabled, trackCheckinStep, trackStickerPicked, trackStickerPickShown } from "@/lib/analytics";
import {
  findPrimary,
  findSecondary,
  findTertiary,
} from "@/lib/emotions";
import { Sticker } from "@/components/Sticker";
import { StickerWonCard } from "@/components/StickerWonCard";
import { StreakCelebration } from "@/components/StreakCelebration";
import { type Celebration, setCelebration, takeCelebration } from "@/lib/celebration";
import { clearResume } from "@/lib/checkinResume";
import { finishChallenges } from "@/lib/challenges";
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
import { askForPushOnce } from "@/lib/push";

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
  // ?celebrate=1: the check-in is saved; show the celebration, don't save again.
  const { celebrate, journaled } = useLocalSearchParams<{ celebrate?: string; journaled?: string }>();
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
      // The streak celebration gives the haptic when the number ticks up.
      if (c.streakTo === c.streakFrom) haptic.win();
      trackCelebrationSeen({ new_milestones: c.earned?.specials.length ?? 0, pack_unlocked: false });
      setStreakFrom(c.streakFrom);
      setStreakTo(c.streakTo);
      setEarned(c.earned);
    }
    setState("saved");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrating]);
  const [earned, setEarned] = useState<Celebration["earned"]>(null);

  const router = useRouter();
  const draft = useReflectionStore((s) => s.draft);
  const reset = useReflectionStore((s) => s.reset);
  const user = useAuthStore((s) => s.user);
  const authInitialized = useAuthStore((s) => s.initialized);
  // Guests (no email yet) see the "Keep today's check-in" card.
  const isGuest = !!user && !user.email;

  // Most days award today's sticker automatically. A stable 5%/5% roll opens
  // either the ordinary picker or the rarer decor/missed-day picker.
  const [picking, setPicking] = useState(false);
  // After a hard check-in (Heart or Body 4 or lower), one light offer to see
  // what helps (2026-12-31). Read once, before the draft is cleared.
  const hard = useRef(
    (draft.heart_score != null && draft.heart_score <= HARD_SCORE) || (draft.body_score != null && draft.body_score <= HARD_SCORE)
  ).current;
  const [helpsClosed, setHelpsClosed] = useState(false);
  const [kept, setKept] = useState<string | null>(null);
  const [rewardMode, setRewardMode] = useState<"automatic" | "choice" | "special">("automatic");
  // Tap a choice to see it big before keeping it (2026-12-27, Gigi).
  const [peek, setPeek] = useState<number | null>(null);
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
  // Phone notifications (2026-12-21): after the first saved check-in, once the
  // celebration has had a moment, ask the phone for permission. Only once per
  // person; later visits just keep the token fresh.
  useEffect(() => {
    if (state !== "saved" || !user) return;
    const t = setTimeout(() => {
      void askForPushOnce(user.id).then((r) => {
        if (r === "asked_yes") trackPushEnabled("first_checkin");
      });
    }, 2500);
    return () => clearTimeout(t);
  }, [state, user?.id]);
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
            won: null,
          };
          // Did this check-in finish a physical sticker challenge? (2026-12-21)
          const { won } = await finishChallenges(user!.id, all);
          celebrationRef.current.earned.won = won.find((c) => c.reward !== "digital") ?? null;
        } catch {
          // Streak is a nice-to-have here; the save already worked.
        }

        // Saved: the check-in counts now, even if they leave during the journal.
        await clearResume();
        // The journal is part of the check-in (2026-12-22, Gigi): it comes
        // next, and the streak and sticker celebration comes after it.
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
  // Leave the check-in for good, with home underneath.
  const leaveTo = (path: "/stickers") => {
    handleReturnHome();
    setTimeout(() => router.push(path), 60);
  };

  const handleRetry = () => {
    setState("saving");
    setErrorMsg(null);
    submittedRef.current = false;
  };

  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, paddingVertical: 24 }}
        showsVerticalScrollIndicator={false}
      >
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
            {/* A physical sticker win is the headline (2026-12-21). */}
            {earned?.won && (
              <Animated.View entering={ZoomIn.delay(200).duration(420).easing(Easing.out(Easing.cubic))} style={{ width: "100%", alignItems: "center" }}>
                <StickerWonCard challenge={earned.won} onPress={() => router.push(`/mail?c=${earned.won?.id ?? ""}`)} />
              </Animated.View>
            )}

            {primary && !earned?.won && (
              <FadeIn delay={0} duration={650}>
                <View className="mb-5 items-center">
                  <View className="mb-3">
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

            {/* Streak ticks up with a small, quiet congrats (2026-12-20) */}
            {streakFrom !== null && streakTo !== null && (
              <FadeIn delay={200} duration={500}>
                <StreakCelebration
                  from={streakFrom}
                  to={streakTo}
                  color={primary?.color ?? scene.ink}
                  ink={scene.ink}
                  subInk={scene.subInk}
                  journaled={journaled === "1"}
                />
              </FadeIn>
            )}

            {/* What helps you: one light offer after a hard check-in (2026-12-31) */}
            {hard && !helpsClosed && !picking && (
              <FadeIn delay={500} duration={500}>
                <HelpsOffer
                  ink={scene.ink}
                  subInk={scene.subInk}
                  onOpen={() => {
                    trackHelpsOffer("open");
                    if (router.canDismiss()) router.dismissTo("/history");
                    else router.replace("/history");
                  }}
                  onClose={() => {
                    trackHelpsOffer("dismiss");
                    setHelpsClosed(true);
                  }}
                />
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
                          onPress={() => setPeek(i)}
                          accessibilityRole="button"
                          accessibilityLabel={`See ${art.name}`}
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
                <Text className="mt-3 font-body text-xs" style={{ color: scene.subInk }}>
                  Tap a sticker to see it up close.
                </Text>
                <StickerPeek
                  choices={choices}
                  index={peek}
                  setIndex={setPeek}
                  onKeep={(c) => {
                    setPeek(null);
                    keep(c);
                  }}
                />
              </Animated.View>
            )}

            {/* Sticker reveal: peels onto the page after the streak ticks */}
            {earned && !picking && (
              <Pressable
                onPress={() => leaveTo("/stickers")}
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
                  {/* Tomorrow's sticker, shown so there's something to come back for (2026-12-26; it was a locked "?"). */}
                  <Animated.View entering={FadeInView.delay(2100 + earned.specials.length * 350)} className="items-center" style={{ opacity: 0.85 }}>
                    <ArtSticker id={dailyFor(new Date(new Date().setDate(new Date().getDate() + 1))).id} size={44} />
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

            {/* What next: the sticker book, or done (the journal already came
                before this screen, 2026-12-22). Hidden while picking a sticker,
                so nobody leaves without choosing. */}
            {!picking && (
              <FadeIn delay={650} duration={500}>
                <View className="mb-6 items-center" style={{ gap: 12 }}>
                  {earned && (
                    <ChunkyButton label="Put it in my sticker book" variant="primary" onPress={() => leaveTo("/stickers")} />
                  )}
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleReturnHome}
                    className="rounded-full px-5 py-2 hover:opacity-80"
                    style={{ backgroundColor: "rgba(255,246,227,0.85)" }}
                  >
                    <Text className="font-body text-sm font-bold" style={{ color: "#6B5B44" }}>
                      Done for today
                    </Text>
                  </Pressable>
                </View>
              </FadeIn>
            )}

            {/* Guests: keep this check-in by saving an account (2026-12-21) */}
            <FadeIn delay={800} duration={500} className="w-full items-center">
              <SaveAccountCard where="done" isGuest={isGuest} />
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
      </ScrollView>
    </Scene>
  );
}

type PeekChoice = { pick: DailyPick; art: ReturnType<typeof dailyFor>; isDaysOwn: boolean; isDecor: boolean };
/** A big look at one choice, with Keep and arrows to the others (2026-12-27). */
function StickerPeek({ choices, index, setIndex, onKeep }: { choices: PeekChoice[]; index: number | null; setIndex: (i: number | null) => void; onKeep: (c: PeekChoice) => void }) {
  const c = index === null ? null : choices[index];
  const n = choices.length;
  return (
    <Modal visible={!!c} transparent animationType="fade" onRequestClose={() => setIndex(null)}>
      <Pressable onPress={() => setIndex(null)} style={{ flex: 1, backgroundColor: "rgba(30,22,14,0.55)", alignItems: "center", justifyContent: "center", padding: 20 }}>
        {c && index !== null && (
          <Pressable onPress={() => {}} style={{ width: "100%", maxWidth: 360, borderRadius: 28, backgroundColor: "#FFFAF2", padding: 20, alignItems: "center" }}>
            <View className="flex-row items-center" style={{ gap: 6 }}>
              <Pressable onPress={() => setIndex((index + n - 1) % n)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Previous sticker" style={{ padding: 8, opacity: n > 1 ? 1 : 0 }} disabled={n < 2}>
                <Text style={{ fontSize: 30, color: "#6B5B44" }}>‹</Text>
              </Pressable>
              <ArtSticker id={c.art.id} size={210} />
              <Pressable onPress={() => setIndex((index + 1) % n)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Next sticker" style={{ padding: 8, opacity: n > 1 ? 1 : 0 }} disabled={n < 2}>
                <Text style={{ fontSize: 30, color: "#6B5B44" }}>›</Text>
              </Pressable>
            </View>
            <Text className="mt-3 text-center font-display text-2xl font-medium" style={{ color: "#2E2416" }}>
              {c.art.name}
            </Text>
            {!!c.art.how && (
              <Text className="mt-1 text-center font-body text-sm" style={{ color: "#6B5B44" }}>
                {c.art.how}
              </Text>
            )}
            {n > 1 && (
              <Text className="mt-1 font-body text-xs" style={{ color: "#8A7A63" }}>
                {index + 1} of {n}
              </Text>
            )}
            <View style={{ marginTop: 16, alignSelf: "stretch", gap: 10, alignItems: "center" }}>
              <View style={{ alignSelf: "center" }}>
                <ChunkyButton label="Keep this one" variant="primary" onPress={() => onKeep(c)} />
              </View>
              <Pressable onPress={() => setIndex(null)} hitSlop={8} accessibilityRole="button">
                <Text className="font-body text-sm font-bold" style={{ color: "#6B5B44" }}>
                  Back to all {n}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}

/** One small, skippable offer after a hard check-in. */
function HelpsOffer({ ink, subInk, onOpen, onClose }: { ink: string; subInk: string; onOpen: () => void; onClose: () => void }) {
  useEffect(() => trackHelpsOffer("shown"), []);
  return (
    <View className="mb-6 w-full max-w-sm rounded-3xl px-5 py-4" style={{ backgroundColor: "rgba(255,253,246,0.85)" }}>
      <Text className="font-body text-base font-bold" style={{ color: ink }}>
        Want one small thing before you go?
      </Text>
      <Text className="mt-1 font-body text-sm leading-snug" style={{ color: subInk }}>
        Patterns has a few ideas, some from what you've written.
      </Text>
      <View className="mt-3 flex-row items-center" style={{ gap: 12 }}>
        <Pressable
          accessibilityRole="button"
          onPress={onOpen}
          className="flex-1 items-center justify-center rounded-2xl hover:opacity-90"
          style={{ minHeight: 44, backgroundColor: "#5C8C48" }}
        >
          <Text className="font-body text-sm font-bold" style={{ color: "#FFFDF6" }}>
            See what helps you
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onClose} className="justify-center px-2 hover:opacity-70" style={{ minHeight: 44 }}>
          <Text className="font-body text-sm font-semibold" style={{ color: subInk }}>
            Not now
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
