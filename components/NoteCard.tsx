import { Text, View } from "react-native";
import { roboto } from "@/lib/fonts";

import type { NoteInfo } from "@/lib/noteStickers";

/** More than 50 words: show the first 25 and "…"; the whole note opens on tap. */
export function shortNote(body: string): string {
  const words = body.trim().split(/\s+/);
  return words.length > 50 ? `${words.slice(0, 25).join(" ")}…` : body.trim();
}

/**
 * A note from a friend as a sticker: the message itself on a little card that
 * fits its words (2026-12-09). `full` shows the whole note, for the pop-up.
 */
export function NoteCard({ info, size, full }: { info?: NoteInfo; size: number; full?: boolean }) {
  const fs = Math.max(7, Math.round(size * 0.13));
  const body = info ? (full ? info.body : shortNote(info.body)) : "A note from a friend";
  return (
    <View
      style={{
        alignSelf: "flex-start",
        maxWidth: Math.round(size * (full ? 2 : 1.6)),
        minWidth: Math.round(size * 0.7),
        backgroundColor: "#FFFDF6",
        borderRadius: Math.round(size * 0.08),
        borderWidth: 1.5,
        borderColor: "#4A3448",
        paddingHorizontal: Math.round(size * 0.09),
        paddingTop: Math.round(size * 0.12),
        paddingBottom: Math.round(size * 0.07),
        shadowColor: "#2D1E32",
        shadowOpacity: 0.15,
        shadowRadius: 3,
        shadowOffset: { width: 0, height: 2 },
      }}
    >
      {/* washi tape */}
      <View
        style={{
          position: "absolute",
          top: -Math.round(size * 0.06),
          alignSelf: "center",
          width: size * 0.36,
          height: Math.round(size * 0.12),
          backgroundColor: "rgba(205,182,234,0.85)",
          transform: [{ rotate: "-4deg" }],
        }}
      />
      <Text style={{ ...roboto("500"), fontSize: fs, lineHeight: Math.round(fs * 1.3), color: "#2E2416" }}>{body}</Text>
      {info && (
        <Text numberOfLines={1} style={{ marginTop: Math.round(fs * 0.35), ...roboto("700"), fontSize: Math.max(6, fs - 2), color: "#8E5CB8" }}>
          — {info.from} · {info.date}
        </Text>
      )}
    </View>
  );
}
