import { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { Easing, FadeIn, ZoomIn } from "react-native-reanimated";


/**
 * A soft popup card over a dimmed screen. Used for the sticker book's
 * first-visit intro and for "you earned a sticker" announcements.
 */
export function Popup({
  art,
  title,
  children,
  action,
  onAction,
  secondary,
  onSecondary,
}: {
  art?: ReactNode;
  title: string;
  children?: ReactNode;
  action: string;
  onAction: () => void;
  secondary?: string;
  onSecondary?: () => void;
}) {
  return (
    <Animated.View
      entering={FadeIn.duration(250)}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 50,
        backgroundColor: "rgba(30,24,40,0.45)",
      }}
    >
      {/* Moves up with the phone keyboard and scrolls, so a note's Send
          button never hides behind it (2026-12-09). */}
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 24 }}
      >
      <Animated.View
        entering={ZoomIn.duration(420).easing(Easing.out(Easing.cubic))}
        accessibilityViewIsModal
        style={{
          width: "100%",
          maxWidth: 380,
          borderRadius: 28,
          paddingHorizontal: 24,
          paddingTop: 28,
          paddingBottom: 20,
          alignItems: "center",
          backgroundColor: "#FFF9EE",
          shadowColor: "#2D1E32",
          shadowOpacity: 0.3,
          shadowRadius: 30,
          shadowOffset: { width: 0, height: 16 },
        }}
      >
        {art && <View className="mb-4 flex-row items-end justify-center">{art}</View>}
        <Text className="mb-2 text-center font-display text-2xl font-medium" style={{ color: "#2E2416" }}>
          {title}
        </Text>
        {children}
        {/* solid button: the card is always cream, whatever the sky */}
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          className="mt-5 rounded-full px-7 py-3 web:transition-all web:duration-200 hover:scale-105"
          style={{ backgroundColor: "#8E5CB8" }}
        >
          <Text className="font-body text-base font-bold" style={{ color: "#FFFFFF" }}>
            {action}
          </Text>
        </Pressable>
        {secondary && onSecondary && (
          <Pressable onPress={onSecondary} className="mt-2 px-4 py-2 hover:opacity-70">
            <Text className="font-body text-sm font-semibold underline" style={{ color: "#6B5B44" }}>
              {secondary}
            </Text>
          </Pressable>
        )}
      </Animated.View>
      </ScrollView>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}

/** A plain paragraph for inside a popup. */
export function PopupText({ children }: { children: ReactNode }) {
  return (
    <Text className="mb-2 text-center font-body text-sm leading-relaxed" style={{ color: "#5A4B38" }}>
      {children}
    </Text>
  );
}
