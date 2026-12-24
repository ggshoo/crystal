import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { Popup, PopupText } from "@/components/StickerPopup";
import { PageShareSelect } from "@/components/PageShareSelect";
import { type Friend, myFriends, pagesForFriend } from "@/lib/social";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * When someone becomes your friend (you accept, or they accept yours), a
 * popup asks what they can see in your sticker book, as one dropdown: your
 * public pages, all pages, nothing yet, or pages you choose (2026-12-24). Shown once per friend, on home and on the friends page.
 *
 * Friends you already had when this first runs are counted as seen, so only
 * new friends get the popup.
 */
const key = (me: string) => `crystal.friendPagesShown.${me}`;

export function NewFriendPages() {
  const user = useAuthStore((s) => s.user);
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

  const close = () => {
    setFriend(null);
    setPages(null);
  };
  return (
    <Popup title={`You and ${friend.name} are friends`} action="Done" onAction={close}>
      <PopupText>{`What can ${friend.name} see in your sticker book?`}</PopupText>
      <View className="mt-1" style={{ width: "100%" }}>
        <PageShareSelect me={user.id} friendId={friend.id} friendName={friend.name} pages={pages} onChange={setPages} />
      </View>
    </Popup>
  );
}
