import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { PageTiles } from "@/components/PageTiles";
import { haptic } from "@/lib/haptics";
import { pagesForFriend, setPagesForFriend } from "@/lib/social";

const PURPLE = "#8E5CB8";
const INK = "#2E2416";

export type SharedPages = { visible: number[]; total: number; custom: boolean };
type Mode = "public" | "all" | "none" | "choose";

const LABEL: Record<Mode, string> = {
  public: "My public pages",
  all: "All my pages",
  none: "Nothing yet",
  choose: "Pages I choose",
};

const modeOf = (p: SharedPages): Mode =>
  !p.custom ? "public" : p.visible.length >= p.total ? "all" : p.visible.length === 0 ? "none" : "choose";

/**
 * Which of my sticker book pages a friend can see, as one dropdown
 * (2026-12-24, Gigi picked this over tiles alone): my public pages, all my
 * pages, nothing yet, or "Choose pages…", which opens numbered tiles.
 * Used in the new-friend popup and on a friend's page.
 */
export function PageShareSelect({
  me,
  friendId,
  friendName,
  pages,
  onChange,
}: {
  me: string;
  friendId: string;
  friendName: string;
  pages: SharedPages;
  onChange: (p: SharedPages) => void;
}) {
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(modeOf(pages) === "choose");
  const mode = modeOf(pages);

  const pick = async (m: Mode) => {
    haptic.tap();
    setOpen(false);
    if (m === "choose") {
      setChoosing(true);
      return;
    }
    setChoosing(false);
    if (m === "public") {
      await setPagesForFriend(me, friendId, null);
      onChange(await pagesForFriend(me, friendId));
      return;
    }
    const visible = m === "all" ? Array.from({ length: pages.total }, (_, n) => n) : [];
    onChange({ ...pages, visible, custom: true });
    void setPagesForFriend(me, friendId, visible);
  };
  const toggle = (n: number) => {
    const set = new Set(pages.visible);
    if (set.has(n)) set.delete(n);
    else set.add(n);
    const visible = [...set].sort((a, b) => a - b);
    onChange({ ...pages, visible, custom: true });
    void setPagesForFriend(me, friendId, visible);
  };

  const shown = choosing ? "Pages I choose" : LABEL[mode];
  const count = `${pages.visible.length} of ${pages.total}`;

  return (
    <View style={{ width: "100%" }}>
      <Pressable
        onPress={() => {
          haptic.tap();
          setOpen((o) => !o);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${friendName} can see: ${shown}, ${count} pages. Change`}
        className="flex-row items-center justify-between rounded-2xl px-4"
        style={{ height: 48, borderWidth: 1.5, borderColor: "rgba(74,52,72,0.2)", backgroundColor: "#fff" }}
      >
        <Text className="font-body text-base font-bold" style={{ color: INK }}>
          {shown}
        </Text>
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <Text className="font-body text-xs font-semibold" style={{ color: "#8A7A62" }}>
            {count}
          </Text>
          <Text style={{ fontSize: 13, color: INK }}>{open ? "▲" : "▼"}</Text>
        </View>
      </Pressable>

      {open && (
        <View className="mt-1 overflow-hidden rounded-2xl" style={{ borderWidth: 1, borderColor: "rgba(74,52,72,0.15)", backgroundColor: "#fff" }}>
          {(["public", "all", "none", "choose"] as Mode[]).map((m) => {
            const on = choosing ? m === "choose" : m === mode;
            return (
              <Pressable
                key={m}
                onPress={() => void pick(m)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                className="px-4 hover:opacity-80"
                style={{ height: 44, justifyContent: "center", backgroundColor: on ? "rgba(142,92,184,0.12)" : "transparent" }}
              >
                <Text className="font-body text-sm font-bold" style={{ color: on ? PURPLE : INK }}>
                  {m === "choose" ? "Choose pages…" : LABEL[m]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {choosing && !open && (
        <View className="mt-3">
          <PageTiles total={pages.total} visible={pages.visible} onToggle={toggle} who={friendName} />
        </View>
      )}
    </View>
  );
}
