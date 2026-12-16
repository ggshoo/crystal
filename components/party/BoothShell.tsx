import { useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { Body, Bubble, Card, GOLD, Host, INK, PartyScreen, RED } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";
import { friendGrapes, type Grape } from "@/lib/grape";
import { BOOTH_NAME, type Booth, earn, guests, partyStickerId, SLOT_STICKER } from "@/lib/party";
import { PARTY_STICKER } from "@/lib/partyArt";

/** Crystal — the frame every booth shares: its host, a line, the title (2026-12-16). */
export function BoothShell({ booth, line, children, bg }: { booth: Booth; line: string; children: ReactNode; bg?: string }) {
  return (
    <PartyScreen backLabel="← Party map" bg={bg}>
      <View className="flex-row items-end" style={{ gap: 8, marginTop: 2 }}>
        <Host booth={booth} size={112} />
        <View style={{ flex: 1, marginBottom: 26 }}>
          <Bubble>{line}</Bubble>
        </View>
      </View>
      <Text className="mt-1 font-display text-3xl" style={{ color: "#FFF7EC" }}>
        {BOOTH_NAME[booth]}
      </Text>
      <View style={{ marginTop: 12, gap: 12 }}>{children}</View>
    </PartyScreen>
  );
}

/** Ask the server for a card sticker and show it. */
export function useEarn() {
  const [got, setGot] = useState<string | null>(null);
  const claim = async (slot: string) => {
    const n = await earn(slot);
    if (n !== null) setGot(slot);
    return n;
  };
  return { got, claim, clear: () => setGot(null) };
}

export function EarnedSticker({ slot, onClose }: { slot: string; onClose?: () => void }) {
  const a = PARTY_STICKER[SLOT_STICKER[slot]];
  if (!a) return null;
  return (
    <Card style={{ alignItems: "center", backgroundColor: "#FFF3DD", borderWidth: 2, borderColor: GOLD }}>
      <SvgXml xml={a.svg} width={84} height={84} />
      <Text className="mt-2 font-display text-xl" style={{ color: INK }}>
        You got the {a.name} sticker!
      </Text>
      <Body center style={{ marginTop: 4, fontSize: 13 }}>
        It's on your party card and in your sticker book.
      </Body>
      {onClose && (
        <Pressable onPress={onClose} className="mt-2 px-3 py-2">
          <Text className="font-body text-sm font-bold" style={{ color: RED }}>
            OK
          </Text>
        </Pressable>
      )}
    </Card>
  );
}
export const stickerFor = (slot: string) => partyStickerId(SLOT_STICKER[slot]);

/** Friends who said yes to the party, with their grapes. */
export function useFriendsHere(me: string | undefined) {
  const [list, setList] = useState<(Grape & { id: string })[]>([]);
  useEffect(() => {
    if (!me) return;
    void (async () => {
      const [g, gr] = await Promise.all([guests(), friendGrapes()]);
      setList(
        g
          .filter((x) => x.user_id !== me)
          .map((x) => gr.get(x.user_id))
          .filter((x): x is Grape => !!x)
      );
    })();
  }, [me]);
  return list;
}

/** Pick one friend at the party. */
export function FriendPicker({ friends, value, onChange }: { friends: Grape[]; value: string | null; onChange: (id: string) => void }) {
  if (!friends.length)
    return (
      <Body style={{ fontSize: 13 }} color="#6B5B44">
        None of your friends are at the party yet.
      </Body>
    );
  return (
    <View className="flex-row flex-wrap" style={{ gap: 10 }}>
      {friends.map((f) => {
        const on = value === f.id;
        return (
          <Pressable key={f.id} onPress={() => onChange(f.id)} className="items-center rounded-2xl px-2 py-2" style={{ width: 76, backgroundColor: on ? "#EFE7F8" : "#fff", borderWidth: 2, borderColor: on ? "#8E5CB8" : "#EFE6D6" }}>
            <WearingGrape color={f.color} sticker={f.sticker} x={f.x} y={f.y} size={36} />
            <Text numberOfLines={1} className="mt-1 font-body text-xs font-bold" style={{ color: INK }}>
              {f.name.split(" ")[0]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
