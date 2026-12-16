import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { ArtSticker } from "@/components/ArtSticker";
import { BoothShell, EarnedSticker, FriendPicker, useEarn, useFriendsHere } from "@/components/party/BoothShell";
import { MayorGuide } from "@/components/party/MayorGuide";
import { Body, Btn, Card, GOLD, INK, Kicker, NAVY, RED, SUB } from "@/components/party/ui";
import { addEvent, events, myCard, myGifts, myPoints, myTrades, openGift, type PartyEvent, type SantaGift, thankSanta, trade } from "@/lib/party";
import { PARTY_STICKER } from "@/lib/partyArt";
import { setQuiet } from "@/lib/partySound";
import { useAuthStore } from "@/store/useAuthStore";

const useMe = () => useAuthStore((s) => s.user);

/** Things friends did here (for this booth), newest first. */
function useBoothEvents(kind: string) {
  const [list, setList] = useState<PartyEvent[]>([]);
  const reload = async () => setList((await events(200)).filter((e) => e.kind === kind));
  useEffect(() => {
    void reload();
  }, [kind]);
  return { list, reload };
}

// ─── Gift Tree: a free gift sticker for every guest ─────────────────────────
export function GiftTree() {
  const { got, claim } = useEarn();
  const [had, setHad] = useState<boolean | null>(null);
  useEffect(() => {
    void myCard().then((c) => setHad(c.has("gifts")));
  }, []);
  return (
    <BoothShell booth="gifts" line="Woof! Merry Christmas! There's a present under the tree with your name on it.">
      {got || had ? (
        <EarnedSticker slot="gifts" />
      ) : (
        <Card style={{ alignItems: "center" }}>
          <Text style={{ fontSize: 64 }}>🎁</Text>
          <Body center style={{ marginTop: 6 }}>
            Everyone gets one gift from the tree.
          </Body>
          <View style={{ marginTop: 12, alignSelf: "stretch" }}>
            <Btn label="Open your gift" onPress={() => void claim("gifts")} disabled={had === null} />
          </View>
        </Card>
      )}
    </BoothShell>
  );
}

// ─── Secret Santa: open your friend's gift and note ─────────────────────────
export function SecretSanta() {
  const { got, claim } = useEarn();
  const [gifts, setGifts] = useState<SantaGift[] | null>(null);
  const [opened, setOpened] = useState<SantaGift | null>(null);
  const reload = async () => setGifts(await myGifts());
  useEffect(() => {
    void reload();
  }, []);
  const open = async (g: SantaGift) => {
    await openGift(g.giver);
    setOpened({ ...g, opened_at: new Date().toISOString() });
    await claim("santa");
    await reload();
  };
  return (
    <BoothShell booth="santa" line="Ho ho ho! Somebody wrapped something special for you.">
      {opened && (
        <Card style={{ alignItems: "center" }}>
          <ArtSticker id={opened.sticker} size={110} />
          <Text className="mt-2 font-display text-xl" style={{ color: INK }}>
            From {opened.giver_name ?? "a friend"}
          </Text>
          {!!opened.note && <Body center style={{ marginTop: 6, fontStyle: "italic" }}>{`"${opened.note}"`}</Body>}
          <Body center style={{ marginTop: 6, fontSize: 13, color: SUB }}>
            It's in your sticker book now.
          </Body>
          <View style={{ marginTop: 10, alignSelf: "stretch" }}>
            <Btn
              label="Say thank you 💌"
              color={NAVY}
              onPress={() => {
                void thankSanta(opened.giver);
                setOpened(null);
              }}
            />
          </View>
        </Card>
      )}
      {got && <EarnedSticker slot="santa" />}
      {gifts === null ? null : gifts.length === 0 ? (
        <Card>
          <Body>No gift for you yet. Your Secret Santa might still be wrapping it. Check back later!</Body>
        </Card>
      ) : (
        gifts.map((g) => (
          <Card key={g.giver} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Text style={{ fontSize: 40 }}>{g.opened_at ? "🎀" : "🎁"}</Text>
            <View style={{ flex: 1 }}>
              <Text className="font-body text-base font-bold" style={{ color: INK }}>
                {g.opened_at ? `From ${g.giver_name ?? "a friend"}` : "A gift for you"}
              </Text>
              {g.opened_at && !!g.note && (
                <Text className="font-body text-sm" style={{ color: SUB }} numberOfLines={2}>
                  "{g.note}"
                </Text>
              )}
            </View>
            {!g.opened_at && (
              <Pressable onPress={() => void open(g)} className="rounded-full px-4 py-2" style={{ backgroundColor: RED }}>
                <Text className="font-body text-sm font-bold text-white">Open</Text>
              </Pressable>
            )}
          </Card>
        ))
      )}
    </BoothShell>
  );
}

