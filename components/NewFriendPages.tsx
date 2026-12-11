import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Popup, PopupText } from "@/components/StickerPopup";
import { haptic } from "@/lib/haptics";
import { type Friend, myFriends, pagesForFriend, setPagesForFriend } from "@/lib/social";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * When someone becomes your friend (you accept, or they accept yours), a
 * popup shows which of your sticker book pages they can see, with your
 * public and private pages as a reminder. Tap a page to change it just for
 * them (2026-12-11). Shown once per friend, on home and on the friends page.
 *
 * Friends you already had when this first runs are counted as seen, so only
 * new friends get the popup.
 */
const key = (me: string) => `crystal.friendPagesShown.${me}`;

export function NewFriendPages() {
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const [friend, setFriend] = useState<Friend | null>(null);
  const [pages, setPages] = useState<{ visible: number[]; total: number; custom: boolean } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      let cancelled = false;
      (async () => {
        const accepted = (await myFriends()).filter((f) => f.status === "accepted");
        const raw = await AsyncStorage.getItem(key(user.id)).catch(() => null);
        if (raw == null) {
          // First run: everyone already here counts as seen.
          await AsyncStorage.setItem(key(user.id), JSON.stringify(accepted.map((f) => f.id))).catch(() => {});
          return;
        }
        const seen = new Set<string>(JSON.parse(raw));
        const fresh = accepted.find((f) => !seen.has(f.id));
        if (!fresh || cancelled) return;
        seen.add(fresh.id);
        await AsyncStorage.setItem(key(user.id), JSON.stringify([...seen])).catch(() => {});
        const p = await pagesForFriend(user.id, fresh.id);
        if (cancelled) return;
        setPages(p);
        setFriend(fresh);
      })();
      return () => {
        cancelled = true;
      };
    }, [user])
  );

  if (!user || !friend || !pages) return null;

  const toggle = (n: number) => {
    haptic.tap();
    const set = new Set(pages.visible);
    if (set.has(n)) set.delete(n);
    else set.add(n);
    const visible = [...set].sort((a, b) => a - b);
    setPages({ ...pages, visible, custom: true });
    void setPagesForFriend(user.id, friend.id, visible);
  };
  const close = () => {
    setFriend(null);
    setPages(null);
  };
  const shown = pages.visible.length;
  const hidden = pages.total - shown;

  return (
    <Popup
      title={`You and ${friend.name} are friends`}
      action="Looks good"
      onAction={close}
      secondary="Set public and private pages"
      onSecondary={() => {
        close();
        router.push("/stickers");
      }}
    >
      <PopupText>
        {hidden === 0
          ? `${friend.name} can see all ${pages.total} pages of your sticker book.`
          : `${friend.name} can see ${shown} of your ${pages.total} pages. 🔒 pages stay private.`}
      </PopupText>
      <View className="mt-1 flex-row flex-wrap justify-center" style={{ gap: 8 }}>
        {Array.from({ length: pages.total }, (_, n) => {
          const on = pages.visible.includes(n);
          return (
            <Pressable
              key={n}
              onPress={() => toggle(n)}
              accessibilityRole="button"
              accessibilityLabel={`Page ${n + 1}: ${on ? `${friend.name} can see it` : "private"}`}
              className="flex-row items-center rounded-full px-3 py-1.5 hover:opacity-80"
              style={{ gap: 4, backgroundColor: on ? "rgba(142,92,184,0.14)" : "rgba(74,52,72,0.85)" }}
            >
              <Text style={{ fontSize: 12 }}>{on ? "👀" : "🔒"}</Text>
              <Text style={{ fontSize: 12, fontWeight: "700", color: on ? "#8E5CB8" : "#fff" }}>Page {n + 1}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text className="mt-3 text-center font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
        Tap a page to change it just for {friend.name}.
      </Text>
    </Popup>
  );
}
