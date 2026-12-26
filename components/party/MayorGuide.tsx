import type React from "react";
import { useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { PlazaMap } from "@/components/party/PlazaMap";
import { Body, Bubble, Btn, Card, GOLD, Host, Kicker, PartyScreen } from "@/components/party/ui";
import { boothOpen, type PartyState, PLAZAS, PRIZE_NAME } from "@/lib/party";
import { PARTY_ICON, PARTY_STICKER } from "@/lib/partyArt";

const MAP_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><path d="M6 14 L20 9 L36 14 L50 9 V42 L36 47 L20 42 L6 47 Z" fill="#FFF3DD" stroke="#2A1E30" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 9 V42 M36 14 V47" stroke="#2A1E30" stroke-width="2"/><path d="M10 34 q8 -10 16 -4 t16 -8" fill="none" stroke="#B5443A" stroke-width="2.4" stroke-dasharray="3 3"/><circle cx="42" cy="21" r="3.5" fill="#4E7E5C" stroke="#2A1E30" stroke-width="1.5"/></svg>`;
const CARD_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><rect x="6" y="8" width="44" height="40" rx="6" fill="#FFF3DD" stroke="#2A1E30" stroke-width="2.5"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<circle cx="${16 + (i % 3) * 12}" cy="${19 + Math.floor(i / 3) * 10}" r="3.6" fill="#E2D7C4"/>`).join("")}</svg>`;

/** The Mayor's guide: why we party, then the steps. She hands you your party card and your map. */
export function MayorGuide({ at, setAt, onDone, day, replay, party }: { at: number; setAt: (n: number) => void; onDone: () => void; day: number; replay?: boolean; party?: PartyState | null }) {
  const [peek, setPeek] = useState(false);
  const [plaza, setPlaza] = useState(0);
  const mapW = Math.min(useWindowDimensions().width, 560) - 72;
  const B = ({ children }: { children: React.ReactNode }) => <Text style={{ fontWeight: "800", color: "#2A1E30" }}>{children}</Text>;
  const steps: { title: string; text: React.ReactNode; give?: { svg: string; label: string }; pics?: [string, string][]; isMap?: boolean }[] = [
    // Why Crystal throws sticker parties (2026-12-26, Gigi's words).
    {
      title: "Why we throw sticker parties",
      text: (
        <>
          Crystal hosts sticker parties to celebrate our love of <B>stickers</B> and <B>community</B>. We happen to think both are good for your emotional wholeness and health. After all, stickers are like <B>little works of art you can carry and share</B>.
        </>
      ),
    },
    { title: "First things first. Here's your party card!", text: "Every party will have a minted edition sticker that you can earn by filling the party card with earned stickers.", give: { svg: CARD_ICON, label: "Party card is yours" } },
    {
      title: "Play games, win points",
      text: (
        <>
          This year we have exciting <B>booths full of games and activities</B> for you to <B>earn points or stickers</B>. You can <B>trade in points for prizes at the Collectors' Cabin</B>. At the close of the Christmas Party, we will <B>crown this year's top party scorers</B>!
        </>
      ),
      pics: [
        ["match", "Toy Workshop"],
        ["cabin", "Collectors' Cabin"],
        ["center", "Top scorers 👑"],
      ],
    },
    {
      // Pay to play (2026-12-19); Mayor Vienka gives 25 points to start, for
      // Boxing Day (2026-12-26, migration 049).
      title: "25 points from me to start",
      text: (
        <>
          December 26 is <B>Boxing Day</B>, a day of giving after all the gifts. So for your kindness, I'm giving you <B>25 points</B> to enjoy the market. Every game costs <B>10 points to play</B>, and you can win more. Want to give too? Give a sticker at the <B>Varwick Soup Kitchen</B>: you get <B>50 points</B>, and Crystal gives <B>$1 of real money to the Varwick Warming Center in New Haven, CT</B>. Every sticker and point you give there turns into real money that we give away.
        </>
      ),
      pics: [
        ["soup", "Soup Kitchen"],
        ["cheese", "Raclette Rush"],
        ["rink", "Skating pond"],
      ],
    },
    { title: "Give a little", text: party && !boothOpen(party.party, "santa", day)
        ? "Serve soup to a friend, raise a mug, and light a candle for someone you love. Secret Santa gifts open on Sunday."
        : "Open your Secret Santa gift, serve soup to a friend, raise a mug, and light a candle for someone you love." },
    {
      title: "And here's your map!",
      text: `Use it to walk into every booth. Tap the names at the bottom to go between Market Square and Village Green. 2 surprise booths open Sunday and 1 more on Monday. We close Monday night.`,
      give: { svg: MAP_ICON, label: "Party map is yours" },
      isMap: true,
    },
  ];
  const s = steps[at];
  const last = at === steps.length - 1;
  return (
    <PartyScreen backLabel={at === 0 ? (replay ? "← Back" : "Skip") : "← Back"} back={at === 0 ? onDone : () => setAt(at - 1)}>
      <Kicker center>
        Community Center · {at + 1} of {steps.length}
      </Kicker>
      <View className="mt-3 flex-row items-end" style={{ gap: 10 }}>
        <View className="items-center">
          <Host booth="mayor" size={120} />
          <Text className="font-body text-[11px] font-extrabold" style={{ color: GOLD, marginTop: -4 }}>
            Mayor Vienka
          </Text>
        </View>
        <View style={{ flex: 1, marginBottom: 30 }}>
          <Bubble>{s.title}</Bubble>
        </View>
      </View>
      <Card style={{ marginTop: 10 }}>
        <Body>{s.text}</Body>
        {s.give && (
          <View className="mt-4 items-center">
            <Pressable
              disabled={!s.isMap}
              onPress={() => setPeek((v) => !v)}
              accessibilityRole={s.isMap ? "button" : undefined}
              accessibilityLabel={s.isMap ? "Open your party map" : undefined}
              style={{ width: 96, height: 96, borderRadius: 24, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 8 }}
            >
              <SvgXml xml={s.give.svg} width={74} height={74} />
            </Pressable>
            <View className="mt-3 rounded-xl px-3 py-1" style={{ backgroundColor: "#E5F0E6" }}>
              <Text className="font-body text-xs font-extrabold" style={{ color: "#3F6B4C" }}>
                ✓ {s.give.label}
              </Text>
            </View>
            {s.isMap && !peek && (
              <Text className="mt-2 font-body text-xs font-bold" style={{ color: "#8E5CB8" }}>
                Tap the map to take a look
              </Text>
            )}
          </View>
        )}
        {s.isMap && peek && (
          <View className="mt-3 rounded-3xl" style={{ backgroundColor: "#1F1E4B", overflow: "hidden", paddingBottom: 10 }}>
            <PlazaMap plaza={plaza} party={party} still width={mapW} height={mapW * 1.7} />
            <View className="mt-1 flex-row justify-center" style={{ gap: 6 }}>
              {PLAZAS.map((p, i) => (
                <Pressable key={p.name} onPress={() => setPlaza(i)} className="rounded-full px-3 py-1.5" style={{ backgroundColor: plaza === i ? GOLD : "rgba(255,255,255,0.14)" }}>
                  <Text className="font-body text-xs font-bold" style={{ color: plaza === i ? "#2A1E30" : "#fff" }}>
                    {p.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
        {s.pics && (
          <View className="mt-4 flex-row justify-between" style={{ gap: 6 }}>
            {s.pics.map(([b, label]) => (
              <View key={b} className="items-center" style={{ flex: 1 }}>
                {PARTY_ICON[b] && <SvgXml xml={PARTY_ICON[b]} width={100} height={84} />}
                <Text className="text-center font-body text-[11px] font-extrabold" style={{ color: "#2A1E30" }}>
                  {label}
                </Text>
              </View>
            ))}
          </View>
        )}
        {at === 1 && (
          <View className="mt-4 items-center">
            <SvgXml xml={PARTY_STICKER.prize.svg} width={70} height={84} />
            <Text className="mt-1 text-center font-body text-xs font-bold" style={{ color: "#6B5B44" }}>
              This party's minted edition: "{PRIZE_NAME}"
            </Text>
          </View>
        )}
      </Card>
      <View className="mt-4 flex-row justify-center" style={{ gap: 6 }}>
        {steps.map((_, i) => (
          <View key={i} style={{ width: i === at ? 18 : 8, height: 8, borderRadius: 4, backgroundColor: i === at ? GOLD : "rgba(255,255,255,0.3)" }} />
        ))}
      </View>
      <View style={{ marginTop: 16 }}>
        <Btn label={last ? "Let's go!" : "Next"} onPress={() => (last ? onDone() : setAt(at + 1))} />
      </View>
    </PartyScreen>
  );
}
