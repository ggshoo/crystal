import { useEffect, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop, SvgXml } from "react-native-svg";

import {
  Body,
  Bubble,
  Card,
  GOLD,
  Host,
  INK,
  MarketSign,
  PartyScreen,
  RED,
  GlassCards,
} from "@/components/party/ui";
import { PointsRule } from "@/components/party/PlayFee";
import { CraftTableArt } from "@/components/party/CraftTableArt";
import { WearingGrape } from "@/components/WearingGrape";
import { friendGrapes, type Grape } from "@/lib/grape";
import {
  BOOTH_NAME,
  type Booth,
  earn,
  guests,
  partyStickerId,
  SLOT_STICKER,
} from "@/lib/party";
import { BoothLife } from "@/components/party/PlazaMap";
import { PARTY_ICON, PARTY_STICKER } from "@/lib/partyArt";

/** Crystal — the frame every booth shares: its host, a line, the title (2026-12-16). */
export function BoothShell({
  booth,
  line,
  children,
  bg,
}: {
  booth: Booth;
  line: string;
  children: ReactNode;
  bg?: string;
}) {
  const { width, height } = useWindowDimensions();
  // The host is 3 times bigger on the web (2026-12-20): 216 instead of 72.
  // Phones get a little bigger too, and keep room for the bubble.
  const web = Platform.OS === "web" && width >= 600;
  const hostSize = web ? 216 : 96;
  // The host talks you through the booth (2026-12-20): the bubble shows one
  // sentence at a time, then how to play. Tap the bubble for the next line.
  const talk = [...sentences(line), ...(HOW_TO[booth] ?? [])];
  const [at, setAt] = useState(0);
  const say = talk[Math.min(at, talk.length - 1)];
  const last = at >= talk.length - 1;
  const tapWord = Platform.OS === "web" ? "Click" : "Tap";
  // The booth is the background (2026-12-17): big, centered behind the whole
  // page, and it stays put while you scroll. Cards are a little see-through.
  const artH = Math.min(height * 0.62, (Math.min(width, 900) * 1.15 * 150) / 180);
  const big = (artH * 180) / 150;
  const backdrop = (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", overflow: "hidden" }}>
      {/* Near the top, so it shows behind the sign and the host (2026-12-17). */}
      <View style={{ width: big, height: artH, marginTop: Math.max(28, height * 0.04) }}>
        <View
          style={{
            position: "absolute",
            left: big * 0.1,
            top: big * 0.12,
            width: big * 0.8,
            height: big * 0.6,
            borderRadius: big,
            backgroundColor: "#FFD86B",
            opacity: 0.18,
          }}
        />
        <BoothLife booth={booth} size={big}>
          {booth === "craft" ? (
            <CraftTableArt width={big} height={artH} />
          ) : PARTY_ICON[booth] ? (
            <SvgXml xml={PARTY_ICON[booth]} width={big} height={artH} />
          ) : null}
        </BoothLife>
      </View>
      {/* A dark wash that starts clear at the top, so the top of the booth
          shows in full, and deepens lower down where the cards are. */}
      <Svg style={{ position: "absolute", left: 0, top: 0 }} width={width} height={height}>
        <Defs>
          <LinearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#141232" stopOpacity={0} />
            <Stop offset="0.3" stopColor="#141232" stopOpacity={0} />
            <Stop offset="0.6" stopColor="#141232" stopOpacity={0.3} />
            <Stop offset="1" stopColor="#141232" stopOpacity={0.4} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#wash)" />
      </Svg>
    </View>
  );
  return (
    <PartyScreen backLabel="← Party map" bg={bg} backdrop={backdrop} band>
      {/* Room at the top for the booth to peek out above the sign (2026-12-17).
          Less on the web, where the bigger host takes the room. */}
      <View style={{ height: web ? Math.min(110, height * 0.12) : Math.min(150, height * 0.18) }} />
      <MarketSign>{BOOTH_NAME[booth]}</MarketSign>
      {/* The host, small, with what they say beside them. */}
      <View style={{ flexDirection: "row", alignItems: "flex-end", marginTop: 6 }}>
        <View style={{ marginLeft: web ? -24 : -8, marginBottom: -4 }}>
          <Host booth={booth} size={hostSize} />
        </View>
        <View style={{ flex: 1, marginLeft: web ? -10 : -2, marginBottom: web ? hostSize * 0.45 : 18 }}>
          <Pressable
            onPress={() => setAt((v) => (v >= talk.length - 1 ? 0 : v + 1))}
            disabled={talk.length < 2}
            accessibilityRole="button"
            accessibilityHint={last ? "Start again" : "Next tip"}
          >
            <Bubble>{say}</Bubble>
            {talk.length > 1 && (
              <View style={{ alignSelf: "flex-start", marginTop: 5, marginLeft: 10, backgroundColor: "rgba(20,18,50,0.85)", borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3 }}>
                <Text className="font-body text-xs font-bold" style={{ color: "#FFD86B" }}>
                  {last ? `↺ ${tapWord} to hear it again` : `${tapWord} for more ▸  ${at + 1}/${talk.length}`}
                </Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>
      <GlassCards.Provider value>
        <View style={{ marginTop: 10, gap: 12 }}>
          <PointsRule booth={booth} />
          {children}
        </View>
      </GlassCards.Provider>
    </PartyScreen>
  );
}

/** A host's line, one sentence at a time. */
export function sentences(line: string): string[] {
  return line.match(/[^.!?]+[.!?]+["”]?|[^.!?]+$/g)?.map((x) => x.trim()).filter(Boolean) ?? [line];
}

/** How to play each booth, in the host's words (2026-12-20). Short lines. */
const HOW_TO: Partial<Record<Booth, string[]>> = {
  gluhwein: [
    "Tap an ingredient to throw it in the pot. Tap it again to take it out.",
    `${Platform.OS === "web" ? "Hover over" : "Press and hold"} an ingredient to see what it is.`,
    "You have 1 minute. Then I taste it!",
    "Each try costs 5 points. The right recipe gets 30.",
    "Get Easy right, then try Advanced: the right amount of each.",
  ],
  cheese: [
    "Orders pop up at the top. Each one shows what goes on the plate.",
    "1. Tap a crate for the base: potatoes, baguette or flatbread.",
    "2. Flammkuchen only: add cured meat and apple jam.",
    "3. Tap the cheese to scrape it on. Every dish gets cheese last.",
    "The cheese takes 4 seconds to melt again. Start the next plate while you wait.",
    "4. Tap Serve. Made a mistake? Tap the bin to start over.",
    "Fill an order before its timer runs out. 10 orders gets the sticker.",
  ],
  rink: [
    `Tap Left and Right to switch lanes${Platform.OS === "web" ? ", or use the arrow keys" : ""}.`,
    "Dodge everyone on the ice. Grab 🥨 and 🍟 for +25.",
    "Each run costs 10 points. You earn 1 point for every 25 you score.",
  ],
  match: [
    "Tap two cards to flip them over.",
    "Same grape color? They stay. Match them all before the clock runs out.",
    "Each match costs 10 points. The faster you finish, the more you earn.",
  ],
  trivia: [
    "Pick Easy or Hard. Each game costs 10 points.",
    "Answer 10 questions. Right answers earn 5 points on Easy, 10 on Hard.",
  ],
  gifts: ["Pick an ornament and hang it on the tree.", "Then open your gift!"],
  santa: ["Tap Open to see your gift and the note.", "Then say thank you to your Secret Santa."],
  soup: [
    "Pick one of your daily stickers and give it.",
    "You get 50 points, and Crystal gives $1 to the Varwick Warming Center.",
    "After you give, make a soup bowl sticker for your card.",
  ],
  wish: ["Type your prayer or wish.", "Tap Place your candle, then tap an empty cup.", "Tap a lit candle to read someone's wish."],
  fondue: ["Pick up to 3 treats, top to bottom.", "Pick a dip, then tap Dip it!", "Your stick becomes a sticker. One a day."],
  booth: ["Pick props and a face for each of your 4 photos.", "Your friends join at the end.", "Your strip becomes a sticker for your card."],
  craft: ["Pick a base sticker.", "Draw on it with the pens. Tap Undo if you slip.", "Print it. You can make one a day."],
  cabin: ["Tap Trade to swap your points for a sticker.", "Rarer stickers cost more."],
  center: ["Games cost 10 points. Give a sticker at the Soup Kitchen to get 50.", "Fill all 9 spots on your party card for the prize."],
};

/** A host's line, cut to its first sentence when it's long. */
export function splitLine(line: string): [string, string] {
  if (line.length <= 70) return [line, ""];
  const m = line.match(/^(.+?[.!?])\s+(.+)$/s);
  if (!m || m[1].length < 8) return [line, ""];
  return [m[1], m[2]];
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

export function EarnedSticker({
  slot,
  onClose,
}: {
  slot: string;
  onClose?: () => void;
}) {
  const a = PARTY_STICKER[SLOT_STICKER[slot]];
  if (!a) return null;
  return (
    <Card
      style={{
        alignItems: "center",
        backgroundColor: "#FFF3DD",
        borderWidth: 2,
        borderColor: GOLD,
      }}
    >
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
  const [result, setResult] = useState<{ owner: string; friends: Grape[] } | null>(null);
  useEffect(() => {
    if (!me) return;
    let active = true;
    void Promise.all([guests(), friendGrapes()]).then(([guestsHere, grapes]) => {
      if (!active) return;
      const friends = guestsHere
        .filter((guest) => guest.user_id !== me)
        .map((guest) => grapes.get(guest.user_id))
        .filter((grape): grape is Grape => !!grape);
      setResult({ owner: me, friends });
    }).catch(() => {
      if (active) setResult({ owner: me, friends: [] });
    });
    return () => { active = false; };
  }, [me]);
  return result && result.owner === me ? result.friends : null;
}

/** Pick one friend at the party. */
export function FriendPicker({
  friends,
  value,
  onChange,
}: {
  friends: Grape[];
  value: string | null;
  onChange: (id: string) => void;
}) {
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
          <Pressable
            key={f.id}
            onPress={() => onChange(f.id)}
            className="items-center rounded-2xl px-2 py-2"
            style={{
              width: 76,
              backgroundColor: on ? "#EFE7F8" : "#fff",
              borderWidth: 2,
              borderColor: on ? "#8E5CB8" : "#EFE6D6",
            }}
          >
            <WearingGrape
              color={f.color}
              sticker={f.sticker}
              x={f.x}
              y={f.y}
              size={36}
            />
            <Text
              numberOfLines={1}
              className="mt-1 font-body text-xs font-bold"
              style={{ color: INK }}
            >
              {f.name.split(" ")[0]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
