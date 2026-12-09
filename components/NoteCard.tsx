import { Text, View } from "react-native";

import type { NoteInfo } from "@/lib/noteStickers";

/** A note from a friend as a sticker: the message itself on a little card. */
export function NoteCard({ info, size }: { info?: NoteInfo; size: number }) {
  const w = Math.round(size * 1.35);
  const fs = Math.max(7, Math.round(size * 0.13));
  return (
    <View
      style={{
        width: w,
        minHeight: size,
        backgroundColor: "#FFFDF6",
        borderRadius: Math.round(size * 0.08),
        borderWidth: 1.5,
        borderColor: "#4A3448",
        paddingHorizontal: Math.round(size * 0.1),
        paddingTop: Math.round(size * 0.14),
        paddingBottom: Math.round(size * 0.08),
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
          left: w / 2 - size * 0.22,
          width: size * 0.44,
          height: Math.round(size * 0.13),
          backgroundColor: "rgba(205,182,234,0.85)",
          transform: [{ rotate: "-4deg" }],
        }}
      />
      <Text numberOfLines={6} style={{ fontFamily: "Roboto_Medium", fontSize: fs, lineHeight: Math.round(fs * 1.3), color: "#2E2416" }}>
        {info?.body ?? "A note from a friend"}
      </Text>
      {info && (
        <Text numberOfLines={1} style={{ marginTop: Math.round(fs * 0.4), fontFamily: "Roboto_Bold", fontSize: Math.max(6, fs - 2), color: "#8E5CB8" }}>
          — {info.from} · {info.date}
        </Text>
      )}
    </View>
  );
}
