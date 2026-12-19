import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ArtSticker } from "@/components/ArtSticker";
import { stickerById } from "@/lib/book";
import { SvgXml } from "react-native-svg";

import { Body, Btn, Card, GOLD, INK, Kicker, Loading, PartyScreen, SUB, Title } from "@/components/party/ui";
import { BOOTH_NAME, boothOpen, CARD_SLOTS, loadParty, myCard, myPartyStickers, type PartyState, PRIZE_NAME, SLOT_STICKER } from "@/lib/party";
import { PARTY_STICKER } from "@/lib/partyArt";

/** Crystal — your party card: 9 sticker spots, then the prize (2026-12-16). */
export default function CardScreen() {
  const router = useRouter();
  const [card, setCard] = useState<Set<string> | null>(null);
  const [st, setSt] = useState<PartyState | null>(null);
  const [bag, setBag] = useState<string[]>([]);
  useEffect(() => {
    void Promise.all([myCard(), loadParty(), myPartyStickers()]).then(([c, s, stickers]) => {
      setCard(c);
      setSt(s);
      setBag(stickers);
    });
  }, []);
  if (!card) return <Loading />;
  const n = CARD_SLOTS.filter((s) => card.has(s.slot)).length;
  const prize = card.has("prize");
  return (
    <PartyScreen backLabel="← Back">
      <Kicker>Your party card</Kicker>
      <Title>{n} of 9</Title>

      <Pressable onPress={() => router.push("/party/prize")} className="mt-3 flex-row items-center rounded-3xl px-4 py-3" style={{ backgroundColor: "#4A3F78", gap: 12 }}>
        <SvgXml xml={PARTY_STICKER.prize.svg} width={58} height={70} style={{ opacity: prize ? 1 : 0.55 }} />
        <View style={{ flex: 1 }}>
          <Text className="font-body text-[11px] font-bold uppercase" style={{ color: GOLD, letterSpacing: 1.5 }}>
            The prize
          </Text>
          <Text className="font-display text-base" style={{ color: "#FFF7EC" }}>
            {PRIZE_NAME}
          </Text>
          <Text className="font-body text-xs font-semibold" style={{ color: "#E8DDF5" }}>
            {prize ? "It's yours! It's in your sticker book." : "A sticker for your book. Fill all 9 below to earn it."}
          </Text>
        </View>
      </Pressable>

      <View className="mt-4 flex-row flex-wrap" style={{ gap: 10 }}>
        {CARD_SLOTS.map((s) => {
          const has = card.has(s.slot);
          const a = PARTY_STICKER[SLOT_STICKER[s.slot]];
          const snapshot = s.slot === "booth" ? bag.find((id) => id.split(":")[2] === "snapshot") : undefined;
          const open = st ? boothOpen(st.party, s.booth, st.day) : true;
          const opensOn = st?.party.booth_days?.[s.booth];
          return (
            <Pressable
              key={s.slot}
              onPress={() => open && st?.phase === "open" && router.push(`/party/b/${s.booth}`)}
              style={{ width: "31%", backgroundColor: has ? "#FFF9EE" : "rgba(255,249,238,0.82)", borderRadius: 18, padding: 10, alignItems: "center", minHeight: 150 }}
            >
              <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: has ? "#fff" : "#EFE6D6", alignItems: "center", justifyContent: "center", borderWidth: has ? 0 : 2, borderStyle: "dashed", borderColor: "#D9CDB8" }}>
                {snapshot ? <ArtSticker id={snapshot} size={48} /> : a && <SvgXml xml={a.svg} width={48} height={48} style={{ opacity: has ? 1 : 0.25 }} />}
              </View>
              <Text className="mt-2 text-center font-body text-[13px] font-bold" style={{ color: INK }}>
                {s.name}
              </Text>
              <Text className="text-center font-body text-[10.5px] font-semibold" style={{ color: SUB }}>
                {BOOTH_NAME[s.booth]}
              </Text>
              {has ? (
                <Text className="mt-1 font-body text-[11px] font-extrabold" style={{ color: "#3F6B4C" }}>
                  ✓ Yours
                </Text>
              ) : !open && opensOn ? (
                <View className="mt-1 rounded-lg px-2 py-0.5" style={{ backgroundColor: INK }}>
                  <Text className="font-body text-[10px] font-extrabold" style={{ color: GOLD }}>
                    🔒 Opens {opensOn === 2 ? "Sunday" : "Monday"}
                  </Text>
                </View>
              ) : (
                <Text className="mt-1 text-center font-body text-[10.5px]" style={{ color: SUB }}>
                  {s.how}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
      {prize && (
        <View style={{ marginTop: 16 }}>
          <Btn label="See your prize" color={GOLD} text={INK} onPress={() => router.push("/party/prize")} />
        </View>
      )}
      <Card style={{ marginTop: 16, backgroundColor: "#3B2358" }}>
        <Text className="font-body text-[11px] font-bold uppercase" style={{ color: GOLD, letterSpacing: 1.5 }}>Christmas bag</Text>
        <Text className="mt-1 font-display text-xl" style={{ color: "#FFF7EC" }}>{bag.length ? `${bag.length} market sticker${bag.length === 1 ? "" : "s"}` : "Your market stickers will appear here"}</Text>
        <Body style={{ marginTop: 4, color: "#E8DDF5", fontSize: 13 }}>Stickers you earn at booths and trade for at Cocoa Cabin show up in your Sticker Collection too.</Body>
        {!!bag.length && <View className="mt-3 flex-row flex-wrap" style={{ gap: 6 }}>{bag.slice(0, 12).map((id) => <View key={id} className="rounded-full px-2 py-1" style={{ backgroundColor: "rgba(255,255,255,0.14)" }}><Text className="font-body text-[11px] font-bold" style={{ color: "#FFF7EC" }}>{stickerById(id)?.name ?? id.split(":")[2]?.replaceAll("-", " ")}</Text></View>)}</View>}
      </Card>
      <Card style={{ marginTop: 16 }}>
        <Body style={{ fontSize: 13, color: SUB }}>
          Trivia Star and the Fondue Stick are bonus stickers. They go in your book and count toward your party score, but not the card.
        </Body>
      </Card>
    </PartyScreen>
  );
}