// ─── A booth where you do something for a friend ────────────────────────────
function ForAFriend({
  booth,
  line,
  kind,
  slot,
  verb,
  done,
  extra,
  quiet,
}: {
  booth: "soup" | "wish" | "gluhwein";
  line: string;
  kind: string;
  slot: string;
  verb: string;
  done: (name: string) => string;
  extra?: (v: string, set: (v: string) => void) => React.ReactNode;
  quiet?: boolean;
}) {
  const me = useMe();
  const friends = useFriendsHere(me?.id);
  const { got, claim } = useEarn();
  const { list, reload } = useBoothEvents(kind);
  const [pick, setPick] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (quiet) setQuiet(true);
    return () => setQuiet(false);
  }, [quiet]);
  if (!me) return null;
  const name = (id: string | null) => (id === me.id ? "you" : (friends.find((f) => f.id === id)?.name ?? "a friend").split(" ")[0]);
  const go = async () => {
    if (!pick) return;
    const ok = await addEvent(me.id, kind, booth, pick, text.trim() ? { text: text.trim().slice(0, 120) } : {});
    if (ok) {
      setMsg(done(name(pick)));
      await claim(slot);
      await reload();
      setPick(null);
      setText("");
    } else setMsg("That didn't work. Try again.");
  };
  const forMe = list.filter((e) => e.target === me.id);
  return (
    <BoothShell booth={booth} line={line} bg={quiet ? "#1A1830" : undefined}>
      {got && <EarnedSticker slot={slot} />}
      <Card>
        <Kicker color={RED}>{verb}</Kicker>
        <View style={{ marginTop: 10 }}>
          <FriendPicker friends={friends} value={pick} onChange={setPick} />
        </View>
        {extra?.(text, setText)}
        <View style={{ marginTop: 12 }}>
          <Btn label={pick ? `${verb} for ${name(pick)}` : "Pick a friend"} onPress={() => void go()} disabled={!pick} />
        </View>
        {!!msg && <Body center style={{ marginTop: 8, color: "#3F6B4C", fontWeight: "700" }}>{msg}</Body>}
      </Card>
      {forMe.length > 0 && (
        <Card>
          <Kicker color={RED}>For you</Kicker>
          {forMe.slice(0, 8).map((e) => (
            <Body key={e.id} style={{ marginTop: 6 }}>
              <Text style={{ fontWeight: "700" }}>{name(e.user_id)}</Text>
              {kind === "soup" ? " served you a bowl 🍲" : kind === "candle" ? " lit a candle for you 🕯" : " raised a mug to you 🍷"}
              {typeof e.data?.text === "string" ? `: "${e.data.text}"` : ""}
            </Body>
          ))}
        </Card>
      )}
    </BoothShell>
  );
}

export const SoupKitchen = () => (
  <ForAFriend booth="soup" line="Soup's on! Pick a friend and I'll ladle them a warm bowl." kind="soup" slot="soup" verb="Serve a bowl" done={(n) => `A warm bowl is on its way to ${n} 🍲`} />
);

