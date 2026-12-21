import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ArtSticker } from "@/components/ArtSticker";
import { stickerById } from "@/lib/book";
import { SvgXml } from "react-native-svg";

import { Body, Btn, Card, GOLD, Info, INK, Kicker, Loading, PartyScreen, RED, SUB, Title } from "@/components/party/ui";
import { BOOTH_NAME, boothOpen, CARD_SLOTS, loadParty, myCard, myPartyStickers, myPoints, type PartyState, PRIZE_NAME, SLOT_STICKER } from "@/lib/party";
import { PARTY_STICKER } from "@/lib/partyArt";
import { type ActivityDay, myActivity } from "@/lib/partyActivity";
import { useAuthStore } from "@/store/useAuthStore";

/** Crystal — your party card: 9 sticker spots, then the prize (2026-12-16). */
export default function CardScreen() {
  const router = useRouter();
  const [card, setCard] = useState<Set<string> | null>(null);
  // The squares no longer show your points, so they live here (2026-12-21).
  const [points, setPoints] = useState<number | null>(null);
  useEffect(() => {
    void myPoints().then(setPoints).catch(() => {});
  }, []);
  const [st, setSt] = useState<PartyState | null>(null);
  const [bag, setBag] = useState<string[]>([]);
  const [days, setDays] = useState<ActivityDay[] | null>(null);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const user = useAuthStore((s) => s.user);
  useEffect(() => {
    if (!user) return;
    void myActivity(user.id).then(setDays).catch(() => setDays([]));
  }, [user]);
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
      {points !== null && <Body color="#E8DDF5" style={{ marginTop: 2 }}>You have {points} points</Body>}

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
              {BOOTH_NAME[s.booth] !== s.name && (
                <Text className="text-center font-body text-[10.5px] font-semibold" style={{ color: SUB }}>
                  {BOOTH_NAME[s.booth]}
                </Text>
              )}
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
        <Info light style={{ marginTop: 4 }}>Stickers you earn at booths and trade for at the Collectors' Cabin show up in your sticker book too.</Info>
        {!!bag.length && <View className="mt-3 flex-row flex-wrap" style={{ gap: 6 }}>{bag.slice(0, 12).map((id) => <View key={id} className="rounded-full px-2 py-1" style={{ backgroundColor: "rgba(255,255,255,0.14)" }}><Text className="font-body text-[11px] font-bold" style={{ color: "#FFF7EC" }}>{stickerById(id)?.name ?? id.split(":")[2]?.replaceAll("-", " ")}</Text></View>)}</View>}
      </Card>
      {/* What you did, day by day (2026-12-20). The newest day is open. */}
      <Card style={{ marginTop: 16 }}>
        <Kicker color={RED}>What you did</Kicker>
        {days === null ? (
          <Body style={{ marginTop: 6, color: SUB }}>…</Body>
        ) : !days.length ? (
          <Body style={{ marginTop: 6, color: SUB }}>Nothing yet. Go play!</Body>
        ) : (
          days.map((d, i) => {
            const open = (openDay ?? days[0].key) === d.key;
            const net = d.lines.reduce((a, l) => a + (l.delta ?? 0), 0);
            return (
              <View key={d.key} style={{ marginTop: i ? 8 : 10, borderTopWidth: i ? 1 : 0, borderColor: "#EFE6D6", paddingTop: i ? 8 : 0 }}>
                <Pressable onPress={() => setOpenDay(open ? "" : d.key)} accessibilityRole="button" accessibilityState={{ expanded: open }} className="flex-row items-center justify-between">
                  <Text className="font-body text-sm font-extrabold" style={{ color: INK }}>
                    {open ? "▾" : "▸"} {d.label}
                  </Text>
                  <Text className="font-body text-xs font-bold" style={{ color: SUB }}>
                    {d.lines.length} thing{d.lines.length === 1 ? "" : "s"} · ⭐ {net >= 0 ? "+" : ""}
                    {net}
                  </Text>
                </Pressable>
                {open &&
                  d.lines.map((l, k) => (
                    <View key={k} className="mt-2 flex-row items-center" style={{ gap: 8 }}>
                      <Text style={{ width: 22, fontSize: 15, textAlign: "center" }}>{l.icon}</Text>
                      <Text className="flex-1 font-body text-[13px]" style={{ color: INK }}>
                        {l.text}
                      </Text>
                      {l.delta !== undefined && (
                        <Text className="font-body text-[13px] font-extrabold" style={{ color: l.delta >= 0 ? "#3F6B4C" : RED }}>
                          {l.delta >= 0 ? "+" : ""}
                          {l.delta}
                        </Text>
                      )}
                    </View>
                  ))}
              </View>
            );
          })
        )}
      </Card>
      <Info light style={{ marginTop: 12 }}>
        Trivia Star and the Fondue Stick are bonus stickers. They go in your book and count toward your party score, but not the card.
      </Info>
    </PartyScreen>
  );
}
