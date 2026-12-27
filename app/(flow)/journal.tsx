import { Redirect, useRouter } from "expo-router";
import { PHONE_LAYOUT } from "@/lib/phoneLayout";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { hasCelebration } from "@/lib/celebration";
import { useEffect, useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { ChunkyButton } from "@/components/ChunkyButton";
import { FadeIn } from "@/components/FadeIn";
import { GlassButton, GlassCard, glassSurface } from "@/components/Glass";
import { GrapeCompanion } from "@/components/GrapeCompanion";
import { JournalIntro, type IntroScene } from "@/components/JournalIntro";
import { Scene } from "@/components/Scene";
import { currentScene } from "@/lib/scene";
import { trackCheckinStep, trackJournalSaved } from "@/lib/analytics";
import { findPrimary, findSecondary, findTertiary } from "@/lib/emotions";
import { fetchTodaysEntry } from "@/lib/history";
import { getPlutchikLadder } from "@/lib/plutchik";
import { getPlutchikContent } from "@/lib/plutchikContent";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import { useEquippedSlugs } from "@/store/useInventoryStore";
import { clearResume } from "@/lib/checkinResume";
import { useReflectionStore } from "@/store/useReflectionStore";
import { haptic } from "@/lib/haptics";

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
  // Phone: which question is showing.
  const [step, setStep] = useState(0);
  // Set while heading home: the draft is cleared on the way out, and that
  // must not trigger the "no check-in" redirect too (two navigations at once
  // left a blank white screen).
  const [leaving, setLeaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resumeChecked, setResumeChecked] = useState(false);
  // The short intro "movie" plays once per visit, then the journal shows.
  const [introDone, setIntroDone] = useState(false);
  // The intro "movie" plays once per check-in. Coming back to edit or
  // continue today's journal goes straight to the writing (2026-12-02).
  const [introChecked, setIntroChecked] = useState(false);
  const introKey = draft.daily_checkin_id
    ? `crystal.journalIntroSeen.${draft.daily_checkin_id}`
    : null;
  useEffect(() => {
    if (!introKey) return;
    let cancelled = false;
    AsyncStorage.getItem(introKey)
      .then((v) => {
        if (!cancelled && v) setIntroDone(true);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIntroChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [introKey]);
  const finishIntro = () => {
    setIntroDone(true);
    if (introKey) void AsyncStorage.setItem(introKey, "1").catch(() => {});
  };
  const equippedSlugs = useEquippedSlugs();
  const scene = currentScene();
  const { width } = useWindowDimensions();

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
  if (!leaving && !resumeChecked && !draft.daily_checkin_id) return null;
  if (!leaving && resumeChecked && !draft.daily_checkin_id) return <Redirect href="/" />;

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
    haptic.save();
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

    // Journal saved: nothing left to pick up later.
    void clearResume();

    // Edited from History: straight back there.
    if (draft.edit_id) {
      setLeaving(true);
      router.dismissTo("/history");
      setTimeout(reset, 400);
      return;
    }
    // Fresh check-in: the streak and sticker celebration comes now.
    if (hasCelebration()) router.replace(`/done?celebrate=1&journaled=${filledFieldCount > 0 ? 1 : 0}`);
    else setState("saved");
  };

  const handleReturnHome = () => {
    setLeaving(true);
    if (router.canDismiss()) router.dismissAll();
    router.replace("/");
    setTimeout(reset, 400);
  };

  // ── Saved confirmation ──────────────────────────────────────────────────
  if (state === "saved") {
    return (
      <Scene edges={["top", "bottom"]}>
        <View className="flex-1 items-center justify-center px-6">
          <FadeIn duration={650} noSpring>
            <GlassCard style={{ width: Math.min(420, width - 48), alignItems: "center" }}>
              <Text
                className="text-center font-display text-4xl font-medium leading-snug"
                style={{ color: scene.ink }}
              >
                Journal saved.
              </Text>
              <Text
                className="mt-3 max-w-xs text-center font-body text-sm font-semibold leading-relaxed"
                style={{ color: scene.subInk }}
              >
                See you tomorrow.
              </Text>
              <View className="mt-9">
                <GlassButton label="Return home" onPress={handleReturnHome} />
              </View>
            </GlassCard>
          </FadeIn>
        </View>
      </Scene>
    );
  }

  // ── Intro movie (2026-11-29) ─────────────────────────────────────────────
  // The outcome and similar words share the first screen, followed by
  // sensations, what the emotion tells you and how it helps.
  // Wait for the "already seen it" check so the intro doesn't flash.
  if (!introChecked && introKey) return null;

  if (!introDone && primary) {
    const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
    const bold = (w: string) => (
      <Text className="font-body font-extrabold" style={{ color: scene.ink }}>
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
        className="font-display text-4xl font-medium"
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
        followUp: content && feeling && content.similar_words.length > 0
          ? line(
              <>
                Similar words are{" "}
                {content.similar_words.map((w, i) => (
                  <Text key={w}>
                    {i > 0 ? ", " : ""}
                    {bold(w)}
                  </Text>
                ))}
              </>
            )
          : undefined,
        beats: [
          ...path.map((w, i) => ({
            node: word(i < path.length - 1 ? `${w},` : w),
          })),
          ...(feeling
            ? [
                {
                  node: (
                    <Text
                      className="font-display text-5xl font-medium"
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
    if (content && feeling) {
      const sens = content.sensations.replace(/&/g, "and").toLowerCase();
      scenes.push(
        {
          beats: [
            {
              node: line(
                <>
                  Sensations you would{" "}
                  <Text className="font-extrabold" style={{ color: themeColor }}>
                    feel
                  </Text>{" "}
                  are {bold(sens)}
                </>
              ),
            },
          ],
        },
        {
          beats: [
            {
              node: line(
                <>
                  What could {bold(feeling.toLowerCase())}{" "}
                  <Text className="font-extrabold" style={{ color: themeColor }}>
                    tell
                  </Text>{" "}
                  you?
                </>
              ),
            },
            { pause: 500, node: <View className="mt-6">{line(content.what_it_tells_you, true)}</View> },
          ],
        },
        {
          beats: [
            {
              node: line(
                <>
                  How does {bold(feeling.toLowerCase())}{" "}
                  <Text className="font-extrabold" style={{ color: themeColor }}>
                    help
                  </Text>{" "}
                  you?
                </>
              ),
            },
            { pause: 500, node: <View className="mt-6">{line(content.how_it_helps_you, true)}</View> },
          ],
        }
      );
    }

    return (
      <Scene edges={["top", "bottom"]}>
        <JournalIntro scenes={scenes} onDone={finishIntro} />
      </Scene>
    );
  }

  // ── Phone: one question per screen (2026-12-09) ─────────────────────────
  if (IS_PHONE) {
    const qs: { key: JournalKey; text: string }[] = [
      { key: "journal_reflection", text: content?.reflection_prompt ?? "What's coming up?" },
      ...(!content || content.why_prompt
        ? [{ key: "journal_why_feeling" as JournalKey, text: content?.why_prompt ?? "Why are you feeling this way?" }]
        : []),
      { key: "journal_what_is_hard", text: "Are you struggling with anything?" },
      { key: "journal_what_is_life_giving", text: "What is life-giving?" },
      { key: "journal_what_do_you_need", text: "What can you do, in your control, to provide what you need?" },
    ];
    const i = Math.min(step, qs.length - 1);
    const q = qs[i];
    const last = i === qs.length - 1;
    const next = () => {
      haptic.press();
      trackCheckinStep(`journal_${i + 1}`, { skipped: !(draft[q.key] ?? "").trim() });
      if (last) void handleSave();
      else setStep(i + 1);
    };
    return (
      <Scene edges={["top", "bottom"]}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <View style={{ flex: 1, paddingHorizontal: 22, paddingTop: 12 }}>
            <View className="flex-row items-center justify-between">
              <Pressable
                hitSlop={10}
                onPress={() => (i === 0 ? router.back() : setStep(i - 1))}
                accessibilityRole="button"
                accessibilityLabel="Back"
              >
                <Text className="font-body text-base font-bold" style={{ color: scene.subInk }}>
                  ‹ Back
                </Text>
              </Pressable>
              <View className="flex-row" style={{ gap: 6 }}>
                {qs.map((x, k) => (
                  <View
                    key={x.key}
                    style={{ width: k === i ? 18 : 8, height: 8, borderRadius: 4, backgroundColor: k <= i ? themeColor : "rgba(255,255,255,0.6)" }}
                  />
                ))}
              </View>
              <Pressable hitSlop={10} onPress={next} accessibilityRole="button" accessibilityLabel="Skip this question" style={draft.edit_id ? undefined : { marginRight: 44 }}>
                <Text className="font-body text-base font-bold" style={{ color: scene.subInk }}>
                  Skip
                </Text>
              </Pressable>
            </View>

            {i === 0 && (primary || aboutLabel) && (
              <Text className="mt-5 font-body text-sm font-semibold" style={{ color: scene.subInk }}>
                {[primary?.name, secondary?.name, tertiary?.name].filter(Boolean).join(" → ")}
                {aboutLabel ? `  →  ${aboutLabel}` : ""}
              </Text>
            )}
            <Text className="mt-4 font-body text-xs font-bold uppercase tracking-widest" style={{ color: scene.subInk }}>
              Question {i + 1} of {qs.length}
            </Text>
            <Text className="mt-2 font-display text-3xl font-medium leading-snug" style={{ color: scene.ink }}>
              {q.text}
            </Text>

            <TextInput
              key={q.key}
              multiline
              autoFocus
              textAlignVertical="top"
              placeholder="Write here"
              placeholderTextColor={scene.subInk}
              value={draft[q.key] ?? ""}
              onChangeText={(v) => setField(q.key, v)}
              className="mt-5 rounded-3xl px-4 py-3 font-body text-lg leading-relaxed"
              style={[glassSurface, { flex: 1, maxHeight: 260, minHeight: 140, color: scene.ink, backgroundColor: "rgba(255,255,255,0.3)" }]}
            />

            {state === "error" && (
              <Text className="mt-2 text-center font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                {errorMsg}
              </Text>
            )}
            <View className="mb-3 mt-4">
              <ChunkyButton label={last ? "Save journal" : "Next"} variant="primary" full loading={state === "saving"} onPress={next} />
            </View>
          </View>
        </KeyboardAvoidingView>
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
            width: "100%",
            maxWidth: 720,
            alignSelf: "center",
          }}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Compact recap of the intro movie (2026-11-29) ── */}
          <FadeIn delay={0}>
            <View className="mb-6 flex-row items-start">
              {primary && (
                <View className="mr-3 mt-1">
                  <GrapeCompanion
                    emotionPrimary={primary.slug}
                    plutchikEmotion={draft.plutchik_emotion ?? undefined}
                    size={52}
                    equipped={equippedSlugs}
                  />
                </View>
              )}
              <View
                className="flex-1 rounded-tile p-4"
                style={[
                  glassSurface,
                  { borderLeftWidth: 4, borderLeftColor: themeColor },
                ]}
              >
                <Text className="mb-2 font-body text-sm" style={{ color: scene.ink }}>
                  {[primary?.name, secondary?.name, tertiary?.name]
                    .filter(Boolean)
                    .join(" → ")}
                  {aboutLabel ? (
                    <Text className="font-body font-extrabold capitalize" style={{ color: themeColor }}>
                      {"  →  "}
                      {aboutLabel}
                    </Text>
                  ) : null}
                </Text>
                {content && (
                  <View className="gap-1">
                    <RecapLine label="Similar" value={content.similar_words.join(", ")} />
                    <RecapLine label="Feels" value={content.sensations.toLowerCase()} />
                    <RecapLine label="Tells you" value={content.what_it_tells_you} />
                    <RecapLine label="Helps you" value={content.how_it_helps_you} />
                  </View>
                )}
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
            delay={300}
            placeholder="Write here"
            label="What's coming up?"
            hint={content?.reflection_prompt ?? "A sentence or two on what you're noticing."}
            value={draft.journal_reflection}
            onChange={(v) => setField("journal_reflection", v)}
          />

          {/* ── Prompt 2: why. Skipped when this feeling has no distinct second
              question (it would only repeat the first). ── */}
          {(!content || content.why_prompt) && (
            <Prompt
              delay={300}
              label="Why are you feeling this way?"
              hint={content?.why_prompt ?? "What's contributing to this?"}
              value={draft.journal_why_feeling}
              onChange={(v) => setField("journal_why_feeling", v)}
            />
          )}

          {/* Body-sensation prompt removed 2026-12-03 (fewer questions).
              Past answers still show in history. */}

          {/* ── Three deeper prompts ── */}
          <Prompt
            delay={300}
            label="Are you struggling with anything?"
            value={draft.journal_what_is_hard}
            onChange={(v) => setField("journal_what_is_hard", v)}
          />

          <Prompt
            delay={300}
            label="What is life-giving?"
            value={draft.journal_what_is_life_giving}
            onChange={(v) => setField("journal_what_is_life_giving", v)}
          />

          <Prompt
            delay={300}
            label="What can you do, in your control, to provide what you need?"
            value={draft.journal_what_do_you_need}
            onChange={(v) => setField("journal_what_do_you_need", v)}
          />

          {/* ── Save + return ── */}
          <FadeIn delay={300}>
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
              onPress={() => {
                // Skipped on purpose, so home doesn't ask to finish it. The
                // check-in is already saved and still counts.
                void clearResume();
                if (hasCelebration()) router.replace("/done?celebrate=1");
                else handleReturnHome();
              }}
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

const LINE_H = 26; // text-base, leading-relaxed
const MAX_LINES = 4; // then it scrolls

/** Height for the text typed so far: one line empty, up to four. Worked out
 *  from the text (not measured), since measuring on web feeds back on itself. */
function boxHeight(text: string, width: number): number {
  const perLine = Math.max(10, Math.floor((width - 32) / 8.6));
  const lines = text
    .split("\n")
    .reduce((n, para) => n + Math.max(1, Math.ceil(para.length / perLine)), 0);
  return 18 + LINE_H * Math.min(MAX_LINES, Math.max(1, lines));
}

// ── Reusable prompt block ─────────────────────────────────────────────────
// One question per prompt. When a dynamic follow-up (`hint`) exists it's the
// question; otherwise the base `label` is. We deliberately DON'T show both —
// a single, clear bolded question keeps the screen calm and uncluttered.
function Prompt({
  placeholder,
  delay,
  label,
  hint,
  value,
  onChange,
}: {
  /** Only the first box gets a hint; the rest stay empty and quiet. */
  placeholder?: string;
  delay: number;
  label: string;
  hint?: string;
  value?: string;
  onChange: (v: string) => void;
}) {
  const scene = currentScene();
  const question = hint ?? label;
  const [width, setWidth] = useState(0);
  const [focused, setFocused] = useState(false);
  return (
    <FadeIn delay={delay}>
      <View className="mb-5">
        <Text
          className="mb-2 font-display text-lg font-bold"
          style={{ color: scene.ink }}
        >
          {question}
        </Text>
        {/* Starts as one short line so a word or two feels like enough;
            grows with the text up to about four lines. */}
        <TextInput
          multiline
          textAlignVertical="top"
          placeholder={placeholder}
          placeholderTextColor={scene.subInk}
          value={value ?? ""}
          onChangeText={onChange}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="font-body rounded-2xl px-4 py-2 text-base leading-relaxed"
          style={[
            glassSurface,
            {
              height: boxHeight(value ?? "", width),
              color: scene.ink,
              backgroundColor: focused ? "rgba(255,255,255,0.26)" : "rgba(255,255,255,0.16)",
              borderColor: focused ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.38)",
              // no browser focus ring; the brighter glass shows focus
              outlineStyle: "none",
            } as object,
          ]}
        />
      </View>
    </FadeIn>
  );
}

const IS_PHONE = PHONE_LAYOUT;

type JournalKey =
  | "journal_reflection"
  | "journal_why_feeling"
  | "journal_what_is_hard"
  | "journal_what_is_life_giving"
  | "journal_what_do_you_need";

function RecapLine({ label, value }: { label: string; value: string }) {
  const scene = currentScene();
  return (
    <Text className="font-body text-xs leading-relaxed" style={{ color: scene.subInk }}>
      <Text className="font-body font-bold uppercase tracking-widest" style={{ fontSize: 10 }}>
        {label}
      </Text>
      {"  "}
      <Text className="font-body font-semibold" style={{ color: scene.ink }}>{value}</Text>
    </Text>
  );
}
