import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Popup, PopupText } from "@/components/StickerPopup";
import { PageTiles } from "@/components/PageTiles";
import { type Friend, myFriends, pagesForFriend, setPagesForFriend } from "@/lib/social";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * When someone becomes your friend (you accept, or they accept yours), a
 * popup says how many of your sticker book pages they can see. "Choose pages"
 * opens numbered tiles to change it just for them (2026-12-11; calmer tiles
 * instead of 👀 and 🔒 chips 2026-12-24). Shown once per friend, on home and on the friends page.
 *
 * Friends you already had when this first runs are counted as seen, so only
 * new friends get the popup.
 */
const key = (me: string) => `crystal.friendPagesShown.${me}`;

export function NewFriendPages() {
  const user = useAuthStore((s) => s.user);
  const [friend, setFriend] = useState<Friend | null>(null);
  const [pages, setPages] = useState<{ visible: number[]; total: number; custom: boolean } | null>(null);
  const [choosing, setChoosing] = useState(false);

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
    const set = new Set(pages.visible);
    if (set.has(n)) set.delete(n);
    else set.add(n);
    const visible = [...set].sort((a, b) => a - b);
    setPages({ ...pages, visible, custom: true });
    void setPagesForFriend(user.id, friend.id, visible);
  };
  const close = () => {
    setChoosing(false);
    setFriend(null);
    setPages(null);
  };
  const shown = pages.visible.length;
  const hidden = pages.total - shown;

  return (
    <Popup title={`You and ${friend.name} are friends`} action="Done" onAction={close}>
      <PopupText>
        {hidden === 0
          ? `${friend.name} can see all ${pages.total} pages of your sticker book.`
          : shown === 0
            ? `Your sticker book pages are private from ${friend.name}.`
            : `${friend.name} can see ${shown} of your ${pages.total} sticker book pages.`}
      </PopupText>
      {choosing ? (
        <View className="mt-1">
          <PageTiles total={pages.total} visible={pages.visible} onToggle={toggle} who={friend.name} />
        </View>
      ) : (
        <Pressable onPress={() => setChoosing(true)} accessibilityRole="button" className="self-center px-3 py-1 hover:opacity-70">
          <Text className="font-body text-sm font-bold" style={{ color: "#8E5CB8", textDecorationLine: "underline" }}>
            Choose pages
          </Text>
        </Pressable>
      )}
    </Popup>
  );
}
