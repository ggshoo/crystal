import { Platform, type TextStyle } from "react-native";

/**
 * Roboto at a weight (2026-12-19). Phones load each weight as its own font
 * ("Roboto_Bold"); the web loads one "Roboto" family with weights, so the
 * phone names fall back to a serif font there.
 */
export function roboto(weight: "500" | "700"): TextStyle {
  if (Platform.OS === "web") return { fontFamily: "Roboto", fontWeight: weight };
  return { fontFamily: weight === "700" ? "Roboto_Bold" : "Roboto_Medium" };
}
