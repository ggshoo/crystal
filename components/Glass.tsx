import { ReactNode } from "react";
import { Pressable, Text, View, ViewStyle } from "react-native";

import { currentScene } from "@/lib/scene";

/**
 * Crystal — glass surfaces (look "I", 2026-11-30): see-through, a light
 * edge, a soft blur of the sky behind. Text on glass uses the sky's own ink
 * so it reads in every time of day.
 */
export const glassSurface = {
  backgroundColor: "rgba(255,255,255,0.16)",
  borderWidth: 1,
  borderColor: "rgba(255,255,255,0.38)",
  // web only; ignored on native
  backdropFilter: "blur(20px)",
  WebkitBackdropFilter: "blur(20px)",
  boxShadow:
    "inset 0 1px 0 rgba(255,255,255,0.45), 0 18px 40px rgba(60,30,50,0.16)",
} as unknown as ViewStyle;

export function GlassCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        glassSurface,
        { borderRadius: 28, paddingHorizontal: 24, paddingVertical: 32 },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function GlassButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const scene = currentScene();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="h-13 items-center justify-center rounded-full px-9 web:transition-all web:duration-200 hover:opacity-90 active:scale-95"
      style={
        {
          height: 52,
          backgroundColor: "rgba(255,255,255,0.28)",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.6)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.5)",
        } as unknown as ViewStyle
      }
    >
      <Text className="font-body text-base font-semibold" style={{ color: scene.ink }}>
        {label}
      </Text>
    </Pressable>
  );
}
