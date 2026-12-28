import { useEffect, useRef, useState } from "react";
import { AppState, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ArtSticker } from "@/components/ArtSticker";
import { roboto } from "@/lib/fonts";
import { haptic } from "@/lib/haptics";
import { answeredSurvey, submitSurvey, SURVEY_QUESTIONS, SURVEY_STICKER_ID, surveyOpen, type SurveyAnswers } from "@/lib/survey";

/**
 * The Crystal survey pop-up (2026-12-28, Gigi). From Dec 31 it shows on the
 * home screen each time Crystal opens, until it's answered. "Later" hides it
 * until the next open: a fresh start, or coming back after 15 minutes away.
 * One question a screen, then a thank-you sticker.
 */
const AWAY_MS = 15 * 60 * 1000;
const INK = "#2E2416";
const SOFT = "#6B5B44";
const PURPLE = "#8E5CB8";

export function SurveyPrompt({ onHome }: { onHome: boolean }) {
  const insets = useSafeAreaInsets();
  const [due, setDue] = useState(false);
  const [later, setLater] = useState(false);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<SurveyAnswers>({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);
  const [done, setDone] = useState(false);
  const hiddenAt = useRef<number | null>(null);

  const check = () => {
    if (!surveyOpen()) return;
    void answeredSurvey().then((a) => setDue(a === false));
  };

  useEffect(() => {
    check();
    const back = () => {
      const away = hiddenAt.current != null && Date.now() - hiddenAt.current >= AWAY_MS;
      hiddenAt.current = null;
      if (away) {
        setLater(false);
        check();
      }
    };
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") back();
      else hiddenAt.current ??= Date.now();
    });
    const onVisible = () => {
      if (document.visibilityState === "visible") back();
      else hiddenAt.current ??= Date.now();
    };
    if (Platform.OS === "web" && typeof document !== "undefined") document.addEventListener("visibilitychange", onVisible);
    return () => {
      sub.remove();
      if (Platform.OS === "web" && typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const visible = (due && !later && onHome) || done;
  if (!visible) return null;

  const q = SURVEY_QUESTIONS[step];
  const last = step === SURVEY_QUESTIONS.length - 1;
  const value = q ? answers[q.key] : undefined;
  const ready = !q || q.kind === "text" || (Array.isArray(value) ? value.length > 0 : !!value);

  const pick = (opt: string) => {
    haptic.tap();
    if (q.kind === "many") {
      const cur = (answers[q.key] as string[] | undefined) ?? [];
      setAnswers({ ...answers, [q.key]: cur.includes(opt) ? cur.filter((x) => x !== opt) : [...cur, opt] });
    } else setAnswers({ ...answers, [q.key]: opt });
  };

  const next = async () => {
    if (!ready || sending) return;
    if (!last) return setStep(step + 1);
    setSending(true);
    setError(false);
    const text = typeof answers.comeback === "string" ? answers.comeback.trim().slice(0, 500) : "";
    const ok = await submitSurvey({ ...answers, comeback: text });
    setSending(false);
    if (!ok) return setError(true);
    haptic.save();
    setDue(false);
    setDone(true);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => (done ? setDone(false) : setLater(true))}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <View style={{ flex: 1, backgroundColor: "rgba(30,25,34,0.45)", alignItems: "center", justifyContent: "center", padding: 18, paddingTop: insets.top + 18 }}>
          <View style={{ width: "100%", maxWidth: 480, maxHeight: "100%", borderRadius: 24, backgroundColor: "#FFFDF6", padding: 22, elevation: 8, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } }}>
            {done ? (
              <View style={{ alignItems: "center", gap: 10 }}>
                <ArtSticker id={SURVEY_STICKER_ID} size={110} />
                <Text style={{ color: INK, ...roboto("700"), fontSize: 24, textAlign: "center" }}>Thank you!</Text>
                <Text style={{ color: SOFT, ...roboto("500"), fontSize: 15, lineHeight: 21, textAlign: "center" }}>
                  You helped shape Crystal. The Helping Hand sticker is in your sticker book.
                </Text>
                <Pressable onPress={() => setDone(false)} accessibilityRole="button" className="mt-2 rounded-full px-6 py-3" style={{ backgroundColor: PURPLE }}>
                  <Text style={{ color: "#fff", ...roboto("700"), fontSize: 16 }}>Done</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: SOFT, ...roboto("700"), fontSize: 13 }}>
                    Help shape Crystal · {step + 1} of {SURVEY_QUESTIONS.length}
                  </Text>
                  <Pressable onPress={() => setLater(true)} accessibilityRole="button" accessibilityLabel="Answer later" hitSlop={10}>
                    <Text style={{ color: SOFT, ...roboto("700"), fontSize: 14 }}>Later</Text>
                  </Pressable>
                </View>
                <Text style={{ color: INK, ...roboto("700"), fontSize: 22, lineHeight: 28, marginTop: 12, marginBottom: 14 }}>{q.text}</Text>
                <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled">
                  {q.kind === "text" ? (
                    <TextInput
                      value={(answers[q.key] as string | undefined) ?? ""}
                      onChangeText={(t) => setAnswers({ ...answers, [q.key]: t })}
                      placeholder={q.placeholder}
                      placeholderTextColor="#A89A86"
                      multiline
                      maxLength={500}
                      style={{ minHeight: 96, borderRadius: 14, borderWidth: 1, borderColor: "rgba(74,52,72,0.2)", padding: 12, color: INK, fontSize: 16, textAlignVertical: "top", ...roboto("500") }}
                    />
                  ) : (
                    <View style={{ gap: 8 }}>
                      {q.options.map((opt) => {
                        const on = Array.isArray(value) ? value.includes(opt) : value === opt;
                        return (
                          <Pressable
                            key={opt}
                            onPress={() => pick(opt)}
                            accessibilityRole={q.kind === "many" ? "checkbox" : "radio"}
                            accessibilityState={q.kind === "many" ? { checked: on } : { selected: on }}
                            style={{ borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: on ? PURPLE : "#F1E8F7", flexDirection: "row", alignItems: "center", gap: 10 }}
                          >
                            {q.kind === "many" && <Text style={{ color: on ? "#fff" : "#5C3B75", fontSize: 16 }}>{on ? "☑" : "☐"}</Text>}
                            <Text style={{ color: on ? "#fff" : "#5C3B75", ...roboto("700"), fontSize: 16 }}>{opt}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                </ScrollView>
                {error && <Text style={{ color: "#B3261E", ...roboto("500"), fontSize: 14, marginTop: 10 }}>That didn't send. Please try again.</Text>}
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
                  {step > 0 ? (
                    <Pressable onPress={() => setStep(step - 1)} accessibilityRole="button" hitSlop={10}>
                      <Text style={{ color: SOFT, ...roboto("700"), fontSize: 15 }}>← Back</Text>
                    </Pressable>
                  ) : (
                    <View />
                  )}
                  <Pressable
                    onPress={() => void next()}
                    disabled={!ready || sending}
                    accessibilityRole="button"
                    className="rounded-full px-6 py-3"
                    style={{ backgroundColor: ready ? PURPLE : "#D9CBE4" }}
                  >
                    <Text style={{ color: "#fff", ...roboto("700"), fontSize: 16 }}>{sending ? "Sending…" : last ? "Send" : "Next"}</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