const HOPES = ["Peace in your heart this Christmas", "Rest and joy in the new year", "Good health for you and yours", "May you feel loved"];
export const ChristmasWish = () => (
  <ForAFriend
    booth="wish"
    line="Welcome. This is a quiet place. Light a candle and say a hope or a prayer for a friend."
    kind="candle"
    slot="wish"
    verb="Light a candle"
    quiet
    done={(n) => `Your candle for ${n} is lit 🕯`}
    extra={(v, set) => (
      <View style={{ marginTop: 12 }}>
        <Text className="font-body text-xs font-bold" style={{ color: SUB }}>
          A hope or prayer (optional)
        </Text>
        <View className="mt-2 flex-row flex-wrap" style={{ gap: 6 }}>
          {HOPES.map((h) => (
            <Pressable key={h} onPress={() => set(h)} className="rounded-full px-3 py-1.5" style={{ backgroundColor: v === h ? "#2B2A5E" : "#fff", borderWidth: 1, borderColor: "#E2D7C4" }}>
              <Text className="font-body text-xs font-bold" style={{ color: v === h ? "#fff" : INK }}>
                {h}
              </Text>
            </Pressable>
          ))}
        </View>
        <TextInput value={v} onChangeText={set} maxLength={120} placeholder="Or write your own" className="mt-2 rounded-2xl px-3 py-2.5 font-body text-base" style={{ backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#E2D7C4", color: INK }} />
      </View>
    )}
  />
);

export const Gluhwein = () => (
  <ForAFriend booth="gluhwein" line="Ah, a cold night! Have a warm mug, my friend, and raise it to someone." kind="toast" slot="gluhwein" verb="Raise a mug" done={(n) => `Prost! You raised a mug to ${n} 🍷`} />
);

// ─── Chocolate Fondue: dip a stick, it becomes a sticker ────────────────────
const DIPS = [
  { k: "strawberry", label: "Strawberry", c: "#E0603C" },
  { k: "banana", label: "Banana", c: "#F4D06B" },
  { k: "marshmallow", label: "Marshmallow", c: "#FFF3DD" },
  { k: "pretzel", label: "Pretzel", c: "#B07A46" },
];
export function Fondue() {
  const me = useMe();
  const { got, claim } = useEarn();
  const { list, reload } = useBoothEvents("fondue_stick");
  const [pick, setPick] = useState(DIPS[0].k);
  if (!me) return null;
  const mine = list.some((e) => e.user_id === me.id);
  const dip = async () => {
    if (await addEvent(me.id, "fondue_stick", "fondue", null, { dip: pick })) {
      await claim("fondue");
      await reload();
    }
  };
  return (
    <BoothShell booth="fondue" line="Oops, I fell in a little. Grab a stick and dip it in the big pot!">
      {(got || mine) && <EarnedSticker slot="fondue" />}
      {!mine && (
        <Card>
          <Kicker color={RED}>Pick something to dip</Kicker>
          <View className="mt-3 flex-row flex-wrap" style={{ gap: 8 }}>
            {DIPS.map((d) => (
              <Pressable key={d.k} onPress={() => setPick(d.k)} className="flex-row items-center rounded-full px-3 py-2" style={{ gap: 6, backgroundColor: pick === d.k ? "#2B2A5E" : "#fff", borderWidth: 1, borderColor: "#E2D7C4" }}>
                <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: d.c, borderWidth: 1, borderColor: INK }} />
                <Text className="font-body text-sm font-bold" style={{ color: pick === d.k ? "#fff" : INK }}>
                  {d.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={{ marginTop: 12 }}>
            <Btn label="Dip it! 🍫" onPress={() => void dip()} />
          </View>
        </Card>
      )}
      <Card>
        <Kicker color={RED}>In the pot</Kicker>
        <Body style={{ marginTop: 6 }}>{list.length ? `${list.length} stick${list.length === 1 ? "" : "s"} dipped by you and your friends.` : "Be the first to dip!"}</Body>
      </Card>
    </BoothShell>
  );
}

// ─── Sticker Booth: props and a backdrop, then a strip of 4 ─────────────────
const PROPS = ["🎅", "🦌", "🎀", "⛄️", "🧣", "👓"];
const BACKS = ["#B5443A", "#4E7E5C", "#2B2A5E", "#F2D27A"];
export function StickerBooth() {
  const me = useMe();
  const { got, claim } = useEarn();
  const [prop, setProp] = useState(PROPS[0]);
  const [back, setBack] = useState(BACKS[0]);
  const [snap, setSnap] = useState(false);
  if (!me) return null;
  const take = async () => {
    setSnap(true);
    await addEvent(me.id, "booth_strip", "booth", null, { prop, back });
    await claim("booth");
  };
  return (
    <BoothShell booth="booth" line="Say cheese! Pick a prop and a backdrop. I'll print you a strip.">
      {got && <EarnedSticker slot="booth" />}
      <Card>
        <Kicker color={RED}>{snap ? "Your sticker strip" : "Strike a pose"}</Kicker>
        <View className="mt-3 flex-row justify-center" style={{ gap: 6 }}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={{ width: 62, height: 78, borderRadius: 10, backgroundColor: back, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: "#fff", transform: [{ rotate: `${(i - 1.5) * 2}deg` }] }}>
              <Text style={{ fontSize: 30 }}>{i % 2 ? prop : "🍇"}</Text>
            </View>
          ))}
        </View>
        {!snap && (
          <>
            <View className="mt-4 flex-row flex-wrap justify-center" style={{ gap: 6 }}>
              {PROPS.map((p) => (
                <Pressable key={p} onPress={() => setProp(p)} className="items-center justify-center rounded-xl" style={{ width: 44, height: 44, backgroundColor: prop === p ? "#EFE7F8" : "#fff", borderWidth: 2, borderColor: prop === p ? "#8E5CB8" : "#EFE6D6" }}>
                  <Text style={{ fontSize: 22 }}>{p}</Text>
                </Pressable>
              ))}
            </View>
            <View className="mt-3 flex-row justify-center" style={{ gap: 8 }}>
              {BACKS.map((b) => (
                <Pressable key={b} onPress={() => setBack(b)} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: b, borderWidth: back === b ? 3 : 1, borderColor: back === b ? INK : "#E2D7C4" }} />
              ))}
            </View>
            <View style={{ marginTop: 14 }}>
              <Btn label="Snap! 📸" onPress={() => void take()} />
            </View>
          </>
        )}
        <Body center style={{ marginTop: 10, fontSize: 12, color: SUB }}>
          One strip a day during the party.
        </Body>
      </Card>
    </BoothShell>
  );
}

