import { useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { Body, Bubble, Card, GOLD, Host, INK, LinkBtn, RED, SUB } from "@/components/party/ui";
import { POINTS_RULE } from "@/components/party/PlayFee";
import { SheetScreen } from "@/components/party/Sheet";
import { CraftTableArt } from "@/components/party/CraftTableArt";
import { WearingGrape } from "@/components/WearingGrape";
import { friendGrapes, type Grape } from "@/lib/grape";
import {
  BOOTH_NAME,
  type Booth,
  boothLog,
  type BoothLogRow,
  earn,
  guests,
  partyStickerId,
  SLOT_STICKER,
} from "@/lib/party";
import { BoothLife } from "@/components/party/PlazaMap";
import { PARTY_ICON, PARTY_STICKER } from "@/lib/partyArt";
import { PARTY_ECONOMY } from "@/lib/partyEconomy";
import { ArtSticker } from "@/components/ArtSticker";
import { cabinSticker } from "@/lib/cabinArt";
import { ornamentArt } from "@/lib/treeOrnaments";

/** Crystal: the frame every booth shares (2026-12-16, redone 2026-12-21): the
 *  booth and its host on the night sky, then the sheet. The host's how-to and
 *  the points rule are behind the (i). */
export function BoothShell({
  booth,
  line,
  children,
  sky,
  playing,
}: {
  booth: Booth;
  /** One short line under the title. */
  line: string;
  children: ReactNode;
  sky?: [string, string];
  /** A game is on, so it gets the whole screen. */
  playing?: boolean;
}) {
  const router = useRouter();
  const rule = POINTS_RULE[booth];
  const steps = HOW_TO[booth] ?? [];
  // The host talks you through it one line at a time; tap the bubble for the
  // next (back 2026-12-26, first added 2026-12-20).
  const talk = [HELLO[booth], ...steps].filter((x): x is string => !!x);
  const [at, setAt] = useState(0);
  // After the last line the bubble goes away; tap the host to hear it all
  // again (2026-12-26, Gigi).
  const [quiet, setQuiet] = useState(false);
  return (
    <SheetScreen
      title={BOOTH_NAME[booth]}
      line={line}
      sky={sky}
      playing={playing}
      back={() => (router.canGoBack() ? router.back() : router.replace("/party"))}
      art={(w, h) => {
        const size = Math.min(w * 0.96, (h * 180) / 150);
        const art = (size * 150) / 180;
        // Bigger hosts who do the talking (2026-12-26): what they say sits in
        // a speech bubble beside them in the picture, on web and phones.
        const host = h * 0.46;
        const hostLeft = Math.max(4, (w - size) / 2 - host * 0.55);
        const bubbleLeft = hostLeft + host * 0.78;
        const said = talk[Math.min(at, talk.length - 1)];
        const last = at >= talk.length - 1;
        return (
          <>
            <View pointerEvents="none" style={{ position: "absolute", left: (w - size) / 2, top: h - art + 4 }}>
              <BoothLife booth={booth} size={size}>
                {booth === "craft" ? <CraftTableArt width={size} height={art} /> : PARTY_ICON[booth] ? <SvgXml xml={PARTY_ICON[booth]} width={size} height={art} /> : null}
              </BoothLife>
            </View>
            {/* A Wanted poster pinned by the Glühwein stall (2026-12-26, Gigi). */}
            {booth === "gluhwein" && (
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  right: Math.max(10, (w - size) / 2 + size * 0.03),
                  bottom: 16,
                  width: Math.min(104, Math.max(80, size * 0.24)),
                  transform: [{ rotate: "4deg" }],
                  backgroundColor: "#F3E2BF",
                  borderWidth: 2,
                  borderColor: INK,
                  borderRadius: 4,
                  paddingVertical: 6,
                  paddingHorizontal: 6,
                  alignItems: "center",
                }}
              >
                <View style={{ position: "absolute", top: -5, width: 9, height: 9, borderRadius: 5, backgroundColor: RED, borderWidth: 1.5, borderColor: INK }} />
                <Text className="font-display" style={{ color: RED, fontSize: 15, fontWeight: "900", letterSpacing: 0.5 }}>WANTED</Text>
                <Text className="font-body" style={{ color: INK, fontSize: 10, fontWeight: "700", textAlign: "center", lineHeight: 13 }}>
                  Apprentice to keep the old recipe alive
                </Text>
              </View>
            )}
            <Pressable
              onPress={() => {
                setAt(0);
                setQuiet(false);
              }}
              disabled={!quiet || !talk.length}
              accessibilityRole="button"
              accessibilityLabel="Hear the host again"
              style={{ position: "absolute", left: hostLeft, bottom: -host * 0.06 }}
            >
              <Host booth={booth} size={host} />
            </Pressable>
            {!!said && !quiet && (
              <Pressable
                onPress={() => (last ? setQuiet(true) : setAt((v) => v + 1))}
                accessibilityRole="button"
                accessibilityHint={last ? "Close" : "Next line"}
                style={{ position: "absolute", left: bubbleLeft, top: 50, width: Math.min(w - bubbleLeft - 10, 340) }}
              >
                <View style={{ backgroundColor: "#FFF9EE", borderRadius: 18, borderWidth: 2, borderColor: INK, paddingHorizontal: 12, paddingVertical: 9, paddingRight: 26 }}>
                  <Text className="font-display" style={{ color: INK, fontSize: w < 420 ? 14 : 16, lineHeight: w < 420 ? 19 : 22 }}>
                    {said}
                  </Text>
                  {/* No words, just a quiet ▸ in the corner, like a storybook page
                      turn: the bubble itself is the button (2026-12-26). */}
                  {talk.length > 0 && (
                    <Text style={{ position: "absolute", right: 9, bottom: 6, color: RED, fontSize: 14, fontWeight: "800" }}>{last ? "✓" : "▸"}</Text>
                  )}
                </View>
                <View style={{ position: "absolute", left: 10, top: "100%", marginTop: -8, width: 16, height: 16, backgroundColor: "#FFF9EE", borderLeftWidth: 2, borderBottomWidth: 2, borderColor: INK, transform: [{ rotate: "-45deg" }] }} />
                {talk.length > 1 && (
                  <View className="flex-row" style={{ alignSelf: "flex-end", marginTop: 6, marginRight: 8, gap: 4 }}>
                    {talk.map((_, i) => (
                      <View key={i} style={{ width: i === at ? 12 : 5, height: 5, borderRadius: 3, backgroundColor: i === at ? GOLD : "rgba(255,255,255,0.45)" }} />
                    ))}
                  </View>
                )}
              </Pressable>
            )}
          </>
        );
      }}
      info={
        <>
          {steps.map((t) => (
            <Body key={t}>{t}</Body>
          ))}
          {rule && (
            <Body>
              <Text style={{ fontWeight: "700" }}>Points: </Text>
              {rule.earn}.{rule.more ? ` ${rule.more}` : ""}
              {booth === "soup" || booth === "gluhwein" || booth === "ski" ? "" : ` Each game costs ${PARTY_ECONOMY.gameEntry} to play. Your first ${PARTY_ECONOMY.fullPlaysPerDay} plays a day pay full points, then half, up to ${PARTY_ECONOMY.gameDailyMax} a day here.`}
            </Body>
          )}
        </>
      }
    >
      {children}
      {!playing && <BoothLog booth={booth} />}
    </SheetScreen>
  );
}

