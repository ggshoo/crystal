import { useState } from "react";
import { roboto } from "@/lib/fonts";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { submitFeedback, type FeedbackKind } from "@/lib/feedback";
import { haptic } from "@/lib/haptics";
import { currentScene } from "@/lib/scene";

type Props = { aboveTabBar?: boolean };

/** Small always-available support entry point for questions and product feedback. */
export function FeedbackButton({ aboveTabBar = false }: Props) {
  const insets = useSafeAreaInsets();
  const scene = currentScene();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>("feedback");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const close = () => {
    if (sending) return;
    setOpen(false);
    setNotice(null);
  };

  const send = async () => {
    const trimmed = message.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setNotice(null);
    const result = await submitFeedback(kind, trimmed);
    setSending(false);
    if (!result.ok) {
      setNotice("Something went wrong. Please try again.");
      return;
    }
    haptic.save();
    setMessage("");
    setNotice(
      result.notified
        ? "Sent — thank you for helping shape Crystal."
        : "Saved — thank you. The admin email is temporarily delayed.",
    );
  };

  return (
    <>
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          right: 16,
          bottom: Math.max(insets.bottom, 10) + (aboveTabBar ? 74 : 16),
          zIndex: 20,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send feedback or ask a question"
          onPress={() => {
            haptic.tap();
            setOpen(true);
          }}
          // Just "?" in a small circle (2026-12-21), to save space.
          className="h-9 w-9 items-center justify-center rounded-full web:transition-all web:duration-200 hover:scale-105"
          style={{
            backgroundColor: "#FFFDF6",
            borderWidth: 1,
            borderColor: "rgba(74,52,72,0.16)",
            shadowColor: "#2E2416",
            shadowOpacity: 0.14,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 3 },
            elevation: 3,
          }}
        >
          <Text
            style={{
              color: scene.ink,
              ...roboto("700"),
              fontSize: 17,
            }}
          >
            ?
          </Text>
        </Pressable>
      </View>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={close}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: "rgba(30,25,34,0.42)",
              alignItems: "center",
              // Android: near the top, so the keyboard doesn't cover it.
              justifyContent: Platform.OS === "android" ? "flex-start" : "center",
              padding: 22,
              paddingTop: Platform.OS === "android" ? insets.top + 22 : 22,
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 500,
                borderRadius: 24,
                backgroundColor: "#FFFDF6",
                padding: 22,
                shadowColor: "#000",
                shadowOpacity: 0.2,
                shadowRadius: 18,
                shadowOffset: { width: 0, height: 8 },
                elevation: 8,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  marginBottom: 8,
                }}
              >
                <View style={{ flex: 1, paddingRight: 16 }}>
                  <Text
                    style={{
                      color: "#2E2416",
                      ...roboto("700"),
                      fontSize: 24,
                    }}
                  >
                    A note for Crystal
                  </Text>
                  <Text
                    style={{
                      color: "#6B5B44",
                      ...roboto("500"),
                      fontSize: 14,
                      lineHeight: 20,
                      marginTop: 4,
                    }}
                  >
                    Questions and honest feedback are welcome.
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close feedback"
                  onPress={close}
                  className="px-2 py-1"
                >
                  <Text style={{ color: "#6B5B44", fontSize: 24 }}>×</Text>
                </Pressable>
              </View>

              <View
                style={{
                  flexDirection: "row",
                  gap: 8,
                  marginTop: 14,
                  marginBottom: 12,
                }}
              >
                {(["feedback", "question"] as FeedbackKind[]).map((option) => {
                  const selected = kind === option;
                  return (
                    <Pressable
                      key={option}
                      onPress={() => setKind(option)}
                      className="rounded-full px-4 py-2"
                      style={{
                        backgroundColor: selected ? "#8E5CB8" : "#F1E8F7",
                      }}
                    >
                      <Text
                        style={{
                          color: selected ? "#FFFFFF" : "#5C3B75",
                          ...roboto("700"),
                          fontSize: 13,
                        }}
                      >
                        {option === "feedback" ? "feedback" : "question"}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                autoFocus
                multiline
                maxLength={4000}
                value={message}
                onChangeText={setMessage}
                placeholder={
                  kind === "question"
                    ? "What would you like to know?"
                    : "What should we keep, change, or improve?"
                }
                placeholderTextColor="#9A8A76"
                textAlignVertical="top"
                style={{
                  minHeight: 130,
                  borderWidth: 1,
                  borderColor: "#DCCEBB",
                  borderRadius: 16,
                  padding: 14,
                  color: "#2E2416",
                  ...roboto("500"),
                  fontSize: 15,
                  lineHeight: 22,
                }}
              />

              {notice && (
                <Text
                  style={{
                    color: notice.startsWith("Something")
                      ? "#A94B3D"
                      : "#5C3B75",
                    ...roboto("700"),
                    fontSize: 13,
                    lineHeight: 18,
                    marginTop: 10,
                  }}
                >
                  {notice}
                </Text>
              )}

              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "flex-end",
                  gap: 10,
                  marginTop: 16,
                }}
              >
                <Pressable onPress={close} className="rounded-full px-4 py-3">
                  <Text
                    style={{
                      color: "#6B5B44",
                      ...roboto("700"),
                      fontSize: 14,
                    }}
                  >
                    close
                  </Text>
                </Pressable>
                <Pressable
                  disabled={!message.trim() || sending}
                  onPress={() => void send()}
                  className="rounded-full px-5 py-3"
                  style={{
                    backgroundColor:
                      !message.trim() || sending ? "#C7B6CE" : "#8E5CB8",
                  }}
                >
                  <Text
                    style={{
                      color: "#FFFFFF",
                      ...roboto("700"),
                      fontSize: 14,
                    }}
                  >
                    {sending ? "sending…" : "send"}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}