// ─── Cocoa Cabin: trade points for stickers ─────────────────────────────────
const SHOP: { item: string; cost: number }[] = [
  { item: "cane", cost: 60 },
  { item: "mitten", cost: 80 },
  { item: "skatestar", cost: 100 },
  { item: "globe", cost: 150 },
  { item: "deer", cost: 200 },
  { item: "bear", cost: 300 },
];
export function CocoaCabin() {
  const [pts, setPts] = useState<number | null>(null);
  const [owned, setOwned] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<string | null>(null);
  const reload = async () => {
    const [p, t] = await Promise.all([myPoints(), myTrades()]);
    setPts(p);
    setOwned(new Set(t));
  };
  useEffect(() => {
    void reload();
  }, []);
  const buy = async (item: string, cost: number) => {
    const r = await trade(item, cost);
    if (typeof r === "number") {
      setMsg(`It's yours! ${r} points left.`);
      await reload();
    } else setMsg(r.includes("enough") ? "Not enough points yet. Play a game!" : "That didn't work. Try again.");
  };
  return (
    <BoothShell booth="cabin" line="Mmm, cocoa! Trade your game points for stickers here.">
      <Card>
        <View className="flex-row items-center justify-between">
          <Kicker color={RED}>Your points</Kicker>
          <Text className="font-display text-2xl" style={{ color: INK }}>
            ⭐ {pts ?? "…"}
          </Text>
        </View>
        {!!msg && <Body style={{ marginTop: 6, fontWeight: "700" }}>{msg}</Body>}
      </Card>
      <View className="flex-row flex-wrap" style={{ gap: 10 }}>
        {SHOP.map(({ item, cost }) => {
          const a = PARTY_STICKER[`cabin-${item}`];
          const have = owned.has(item);
          const can = (pts ?? 0) >= cost;
          return (
            <View key={item} style={{ width: "47%", backgroundColor: "#FFF9EE", borderRadius: 20, padding: 12, alignItems: "center" }}>
              {a && <SvgXml xml={a.svg} width={64} height={64} />}
              <Text className="mt-1 font-body text-sm font-bold" style={{ color: INK }}>
                {a?.name}
              </Text>
              <Text className="font-body text-xs font-bold" style={{ color: SUB }}>
                {cost} points
              </Text>
              <Pressable disabled={have || !can} onPress={() => void buy(item, cost)} className="mt-2 rounded-full px-4 py-2" style={{ backgroundColor: have ? "#E5F0E6" : can ? RED : "#E2D7C4" }}>
                <Text className="font-body text-xs font-bold" style={{ color: have ? "#3F6B4C" : can ? "#fff" : SUB }}>
                  {have ? "Yours ✓" : "Trade"}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </BoothShell>
  );
}

// ─── Community Center: the Mayor, the guide, the card ───────────────────────
export function CommunityCenter() {
  const router = useRouter();
  const [guide, setGuide] = useState(false);
  const [at, setAt] = useState(0);
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    void myCard().then((c) => setN([...c].filter((s) => s !== "prize" && s !== "trivia" && s !== "fondue").length));
  }, []);
  if (guide)
    return (
      <MayorGuide
        at={at}
        setAt={setAt}
        day={1}
        replay
        onDone={() => {
          setGuide(false);
          setAt(0);
        }}
      />
    );
  return (
    <BoothShell booth="center" line={n === null ? "Ahoj! Welcome back!" : n >= 9 ? "You filled your card! Come get your prize." : `You've filled ${n} of 9. Keep going, friend!`}>
      <Btn label="🎟 Your party card" color={GOLD} text={INK} onPress={() => router.push("/party/card")} />
      <Btn label="Mayor Vienka's guide" color="#fff" text={INK} onPress={() => setGuide(true)} />
      <Card>
        <Kicker color={RED}>How the party works</Kicker>
        {[
          "Check in each day to walk in.",
          "Every booth has a sticker for your party card. Fill all 9 for the prize.",
          "Games earn points. Trade them at the Cocoa Cabin.",
          "Party score: 1 per sticker, plus 10, 6 or 3 for 1st, 2nd or 3rd in a game.",
        ].map((t) => (
          <Body key={t} style={{ marginTop: 6 }}>
            • {t}
          </Body>
        ))}
      </Card>
    </BoothShell>
  );
}