/** What the host says first: what the booth is, for people who've never heard of it (2026-12-26). */
const HELLO: Partial<Record<Booth, string>> = {
  // New booths (2026-12-26, Gigi).
  fries: "Frites! In Belgium we fry them twice. That's the secret.",
  ski: "What a storm last night! The whole mountain is fresh snow. Grab your skis!",
  // The lore (2026-12-26, Gigi): an old Glühwein maker needs an apprentice to keep the old taste alive.
  gluhwein: "For fifty winters I have made this market's Glühwein, warm spiced wine. My hands are getting old. I need an apprentice to keep the old taste alive.",
  cheese: "Raclette is melted cheese scraped onto potatoes or bread, a Swiss winter dish. Help me serve it!",
  fondue: "Chocolate fondue: dip treats in warm melted chocolate.",
  soup: "Give me one sticker a day and I'll give you 50 points. Crystal gives $1 to the Varick Warming Center every time.",
  cabin: "These ornament friends are collectibles. Trade your points for one.",
};
/** How many how-to lines the host says out loud; the rest stay behind the (i). */
const SHOW: Partial<Record<Booth, number>> = { gluhwein: 3, cheese: 1, soup: 2, wish: 3, fondue: 3, booth: 1, craft: 1 };

/** How to play each booth, in the host's words (2026-12-20). Short lines. */
const HOW_TO: Partial<Record<Booth, string[]>> = {
  fries: [
    "First fry, low heat: lift the basket when the fries are soft and pale.",
    "They rest a moment. Then the second fry, high heat: lift when golden.",
    "Too soon is soggy, too late is burnt. Then add the sauce they ask for.",
    "Make as many good cones as you can in 60 seconds.",
  ],
  ski: [
    "Tap Left and Right to steer between the tracks.",
    "Snowflakes are 1, hot cocoa is 3, presents are 5.",
    "Hit a tree or a rock and you lose 3 and slow down. You have 45 seconds.",
  ],
  gluhwein: [
    "Show me you know the old recipe. Put the right spices and fruit in the pot.",
    `Tap to add an ingredient, tap again to take it out. ${Platform.OS === "web" ? "Hover over" : "Press and hold"} one to see what it is.`,
    "You have 1 minute, then I taste it. Each try is 5 points.",
    "Level 1, the apprentice test: put the right ingredients in the pot. Get it right and the job is yours, plus 30 points.",
    "Level 2, the master's test: the same recipe, but you pick the right amount of each. 30 more points.",
    "Level 3 opens on the last day: my secret, how to heat it, steep it and serve it. 30 more points.",
  ],
  cheese: [
    "Orders pop up at the top. Each one shows what goes on the plate.",
    "1. Tap a crate for the base: potatoes, baguette or flatbread.",
    "2. Flammkuchen only: add cured meat and apple jam.",
    "3. Tap the cheese to scrape it on. Every dish gets cheese last.",
    "The cheese takes 4 seconds to melt again. Start the next plate while you wait.",
    "Raclette plate: potatoes, cheese. Baguette: bread, cheese. Flammkuchen: flatbread, cured meat, apple jam, cheese.",
    "4. Tap Serve. Made a mistake? Tap the bin to start over.",
    "Fill an order before its timer runs out. 5 orders gets the sticker.",
  ],
  rink: [
    `Tap Left and Right to switch lanes${Platform.OS === "web" ? ", or use the arrow keys" : ""}.`,
    "Dodge everyone on the ice. Grab pretzels and fries for +25.",
  ],
  match: [
    "Tap two cards to flip them over.",
    "Same grape color? They stay. Match them all before the clock runs out.",
    "There are 3 levels, one for each day of the market: 8 pairs, then 10, then 12.",
  ],
  trivia: ["Pick Easy or Hard.", "Get 8 of 10 right for the Trivia Star! Easy gives you 20 seconds a question, Hard gives you 12."],
  gifts: ["Pick an ornament and hang it on the tree. It stays there for everyone to see.", "Tap one that's already hanging to see who placed it.", "Then open your gift!"],
  santa: ["Tap Open to see your gift and the note.", "Then say thank you to your Secret Santa."],
  soup: [
    "Pick one of your daily stickers and give it. It leaves your sticker book.",
    "After you give, make a soup bowl sticker for your card. One each market day.",
    "You can also give 50 points, once. Crystal adds another $1 to the warming center.",
  ],
  wish: ["Type your prayer or wish.", "Tap Place your candle, then tap an empty cup.", "Tap a lit candle to read someone's wish."],
  fondue: ["Pick up to 3 treats, top to bottom.", "Pick a dip, then tap Dip it!", "Your stick becomes a sticker. One a day."],
  booth: ["Tap Start. Each of the 4 photos has a 5-second countdown, so change props and face in between.", "Your friends join at the end. One strip a day.", "Your strip becomes a sticker for your card."],
  craft: ["Pick a sticker, add extras, then tap Draw.", "Tap Save when you're done. One a day!"],
  cabin: ["Collect all 6 ornament characters. Tap one, pick a color, then trade your points for it.", "The rarer ones cost more.", "It goes in your sticker book. You can't change the color later."],
  center: [
    "Check in each day to walk in.",
    "Every booth has a sticker for your party card. Fill all 9 for the prize.",
    "Games cost 10 points to play and earn more. Give a sticker at the Soup Kitchen for 50 points. Crystal gives $1 of real money to the Varick Warming Center in New Haven, CT for each one.",
    "Trade points for ornament stickers at the Collectors' Cabin.",
    "Party score: 1 per sticker, plus 10, 6 or 3 for 1st, 2nd or 3rd in a game.",
  ],
};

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
    <Card style={{ alignItems: "center" }}>
      <SvgXml xml={a.svg} width={120} height={120} />
      <Text className="mt-2 text-center font-display font-bold" style={{ color: INK, fontSize: 23, lineHeight: 29 }}>
        You got the {a.name} sticker!
      </Text>
      <Body center style={{ marginTop: 4, color: SUB }}>
        It's on your party card.
      </Body>
      {onClose && <LinkBtn label="OK" color={RED} onPress={onClose} />}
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
      <Body color={SUB}>
        None of your friends are at the party yet.
      </Body>
    );
  return (
    <View className="flex-row flex-wrap justify-center" style={{ gap: 10 }}>
      {friends.map((f) => {
        const on = value === f.id;
        return (
          <Pressable
            key={f.id}
            onPress={() => onChange(f.id)}
            className="items-center rounded-2xl px-2 py-2"
            style={{
              width: 96,
              borderWidth: 4,
              borderColor: on ? GOLD : "transparent",
            }}
          >
            <WearingGrape
              color={f.color}
              sticker={f.sticker}
              x={f.x}
              y={f.y}
              size={56}
            />
            <Text
              numberOfLines={1}
              className="mt-1 font-body font-bold"
              style={{ color: INK, fontSize: 17 }}
            >
              {f.name.split(" ")[0]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Who's been here and what they did, newest first, any day (2026-12-27, migration 062). Christmas Wish shows no names. */
function BoothLog({ booth }: { booth: Booth }) {
  const [rows, setRows] = useState<BoothLogRow[] | null>(null);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let on = true;
    const load = () => void boothLog(booth).then((r) => on && setRows(r));
    load();
    const t = setInterval(load, 30000);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, [booth]);
  if (!rows) return null;
  const shown = all ? rows : rows.slice(0, 8);
  const wish = booth === "wish";
  return (
    <Card style={{ marginTop: 4 }}>
      <Text className="font-display font-bold" style={{ fontSize: 21, color: INK }}>
        {wish ? "Candles lit" : "Who's been here"}
      </Text>
      {rows.length === 0 ? (
        <Body style={{ marginTop: 4, color: SUB }}>No one yet. Be the first!</Body>
      ) : (
        <View style={{ marginTop: 6, gap: 8 }}>
          {shown.map((row, i) => ({ ...row, what: row.mine ? row.what.replace(/\btheir\b/, "your") : row.what })).map((r, i) => (
            <View key={i} className="flex-row items-center" style={{ gap: 10, minHeight: 36 }}>
              <LogArt art={r.art} />
              <Text className="font-body" style={{ flex: 1, fontSize: 16, lineHeight: 22, color: INK }}>
                {r.first_name ? <Text style={{ fontWeight: "700" }}>{r.mine ? "You" : r.first_name} </Text> : wish ? "Someone " : null}
                {r.what.includes(": $") ? (
                  <>
                    {r.what.split(": $")[0]}{" "}
                    {/* Money raised for Varick in green (2026-12-27, Gigi). */}
                    <Text style={{ color: "#3F6B4C", fontWeight: "700" }}>${r.what.split(": $")[1]}</Text>
                  </>
                ) : (
                  r.what
                )}
              </Text>
              <Text className="font-body" style={{ fontSize: 13, color: SUB }}>
                {whenText(r.at)}
              </Text>
            </View>
          ))}
          {rows.length > 8 && (
            <Pressable onPress={() => setAll((v) => !v)} hitSlop={8} accessibilityRole="button">
              <Text className="font-body font-bold" style={{ fontSize: 15, color: RED }}>
                {all ? "Show less" : `Show all ${rows.length}`}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </Card>
  );
}

function LogArt({ art }: { art: BoothLogRow["art"] }) {
  if (art?.stickers?.length) {
    return (
      <View className="flex-row" style={{ width: art.stickers.length > 1 ? 52 : 36 }}>
        {art.stickers.slice(0, 2).map((id, j) => (
          <View key={id} style={{ marginLeft: j ? -16 : 0 }}>
            <ArtSticker id={id} size={36} />
          </View>
        ))}
      </View>
    );
  }
  if (art?.item) {
    const a = cabinSticker(art.item, art.color ?? undefined);
    if (a) return <SvgXml xml={a.svg} width={36} height={36} />;
  }
  if (art?.ornament) {
    const o = ornamentArt(art.ornament);
    if (o) return <SvgXml xml={o.svg} width={36} height={36} />;
  }
  return null;
}

/** "2:15 PM" today, "Dec 26" before. */
function whenText(at: string): string {
  const d = new Date(at);
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString([], { month: "short", day: "numeric" });
}
