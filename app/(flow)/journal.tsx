import { Redirect, useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import { ChunkyButton } from "@/components/ChunkyButton";
import { FadeIn } from "@/components/FadeIn";
import { GrapeCompanion } from "@/components/GrapeCompanion";
import { JournalIntro, type IntroScene } from "@/components/JournalIntro";
import { Scene } from "@/components/Scene";
import { currentScene } from "@/lib/scene";
import { trackJournalSaved } from "@/lib/analytics";
import { findPrimary, findSecondary, findTertiary } from "@/lib/emotions";
import { fetchTodaysEntry } from "@/lib/history";
import { getPlutchikLadder } from "@/lib/plutchik";
import { getPlutchikContent } from "@/lib/plutchikContent";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import { useEquippedSlugs } from "@/store/useInventoryStore";
import { useReflectionStore } from "@/store/useReflectionStore";

type SaveState = "editing" | "saving" | "saved" | "error";

/**
 * Journal screen — extends a saved reflection with deeper written prompts.
 *
 * Top: overview of the just-saved reflection (scores + emotion path).
 * Middle: educational content for the Plutchik primary (boxed, read-only).
 * Bottom: 6 optional prompts the user can fill in.
 *
 * On save: inserts a row into journal_entries linked to the daily_checkins
 * row that was just created on the Done screen.
 */
export default function JournalScreen() {
  const router = useRouter();
  const draft = useReflectionStore((s) => s.draft);
  const setField = useReflectionStore((s) => s.setField);
  const reset = useReflectionStore((s) => s.reset);
  const user = useAuthStore((s) => s.user);

  const [state, setState] = useState<SaveState>("editing");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resumeChecked, setResumeChecked] = useState(false);
  // The short intro "movie" plays once per visit, then the journal shows.
  const [introDone, setIntroDone] = useState(false);
  const equippedSlugs = useEquippedSlugs();
  const scene = currentScene();

  // If the user lands here in a fresh session (draft is empty) but has
  // already completed today's check-in, hydrate the draft from Supabase
  // so the journal can be completed (or edited) without redoing the flow.
  useEffect(() => {
    if (draft.daily_checkin_id) {
      setResumeChecked(true);
      return;
    }
    if (!user) return;
    let cancelled = false;
    (async () => {
      const entry = await fetchTodaysEntry(user.id);
      if (cancelled) return;
      if (entry) {
        setField("daily_checkin_id", entry.id);
        setField("mind_score", entry.mind_score ?? undefined);
        setField("body_score", entry.body_score ?? undefined);
        setField("heart_score", entry.heart_score ?? undefined);
        if (entry.emotion) {
          setField(
            "emotion_primary",
            entry.emotion.primary_name.toLowerCase()
          );
          setField(
            "emotion_secondary",
            entry.emotion.secondary_name.toLowerCase()
          );
          setField(
            "emotion_specific",
            entry.emotion.specific_name.toLowerCase()
          );
        }
        if (entry.plutchik_emotion) {
          setField("plutchik_emotion", entry.plutchik_emotion);
        }
        // Pre-fill journal answers if they already exist (edit mode)
        if (entry.journal) {
          if (entry.journal.reflection != null)
            setField("journal_reflection", entry.journal.reflection);
          if (entry.journal.why_feeling != null)
            setField("journal_why_feeling", entry.journal.why_feeling);
          if (entry.journal.body_sensations != null)
            setField("journal_body_sensations", entry.journal.body_sensations);
          if (entry.journal.what_is_hard != null)
            setField("journal_what_is_hard", entry.journal.what_is_hard);
          if (entry.journal.what_is_life_giving != null)
            setField(
              "journal_what_is_life_giving",
              entry.journal.what_is_life_giving
            );
          if (entry.journal.what_do_you_need != null)
            setField("journal_what_do_you_need", entry.journal.what_do_you_need);
        }
      }
      setResumeChecked(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [draft.daily_checkin_id, user, setField]);

  // Wait for the hydration attempt before deciding to redirect
  if (!resumeChecked && !draft.daily_checkin_id) return null;
  if (resumeChecked && !draft.daily_checkin_id) return <Redirect href="/" />;

  const primary = findPrimary(draft.emotion_primary);
  const secondary = findSecondary(draft.emotion_primary, draft.emotion_secondary);
  const tertiary = findTertiary(
    draft.emotion_primary,
    draft.emotion_secondary,
    draft.emotion_specific
  );

  // Pull educational content keyed off the SPECIFIC intensity word the user
  // picked (e.g. "grief"), not the parent Plutchik primary. Falls back to
  // the primary's content if the intensity slug doesn't have its own entry.
  const ladder =
    primary && secondary
      ? getPlutchikLadder(primary.slug, secondary.slug)
      : null;
  const content =
    getPlutchikContent(draft.plutchik_emotion) ??
    getPlutchikContent(ladder?.primary);
  // The label shown in "About X" — the specific intensity word the user
  // chose, falling back to the ladder's primary name.
  const aboutLabel = draft.plutchik_emotion ?? ladder?.primary ?? "";
  const themeColor = primary?.color ?? "#E97451";

  const handleSave = async () => {
    if (!user) {
      setState("error");
      setErrorMsg("Not signed in.");
      return;
    }
    setState("saving");
    setErrorMsg(null);

    const payload = {
      daily_checkin_id: draft.daily_checkin_id!,
      user_id: user.id,
      reflection: draft.journal_reflection ?? null,
      why_feeling: draft.journal_why_feeling ?? null,
      body_sensations: draft.journal_body_sensations ?? null,
      what_is_hard: draft.journal_what_is_hard ?? null,
      what_is_life_giving: draft.journal_what_is_life_giving ?? null,
      what_do_you_need: draft.journal_what_do_you_need ?? null,
    };

    // One journal per daily_checkin. If a row already exists, update it
    // (so the user can edit their journal entry); otherwise insert.
    const { data: existing } = await supabase
      .from("journal_entries")
      .select("id")
      .eq("daily_checkin_id", draft.daily_checkin_id!)
      .maybeSingle();

    const { error } = existing
      ? await supabase
          .from("journal_entries")
          .update(payload)
          .eq("id", existing.id)
      : await supabase.from("journal_entries").insert(payload);

    if (error) {
      setState("error");
      setErrorMsg(error.message);
      return;
    }

    // Fire analytics — count how many of the 6 prompts have content, so the
    // PostHog dashboard can compute journal-completion-rate cohorts.
    const filledFieldCount = [
      payload.reflection,
      payload.why_feeling,
      payload.body_sensations,
      payload.what_is_hard,
      payload.what_is_life_giving,
      payload.what_do_you_need,
    ].filter((v) => typeof v === "string" && v.trim().length > 0).length;
    trackJournalSaved({
      filled_field_count: filledFieldCount,
      has_content: filledFieldCount > 0,
      is_edit: !!existing,
    });

    setState("saved");
  };

  const handleReturnHome = () => {
    reset();
    router.replace("/");
  };

  // ── Saved confirmation ──────────────────────────────────────────────────
  if (state === "saved") {
    return (
      <Scene edges={["top", "bottom"]}>
        <View className="flex-1 items-center justify-center px-8">
          <FadeIn delay={0} duration={650}>
            <Text
              className="mb-3 text-center font-display text-4xl font-extrabold tracking-tight"
              style={{ color: scene.ink }}
            >
              Journal saved.
            </Text>
          </FadeIn>
          <FadeIn delay={250} duration={650}>
            <Text
              className="mb-16 max-w-sm text-center font-body text-base font-semibold leading-relaxed"
              style={{ color: scene.subInk }}
            >
              See you tomorrow.
            </Text>
          </FadeIn>
          <FadeIn delay={500} duration={500}>
            <ChunkyButton
              label="Return home"
              variant="primary"
              onPress={handleReturnHome}
            />
          </FadeIn>
        </View>
      </Scene>
    );
  }

  // ── Intro movie (2026-11-29) ─────────────────────────────────────────────
  // Happy, Content, Free → Joy, then one screen each for similar words,
  // sensations, what it tells you and how it helps. Then the journal.
  if (!introDone && primary) {
    const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
    const bold = (w: string) => (
      <Text className="font-extrabold" style={{ color: scene.ink }}>
        {w}
      </Text>
    );
    const line = (children: ReactNode, big = false) => (
      <Text
        className={`text-center font-display ${big ? "text-5xl font-extrabold" : "text-3xl font-semibold"} leading-snug`}
        style={{ color: big ? scene.ink : scene.subInk }}
      >
        {children}
      </Text>
    );
    const word = (w: string) => (
      <Text
        className="font-display text-4xl font-extrabold"
        style={{ color: scene.ink }}
      >
        {w}
      </Text>
    );
    const feeling = aboutLabel ? cap(aboutLabel) : null;
    const path = [primary.name, secondary?.name, tertiary?.name].filter(
      Boolean
    ) as string[];

    const scenes: IntroScene[] = [
      {
        inline: true,
        beats: [
          ...path.map((w, i) => ({
            node: word(i < path.length - 1 || feeling ? `${w},` : w),
          })),
          ...(feeling
            ? [
                {
                  pause: 400,
                  node: (
                    <Text
                      className="font-display text-5xl font-extrabold"
                      style={{ color: themeColor }}
                    >
                      → {feeling}
                    </Text>
                  ),
                },
              ]
            : []),
        ],
      },
    ];
    // Drop the comma after the last path word when an arrow follows.
    if (feeling && scenes[0].beats.length > 1) {
      const last = path.length - 1;
      scenes[0].beats[last] = { node: word(path[last]) };
    }

    if (content && feeling) {
      const sens = content.sensations.replace(/&/g, "and").toLowerCase();
      scenes.push(
        {
          beats: [
            {
              node: line(
                <>
                  Similar words are{" "}
                  {content.similar_words.map((w, i) => (
                    <Text key={w}>
                      {i > 0 ? ", " : ""}
                      {bold(w)}
                    </Text>
                  ))}
                </>
              ),
            },
          ],
        },
        {
          beats: [
            { node: line(<>Sensations you would feel are {bold(sens)}</>) },
          ],
        },
        {
          beats: [
            { node: line(<>What could {bold(feeling.toLowerCase())} tell you?</>) },
            { pause: 500, node: <View className="mt-6">{line(content.what_it_tells_you, true)}</View> },
          ],
        },
        {
          beats: [
            { node: line(<>How does {bold(feeling.toLowerCase())} help you?</>) },
            { pause: 500, node: <View className="mt-6">{line(content.how_it_helps_you, true)}</View> },
          ],
        }
      );
    }

    return (
      <Scene edges={["top", "bottom"]}>
        <JournalIntro scenes={scenes} onDone={() => setIntroDone(true)} />
      </Scene>
    );
  }

  // ── Main journaling view ────────────────────────────────────────────────
  return (
    <Scene edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingTop: 32,
            paddingBottom: 80,
          }}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Overview card with grape ── */}
          <FadeIn delay={0}>
            <View className="mb-5 flex-row items-start">
              {/* Grape mirrors the chosen emotion. Only renders when the
                  user has actually picked an emotion (primary exists). */}
              {primary && (
                <View className="mr-4 mt-1">
                  <GrapeCompanion
                    emotionPrimary={primary.slug}
                    plutchikEmotion={draft.plutchik_emotion ?? undefined}
                    size={64}
                    equipped={equippedSlugs}
                  />
                </View>
              )}
              <View
                className="flex-1 rounded-tile bg-surface dark:bg-surface-dark p-5"
                style={{
                  shadowColor: "#2D2520",
                  shadowOpacity: 0.04,
                  shadowRadius: 16,
                  shadowOffset: { width: 0, height: 4 },
                }}
              >
                <Text className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted dark:text-muted-dark">
                  Today's reflection
                </Text>
              <View className="mb-3 flex-row gap-5">
                <Text className="text-sm text-ink dark:text-ink-dark">
                  <Text className="font-semibold">Mind</Text> {draft.mind_score}
                </Text>
                <Text className="text-sm text-ink dark:text-ink-dark">
                  <Text className="font-semibold">Body</Text> {draft.body_score}
                </Text>
                <Text className="text-sm text-ink dark:text-ink-dark">
                  <Text className="font-semibold">Heart</Text> {draft.heart_score}
                </Text>
              </View>
              <View className="flex-row items-center">
                <View
                  className="mr-2 h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: themeColor }}
                />
                <Text className="text-sm capitalize text-muted dark:text-muted-dark">
                  {primary?.name} → {secondary?.name} →{" "}
                  <Text className="font-bold text-ink dark:text-ink-dark">{tertiary?.name}</Text>
                  {draft.plutchik_emotion && (
                    <>
                      <Text className="text-muted dark:text-muted-dark">; </Text>
                      <Text className="font-bold text-ink dark:text-ink-dark">
                        {draft.plutchik_emotion}
                      </Text>
                    </>
                  )}
                </Text>
              </View>
            </View>
          </View>
          </FadeIn>


          {/* ── Header ── */}
          <FadeIn delay={240}>
            <Text
              className="mb-3 font-display text-3xl font-extrabold tracking-tight"
              style={{ color: scene.ink }}
            >
              Reflect on it
            </Text>
          </FadeIn>
                    {/* ── Prompt 1: reflection — dynamic follow-up from "What does it tell you" ── */}
          <Prompt
            delay={400}
            label="What's coming up?"
            hint={content?.reflection_prompt ?? "A sentence or two on what you're noticing."}
            value={draft.journal_reflection}
            onChange={(v) => setField("journal_reflection", v)}
          />

          {/* ── Prompt 2: why — dynamic follow-up from "How does it help you" ── */}
          <Prompt
            delay={480}
            label="Why are you feeling this way?"
            hint={content?.why_prompt ?? "What's contributing to this?"}
            value={draft.journal_why_feeling}
            onChange={(v) => setField("journal_why_feeling", v)}
          />

          {/* ── Prompt 3: body sensations (personal) ── */}
          <Prompt
            delay={560}
            label="How are you experiencing this in your body?"
            hint="Your own sensations — not the list above."
            value={draft.journal_body_sensations}
            onChange={(v) => setField("journal_body_sensations", v)}
          />

          {/* ── Three deeper prompts ── */}
          <Prompt
            delay={640}
            label="What is hard right now?"
            value={draft.journal_what_is_hard}
            onChange={(v) => setField("journal_what_is_hard", v)}
          />

          <Prompt
            delay={720}
            label="What is life-giving right now?"
            value={draft.journal_what_is_life_giving}
            onChange={(v) => setField("journal_what_is_life_giving", v)}
          />

          <Prompt
            delay={800}
            label="What can you do, in your control, to provide what you need right now?"
            value={draft.journal_what_do_you_need}
            onChange={(v) => setField("journal_what_do_you_need", v)}
          />

          {/* ── Save + return ── */}
          <FadeIn delay={920}>
            <View className="mt-4">
              <ChunkyButton
                label="Save journal"
                variant="primary"
                full
                loading={state === "saving"}
                onPress={handleSave}
              />
            </View>

            {state === "error" && (
              <Text
                className="mt-3 text-center font-body text-xs font-semibold"
                style={{ color: scene.subInk }}
              >
                {errorMsg}
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              onPress={handleReturnHome}
              className="mt-3 items-center px-4 py-2"
            >
              <Text
                className="font-body text-sm font-bold underline"
                style={{ color: scene.subInk }}
              >
                Skip
              </Text>
            </Pressable>
          </FadeIn>
        </ScrollView>
      </KeyboardAvoidingView>
    </Scene>
  );
}

// ── Reusable prompt block ─────────────────────────────────────────────────
// One question per prompt. When a dynamic follow-up (`hint`) exists it's the
// question; otherwise the base `label` is. We deliberately DON'T show both —
// a single, clear bolded question keeps the screen calm and uncluttered.
function Prompt({
  delay,
  label,
  hint,
  value,
  onChange,
}: {
  delay: number;
  label: string;
  hint?: string;
  value?: string;
  onChange: (v: string) => void;
}) {
  const scene = currentScene();
  const question = hint ?? label;
  return (
    <FadeIn delay={delay}>
      <View className="mb-6">
        <Text
          className="mb-3 font-display text-lg font-bold"
          style={{ color: scene.ink }}
        >
          {question}
        </Text>
        <TextInput
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          placeholder="Write here..."
          placeholderTextColor="#9A8B76"
          value={value ?? ""}
          onChangeText={onChange}
          className="min-h-[80px] rounded-tile bg-surface dark:bg-surface-dark px-4 py-3 text-base leading-relaxed text-ink dark:text-ink-dark"
          style={{
            shadowColor: "#2D2520",
            shadowOpacity: 0.03,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 2 },
          }}
        />
      </View>
    </FadeIn>
  );
}
