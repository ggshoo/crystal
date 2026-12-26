import type React from "react";
import { useState } from "react";
import { Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { PlazaMap } from "@/components/party/PlazaMap";
import { Bubble, Btn, Card, GOLD, Host, Kicker, PartyScreen } from "@/components/party/ui";
import { boothOpen, type PartyState, PLAZAS, PRIZE_NAME } from "@/lib/party";
import { PARTY_ICON, PARTY_STICKER } from "@/lib/partyArt";

/** Book-style type for the story pages (2026-12-26). */
const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, 'Times New Roman', serif" });
const INK = "#2A1E30";
/** A Boxing Day gift box with 25 points on its tag. */
const GIFT_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-70 -62 140 112"><circle r="54" fill="#FFD86B" opacity=".25"/><g stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"><rect x="-34" y="-8" width="68" height="50" rx="4" fill="#B5443A"/><rect x="-40" y="-22" width="80" height="16" rx="3" fill="#C8352E"/><rect x="-6" y="-22" width="12" height="64" fill="#FFD86B"/><path d="M0 -22 c-10 -22 -34 -12 -16 0 M0 -22 c10 -22 34 -12 16 0" fill="#FFD86B"/><circle cx="44" cy="-30" r="17" fill="#FFF3DD"/></g><text x="44" y="-24" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="17" fill="${INK}">25</text></svg>`;
/** One dollar of real money. */
const DOLLAR_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -40 100 80"><g stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"><rect x="-38" y="-22" width="76" height="44" rx="6" fill="#9CCB8A"/><circle r="14" fill="#E5F0E6"/></g><text x="0" y="6" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="17" fill="#2F5A3A">$1</text></svg>`;
/** The Varwick Warming Center: a warm house with a heart on the door. */
const WARM_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -62 120 112"><circle r="52" fill="#FFD86B" opacity=".3"/><g stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"><rect x="20" y="-44" width="10" height="20" fill="#8A6446"/><path d="M-44 -6 L0 -40 L44 -6 Z" fill="#7A4A3A"/><rect x="-36" y="-6" width="72" height="46" fill="#E8C49A"/><rect x="-28" y="4" width="14" height="12" rx="2" fill="#FFD86B"/><rect x="14" y="4" width="14" height="12" rx="2" fill="#FFD86B"/><rect x="-8" y="12" width="16" height="28" rx="3" fill="#B5443A"/></g><path d="M0 22 c-6 -6 2 -11 0 -4 c-2 -7 6 -2 0 4z" fill="#FFF3DD"/><path d="M25 -48 q-5 -7 0 -12" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;

type Step = {
  title: string;
  text: React.ReactNode;
  give?: { svg: string; label: string };
  pics?: [string, string][];
  art?: { svg: string; label: string }[];
  flow?: boolean;
  prize?: boolean;
  isMap?: boolean;
};

const MAP_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><path d="M6 14 L20 9 L36 14 L50 9 V42 L36 47 L20 42 L6 47 Z" fill="#FFF3DD" stroke="#2A1E30" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 9 V42 M36 14 V47" stroke="#2A1E30" stroke-width="2"/><path d="M10 34 q8 -10 16 -4 t16 -8" fill="none" stroke="#B5443A" stroke-width="2.4" stroke-dasharray="3 3"/><circle cx="42" cy="21" r="3.5" fill="#4E7E5C" stroke="#2A1E30" stroke-width="1.5"/></svg>`;
const CARD_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><rect x="6" y="8" width="44" height="40" rx="6" fill="#FFF3DD" stroke="#2A1E30" stroke-width="2.5"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<circle cx="${16 + (i % 3) * 12}" cy="${19 + Math.floor(i / 3) * 10}" r="3.6" fill="#E2D7C4"/>`).join("")}</svg>`;

/** The Mayor's guide: why we party, then the steps. She hands you your party card and your map. */
export function MayorGuide({ at, setAt, onDone, day, replay, party }: { at: number; setAt: (n: number) => void; onDone: () => void; day: number; replay?: boolean; party?: PartyState | null }) {
  const [peek, setPeek] = useState(false);
  const [plaza, setPlaza] = useState(0);
  const mapW = Math.min(useWindowDimensions().width, 560) - 72;
  const B = ({ children }: { children: React.ReactNode }) => <Text style={{ fontWeight: "800", color: "#2A1E30" }}>{children}</Text>;
  // Storybook (2026-12-26, Gigi approved the mockup): every page has a
  // picture that matches its words. Read it again any time from the
  // Community Center ("Read the Mayor's guide").
  const steps: Step[] = [
    {
      title: "Why we throw sticker parties",
      text: (
        <>
          Crystal hosts sticker parties to celebrate our love of <B>stickers</B> and <B>community</B>. We happen to think both are good for your emotional wholeness and health. After all, stickers are like <B>little works of art you can carry and share</B>.
        </>
      ),
      pics: [
        ["booth", "Sticker Booth"],
        ["craft", "Sticker Craft"],
        ["gifts", "Sharing"],
      ],
    },
    {
      // 25 welcome points for Boxing Day (2026-12-26, migration 049).
      title: "A Boxing Day gift",
      text: (
        <>
          December 26 is <B>Boxing Day</B>, a day of giving after all the gifts. So for your kindness, I'm giving you <B>25 points</B> to enjoy the market. Every game costs <B>10 points to play</B>, and you can win more.
        </>
      ),
      art: [{ svg: GIFT_ICON, label: "+25 points" }],
    },
    {
      title: "Here's your party card",
      text: "Fill all 9 spots with stickers you earn at the booths, and you win this party's minted edition sticker.",
      give: { svg: CARD_ICON, label: "Party card is yours" },
      prize: true,
    },
    {
      title: "Games, fun and prizes",
      text: (
        <>
          Booths are full of <B>games where you earn points or stickers</B>. Trade points for prizes at the <B>Collectors' Cabin</B>. When the market closes, the <B>top 3 scorers win a real sticker</B> mailed to their door, any sticker they pick from their book!
        </>
      ),
      pics: [
        ["match", "Toy Workshop"],
        ["cabin", "Collectors' Cabin"],
        ["center", "Top scorers 👑"],
      ],
    },
    {
      title: "Give at the Soup Kitchen",
      text: (
        <>
          Give one sticker at the <B>Varwick Soup Kitchen</B> and you get <B>50 points</B>. Crystal gives <B>$1 of real money to the Varwick Warming Center in New Haven, CT</B>. Every sticker and point you give there turns into real money that we give away.
        </>
      ),
      art: [
        { svg: PARTY_ICON.soup, label: "Soup Kitchen" },
        { svg: DOLLAR_ICON, label: "$1, real money" },
        { svg: WARM_ICON, label: "Warming Center" },
      ],
      flow: true,
    },
    {
      // Ways we build community (2026-12-26, Gigi): hopes and prayers, gift exchange.
      title: "Ways we build community",
      text: party && !boothOpen(party.party, "santa", day)
        ? "Share your hopes and prayers at St. Christmas Cathedral, and exchange gifts with a friend through Secret Santa. Gifts open on Sunday."
        : "Share your hopes and prayers at St. Christmas Cathedral, and open the gift a friend wrapped for you through Secret Santa.",
      pics: [
        ["wish", "Hopes and prayers"],
        ["santa", "Gift exchange"],
      ],
    },
    {
      title: "And here's your map!",
      text: `Use it to walk into every booth. Tap the names at the bottom to go between Market Square and Village Green. 2 surprise booths open Sunday and 1 more on Monday. We close Monday night.`,
      give: { svg: MAP_ICON, label: "Party map is yours" },
      isMap: true,
    },
    {
      title: "Come back any time",
      text: "This story lives at the Community Center. Visit me there and tap \"Read the Mayor's guide\" whenever you want to read it again.",
      pics: [["center", "Community Center"]],
    },
  ];
  const s = steps[at];
  const last = at === steps.length - 1;
  return (
    <PartyScreen backLabel={at === 0 ? (replay ? "← Back" : "Skip") : "← Back"} back={at === 0 ? onDone : () => setAt(at - 1)}>
      <Kicker center>
        Mayor Vienka's guide · Page {at + 1} of {steps.length}
      </Kicker>
      <View className="mt-3 flex-row items-end" style={{ gap: 10 }}>
        <View className="items-center">
          <Host booth="mayor" size={120} />
          <Text className="font-body text-[11px] font-extrabold" style={{ color: GOLD, marginTop: -4 }}>
            Mayor Vienka
          </Text>
        </View>
        <View style={{ flex: 1, marginBottom: 30 }}>
          <Bubble>{at === 0 ? "Ahoj! Let me read you a little story." : last ? "The end. Have fun!" : "Turn the page with me."}</Bubble>
        </View>
      </View>
      <Card style={{ marginTop: 10, backgroundColor: "#FFF9EE" }}>
        {s.art && (
          <View className="mb-3 flex-row items-center justify-center" style={{ gap: 4 }}>
            {s.art.map((a, i) => (
              <View key={a.label} className="flex-row items-center" style={{ flex: s.flow ? 1 : undefined }}>
                {s.flow && i > 0 && <Text style={{ color: "#B5443A", fontSize: 20, fontWeight: "800", marginRight: 2 }}>→</Text>}
                <View className="items-center" style={{ flex: 1 }}>
                  <SvgXml xml={a.svg} width={s.flow ? 84 : 140} height={s.flow ? 70 : 110} />
                  <Text className="mt-1 text-center font-body text-[11px] font-extrabold" style={{ color: "#2A1E30" }}>
                    {a.label}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
        {s.pics && (
          <View className="mb-3 flex-row justify-center" style={{ gap: 6 }}>
            {s.pics.map(([b, label]) => (
              <View key={b} className="items-center" style={{ flex: 1, maxWidth: 140 }}>
                {PARTY_ICON[b] && <SvgXml xml={PARTY_ICON[b]} width={100} height={84} />}
                <Text className="text-center font-body text-[11px] font-extrabold" style={{ color: "#2A1E30" }}>
                  {label}
                </Text>
              </View>
            ))}
          </View>
        )}
        <Text style={{ fontFamily: SERIF, fontSize: 22, lineHeight: 28, fontWeight: "700", color: "#2A1E30", marginBottom: 8 }}>{s.title}</Text>
        <Text style={{ fontFamily: SERIF, fontSize: 17, lineHeight: 26, color: "#3A2E3E" }}>{s.text}</Text>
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
        {s.prize && (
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
