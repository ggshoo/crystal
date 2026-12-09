import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/**
 * Small taps you can feel on the phone (2026-12-09). Does nothing on web.
 * tap: picking something. save: finishing a step. win: earning a sticker.
 */
const on = Platform.OS !== "web";

export const haptic = {
  tap: () => {
    if (on) void Haptics.selectionAsync().catch(() => {});
  },
  press: () => {
    if (on) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
  save: () => {
    if (on) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  },
  win: () => {
    if (on) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
};
