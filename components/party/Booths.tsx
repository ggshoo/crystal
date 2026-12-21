import { useNavigation, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, Platform, Pressable, Text, TextInput, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { SvgXml } from "react-native-svg";

import { ArtSticker } from "@/components/ArtSticker";
import { CandleStand, PER_STAND, StandPager, standOf } from "@/components/party/CandleStand";
import { BoothShell, EarnedSticker, FriendPicker, useEarn, useFriendsHere } from "@/components/party/BoothShell";
import { PhotoStrip } from "@/components/party/PhotoStrip";
import { GluhweinGame } from "@/components/party/Gluhwein";
import { PropArt, WearingGrape, type Outfit } from "@/components/WearingGrape";
import { MayorGuide } from "@/components/party/MayorGuide";
import { Body, Btn, Card, GOLD, Info, INK, Kicker, NAVY, PartyScreen, RED, SUB, usePageScroll } from "@/components/party/ui";
import { earnedDaily, stickerById, stickerDayOf } from "@/lib/book";
import { giftsFromMe } from "@/lib/social";
import { fetchAllEntries } from "@/lib/history";
import { addEvent, donatePoints, donateSticker, donationError, refillPoints, events, fondueToday, getMarketLook, hangOrnament, hasCustomStickerToday, loadParty, makeCustomSticker, makeFondue, makeSoupSticker, myCard, myGifts, myPoints, mySanta, myTrades, openGift, setMarketLook, soupState, treeOrnaments, type PartyEvent, type SantaGift, thankSanta, trade } from "@/lib/party";
import { CRAFT_ACCESSORIES, CRAFT_BASES } from "@/lib/craftBases";
import { FONDUE_DIPS, FONDUE_ITEMS, FONDUE_MAX, type FondueDip, type FondueItem, fondueSvg } from "@/lib/fondue";
import { BOOTH_EXPRESSIONS, BOOTH_PROPS, expressionIntensity, packPhotoStrip, PHOTO_EXPRESSIONS, PHOTO_PROPS, type PhotoExpressionId, type PhotoFrame, type PhotoPropId } from "@/lib/photoStrip";
import { PARTY_STICKER } from "@/lib/partyArt";
import { COCOA_SHOP } from "@/lib/partyEconomy";
import { setQuiet } from "@/lib/partySound";
import { friendGrapes, myGrape, type Grape } from "@/lib/grape";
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

// ─── Gift Tree: place an ornament, then open the community gift ──────────────
const ORNAMENTS = [
  ["star", "⭐"], ["bell", "🔔"], ["heart", "❤️"], ["snowflake", "❄️"], ["candy", "🍭"], ["moon", "🌙"],
] as const;
export function GiftTree() {
  const { got, claim } = useEarn();
  const [had, setHad] = useState<boolean | null>(null);
  const [tree, setTree] = useState<Awaited<ReturnType<typeof treeOrnaments>>>([]);
  const [mine, setMine] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const me = useMe();
  const reload = async () => {
    if (!me) return;
    const [c, ornaments] = await Promise.all([myCard(), treeOrnaments()]);
    setHad(c.has("gifts"));
    setTree(ornaments);
    setMine(ornaments.find((o) => o.user_id === me.id)?.id ?? null);
  };
  useEffect(() => { void reload(); }, [me]);
  const hang = async () => {
    if (!selected) return;
    const id = await hangOrnament(selected);
    if (id) { setMine(id); setSelected(null); await reload(); }
  };
  return (
    <BoothShell booth="gifts" line="Thank you for showing up! Hang an ornament on the tree to get your gift.">
      {got || had ? <EarnedSticker slot="gifts" /> : (
        <>
          <Card>
            <Kicker color={RED}>Choose an ornament</Kicker>
            <Info style={{ marginTop: 6 }}>Your ornament stays on the shared tree. Tap one already hanging to see who placed it.</Info>
            <View className="mt-3 flex-row flex-wrap" style={{ gap: 8 }}>
              {ORNAMENTS.map(([id, icon]) => <Pressable key={id} onPress={() => setSelected(id)} className="items-center justify-center rounded-2xl" style={{ width: 58, height: 58, backgroundColor: selected === id ? "#FFF3DD" : "#fff", borderWidth: 2, borderColor: selected === id ? GOLD : "#EFE6D6" }}><Text style={{ fontSize: 28 }}>{icon}</Text></Pressable>)}
            </View>
            <View style={{ marginTop: 12 }}><Btn label="Hang it" onPress={() => void hang()} disabled={!selected} /></View>
          </Card>
          <Card>
            <Kicker color={RED}>The community tree</Kicker>
            <View className="mt-3 flex-row flex-wrap" style={{ gap: 8 }}>
              {tree.map((o) => <Pressable key={o.id} onPress={() => setRevealed(revealed === o.id ? null : o.id)} className="items-center justify-center rounded-full" style={{ width: 52, height: 52, backgroundColor: mine === o.id ? "#FFF3DD" : "#EFE7F8" }}><Text style={{ fontSize: 24 }}>{ORNAMENTS.find(([id]) => id === o.ornament)?.[1] ?? "✨"}</Text>{revealed === o.id && <Text className="absolute -bottom-5 font-body text-[10px] font-bold" style={{ color: INK }}>{o.first_name}</Text>}</Pressable>)}
            </View>
            {!tree.length && <Body style={{ marginTop: 6, color: SUB }}>The tree is waiting for its first ornament.</Body>}
          </Card>
        </>
      )}
      {mine && !had && <Card><Kicker color={RED}>Your gift is ready</Kicker><View style={{ marginTop: 12 }}><Btn label="Open my gift 🎁" onPress={() => void claim("gifts")} /></View></Card>}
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
  btn,
  done,
  extra,
  quiet,
  bg,
  top,
}: {
  booth: "soup" | "wish" | "gluhwein";
  line: string;
  kind: string;
  slot: string;
  verb: string;
  /** A short button label (2026-12-20). Defaults to verb. */
  btn?: string;
  done: (name: string) => string;
  extra?: (v: string, set: (v: string) => void) => React.ReactNode;
  quiet?: boolean;
  bg?: string;
  top?: React.ReactNode;
}) {
  const me = useMe();
  const friends = useFriendsHere(me?.id) ?? [];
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
    <BoothShell booth={booth} line={line} bg={bg ?? (quiet ? "#1A1830" : undefined)}>
      {got && <EarnedSticker slot={slot} />}
      {top}
      <Card>
        <Kicker color={RED}>{verb}</Kicker>
        <View style={{ marginTop: 10 }}>
          <FriendPicker friends={friends} value={pick} onChange={setPick} />
        </View>
        {extra?.(text, setText)}
        <View style={{ marginTop: 12 }}>
          <Btn label={btn ?? verb} onPress={() => void go()} disabled={!pick} />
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

export function SoupKitchen() {
  const me = useMe();
  const { got, claim } = useEarn();
  const [points, setPoints] = useState<number | null>(null);
  const [community, setCommunity] = useState(0);
  const [stickerDonatedToday, setStickerDonatedToday] = useState(false);
  const [pointsDonated, setPointsDonated] = useState(false);
  const [refilledToday, setRefilledToday] = useState(false);
  const [refillPicks, setRefillPicks] = useState<string[]>([]);
  const [donatedAny, setDonatedAny] = useState(false);
  const [crafted, setCrafted] = useState(false);
  const [owned, setOwned] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; good: boolean } | null>(null);
  // One action at a time, so a double tap can't send two donations.
  const [busy, setBusy] = useState<null | "points" | "sticker" | "refill" | "craft">(null);
  const [loadError, setLoadError] = useState(false);

  // Everything comes from the server (2026-12-17): points, donations, the
  // community total and today's bowl. Stickers you donated, gave to a friend
  // or wrapped for Secret Santa don't show.
  const reload = async () => {
    if (!me) return;
    const [state, entries, gifts, santa] = await Promise.all([
      soupState(),
      fetchAllEntries(me.id).catch(() => []),
      giftsFromMe(me.id).catch(() => []),
      mySanta().catch(() => null),
    ]);
    if (!state) {
      setLoadError(true);
      return;
    }
    setLoadError(false);
    setPoints(state.points);
    setCommunity(state.communityCents);
    setPointsDonated(state.pointsDonated);
    setStickerDonatedToday(state.stickerDonatedToday);
    setRefilledToday(state.refilledToday);
    setDonatedAny(state.donatedAny);
    setCrafted(state.craftedToday);
    const goneDays = new Set(state.donatedDays);
    for (const g of gifts) {
      const d = stickerDayOf(g.sticker);
      if (d) goneDays.add(d);
    }
    const wrapped = santa?.sticker ? stickerDayOf(santa.sticker) : null;
    if (wrapped) goneDays.add(wrapped);
    const usable = earnedDaily(entries)
      .map((s) => s.id)
      .filter((id) => {
        const d = stickerDayOf(id);
        return !!d && !goneDays.has(d);
      });
    setOwned(usable);
    setSelected((cur) => (cur && usable.includes(cur) ? cur : null));
    setRefillPicks((cur) => cur.filter((x) => usable.includes(x)));
  };
  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);
  if (!me) return null;

  const givePoints = async () => {
    if (busy) return;
    setBusy("points");
    setMsg(null);
    const r = await donatePoints();
    if (r.ok) {
      setCommunity(r.totalCents);
      setMsg({ text: "Your 50 points added $1 from Crystal to the Varwick Warming Center.", good: true });
    } else setMsg({ text: r.message, good: false });
    await reload();
    setBusy(null);
  };
  const giveSticker = async () => {
    if (busy || !selected || stickerDonatedToday) return;
    setBusy("sticker");
    setMsg(null);
    const id = selected;
    const r = await donateSticker(id);
    if (r.ok) {
      setStickerDonatedToday(true);
      setOwned((v) => v.filter((x) => x !== id));
      setSelected(null);
      setCommunity(r.totalCents);
      setPoints((v) => (v === null ? v : v + 50));
      setMsg({ text: "+50 points for you, and Crystal added $1 to the Varwick Warming Center in New Haven. Come back tomorrow to give again. Now go play!", good: true });
    } else setMsg({ text: r.message, good: false });
    await reload();
    setBusy(null);
  };
  // Out of points (2026-12-20): two stickers for 50 more points, once a day. No money.
  const toggleRefill = (id: string) =>
    setRefillPicks((v) => (v.includes(id) ? v.filter((x) => x !== id) : v.length < 2 ? [...v, id] : [v[1], id]));
  const giveRefill = async () => {
    if (busy || refillPicks.length !== 2) return;
    setBusy("refill");
    setMsg(null);
    const [a, b] = refillPicks;
    const r = await refillPoints(a, b);
    if (r.ok) {
      setRefilledToday(true);
      setOwned((v) => v.filter((x) => x !== a && x !== b));
      setRefillPicks([]);
      setPoints((v) => (v === null ? v : v + 50));
      setMsg({ text: "+50 points for you. Thank you for the stickers! Now go play.", good: true });
    } else setMsg({ text: r.message, good: false });
    await reload();
    setBusy(null);
  };
  const craft = async () => {
    if (busy) return;
    setBusy("craft");
    setMsg(null);
    const r = await makeSoupSticker();
    if (r === "made") {
      await claim("soup");
      setMsg({ text: "You made the customer soup bowl sticker! It is in your party card and sticker collection.", good: true });
    } else if (r === "already") setMsg({ text: "You already made today's soup bowl. Come back tomorrow for another.", good: false });
    else setMsg({ text: r.message, good: false });
    await reload();
    setBusy(null);
  };

  const pointsLabel = busy === "points" ? "Donating…" : pointsDonated ? "You've already donated" : "Give 50 points";
  return (
    <BoothShell booth="soup" line={donatedAny ? "Did you know? Boxing Day is December 26, the day after Christmas." : "Give a sticker, get 50 points to play with."}>
      <View className="items-center rounded-3xl px-5 py-6" style={{ backgroundColor: RED }}>
        <Text className="text-center font-body text-base font-semibold" style={{ color: "#fff" }}>Community total</Text>
        <Text accessibilityLiveRegion="polite" className="my-1 text-center font-display text-5xl font-extrabold" style={{ color: "#fff" }}>
          {points === null ? "—" : `$${(community / 100).toFixed(2)}`}
        </Text>
        <Body center style={{ color: "#fff" }}>Real money for the Varwick Warming Center, New Haven, CT</Body>
      </View>
      {got && <EarnedSticker slot="soup" />}
      {loadError && <Card><Body style={{ color: RED }}>{donationError("schema cache")}</Body></Card>}
      <Card>
        <Kicker color={RED}>Give 50 points</Kicker>
        <Info style={{ marginTop: 5 }}>You can give 50 points once. Crystal adds another $1 to the warming center.</Info>
        <View style={{ marginTop: 12, gap: 8 }}>
          <Btn label={pointsLabel} color={pointsDonated ? "#A7A7A7" : RED} text={pointsDonated ? "#625E59" : "#fff"} onPress={() => void givePoints()} disabled={!!busy || loadError || pointsDonated || points === null || points < 50} />
          {!pointsDonated && points !== null && points < 50 && <Body style={{ color: SUB }}>You need {50 - points} more points. Play a game at the market to earn them.</Body>}
        </View>
      </Card>
      <Card>
        <Kicker color={RED}>Give a sticker → +50 points for you, $1 from Crystal</Kicker>
        <Info style={{ marginTop: 6 }}>One daily sticker a day. It leaves your sticker book when you give it.</Info>
        {stickerDonatedToday ? (
          <Body style={{ marginTop: 8, color: SUB }}>You already donated a sticker today. Come back tomorrow to donate another.</Body>
        ) : (
          <>
            {!owned.length && <Body style={{ marginTop: 8, color: SUB }}>No daily stickers to donate right now. Check in to earn one.</Body>}
            <View className="mt-3 flex-row flex-wrap" style={{ gap: 8 }}>
              {owned.slice(0, 12).map((id) => {
                const a = stickerById(id);
                return <Pressable key={id} disabled={!!busy} onPress={() => setSelected(id)} className="items-center rounded-2xl px-2 py-2" style={{ width: 68, backgroundColor: selected === id ? "#EFE7F8" : "#fff", borderWidth: 2, borderColor: selected === id ? "#8E5CB8" : "#EFE6D6" }}>{a && <SvgXml xml={a.svg} width={42} height={42} />}<Text numberOfLines={1} className="mt-1 font-body text-[10px] font-bold" style={{ color: INK }}>{a?.name ?? "Sticker"}</Text></Pressable>;
              })}
            </View>
            <View style={{ marginTop: 12 }}><Btn label={busy === "sticker" ? "Giving…" : "Give sticker"} onPress={() => void giveSticker()} disabled={!selected || !!busy || loadError} /></View>
          </>
        )}
      </Card>
      {stickerDonatedToday && !refilledToday && points !== null && points < 10 && (
        <Card>
          <Kicker color={RED}>Out of points? Give 2 stickers → +50 points</Kicker>
          <Info style={{ marginTop: 6 }}>Only when you have fewer than 10 points, once a day. Both stickers leave your sticker book. This one is for points only, so no money is added.</Info>
          {owned.length < 2 ? (
            <Body style={{ marginTop: 8, color: SUB }}>You need 2 daily stickers for this. Check in to earn more.</Body>
          ) : (
            <>
              <Body style={{ marginTop: 8, color: SUB }}>Pick 2 stickers ({refillPicks.length}/2).</Body>
              <View className="mt-3 flex-row flex-wrap" style={{ gap: 8 }}>
                {owned.slice(0, 12).map((id) => {
                  const a = stickerById(id);
                  const on = refillPicks.includes(id);
                  return <Pressable key={id} disabled={!!busy} onPress={() => toggleRefill(id)} className="items-center rounded-2xl px-2 py-2" style={{ width: 68, backgroundColor: on ? "#EFE7F8" : "#fff", borderWidth: 2, borderColor: on ? "#8E5CB8" : "#EFE6D6" }}>{a && <SvgXml xml={a.svg} width={42} height={42} />}<Text numberOfLines={1} className="mt-1 font-body text-[10px] font-bold" style={{ color: INK }}>{a?.name ?? "Sticker"}</Text></Pressable>;
                })}
              </View>
              <View style={{ marginTop: 12 }}><Btn label={busy === "refill" ? "Giving…" : "Give 2 stickers"} onPress={() => void giveRefill()} disabled={refillPicks.length !== 2 || !!busy || loadError} /></View>
            </>
          )}
        </Card>
      )}
      {donatedAny && <Card><Kicker color={RED}>Make a customer soup bowl</Kicker><Info style={{ marginTop: 6 }}>After you give, make one soup bowl sticker each market day.</Info><View style={{ marginTop: 12 }}><Btn label={busy === "craft" ? "Making…" : crafted ? "Made ✓" : "Make 🍲"} onPress={() => void craft()} disabled={crafted || !!busy} /></View></Card>}
      {!!msg && <Body center style={{ color: msg.good ? "#3F6B4C" : RED, fontWeight: "700" }}>{msg.text}</Body>}
    </BoothShell>
  );
}

const WISH_EXAMPLES = [
  "God of the Incarnation, shine your light within us.",
  "God, help us face the world and love it deeply",
  "God, help us face the world, take it into ourselves, and let our hearts be enfleshed",
];
const randomWishExample = (current?: string) => {
  const options = current ? WISH_EXAMPLES.filter((example) => example !== current) : WISH_EXAMPLES;
  return options[Math.floor(Math.random() * options.length)] ?? WISH_EXAMPLES[0];
};

export function ChristmasWish() {
  const me = useMe();
  const { got, claim } = useEarn();
  const [message, setMessage] = useState("");
  const [wishExample, setWishExample] = useState(() => randomWishExample());
  const [candles, setCandles] = useState<PartyEvent[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [fresh, setFresh] = useState<number | null>(null);
  const [stand, setStand] = useState(0);
  const reload = async () => setCandles((await events(200)).filter((e) => e.kind === "candle"));
  useEffect(() => {
    void reload();
  }, []);
  // A quiet place: the music goes very faint and the crowd goes silent while
  // you're in the cathedral (restored 2026-12-20; lost when the candle stand
  // replaced the old friend picker).
  useEffect(() => {
    setQuiet(true);
    return () => setQuiet(false);
  }, []);

  // Each candle keeps the spot its person chose. Older candles with no spot,
  // or two that picked the same spot, fill the first free cups, oldest first.
  const spots = new Map<number, string>();
  const oldest = [...candles].reverse();
  const loose: PartyEvent[] = [];
  for (const c of oldest) {
    const sp = (c.data as { spot?: unknown } | null)?.spot;
    if (typeof sp === "number" && sp >= 0 && !spots.has(sp)) spots.set(sp, c.id);
    else loose.push(c);
  }
  let next = 0;
  for (const c of loose) {
    while (spots.has(next)) next++;
    spots.set(next, c.id);
  }
  const maxSpot = spots.size ? Math.max(...spots.keys()) : -1;
  const last = Math.max(0, standOf(maxSpot));
  const lastFull = Array.from({ length: PER_STAND }, (_, i) => last * PER_STAND + i).every((sp) => spots.has(sp));
  const standCount = lastFull ? last + 2 : last + 1;
  const firstOpen = (() => {
    for (let n = 0; n < standCount; n++) for (let i = 0; i < PER_STAND; i++) if (!spots.has(n * PER_STAND + i)) return n;
    return standCount - 1;
  })();

  const startPlacing = () => {
    if (!message.trim()) return;
    setSelected(null);
    setStand(firstOpen);
    setPlacing(true);
  };
  const place = async (spot: number) => {
    if (!me || !message.trim() || spots.has(spot)) return;
    setPlacing(false);
    setFresh(spot);
    const text = message.trim().slice(0, 240);
    setCandles((cs) => [{ id: `new-${spot}`, user_id: me.id, kind: "candle", booth: "wish", target: null, data: { message: text, spot }, created_at: new Date().toISOString() } as PartyEvent, ...cs]);
    if (await addEvent(me.id, "candle", "wish", null, { message: text, spot })) {
      setMessage("");
      setWishExample((current) => randomWishExample(current));
      await claim("wish");
      await reload();
    }
  };
  const read = candles.find((c) => c.id === selected);

  return (
    <BoothShell booth="wish" bg="#1A1830" line="Write a prayer or wish, then light a candle. Every message is anonymous.">
      {got && <EarnedSticker slot="wish" />}
      <Card>
        <Kicker color={RED}>Light a candle</Kicker>
        <TextInput value={message} onChangeText={setMessage} maxLength={240} multiline placeholder={wishExample} placeholderTextColor="#A89A8C" className="mt-3 rounded-2xl px-3 py-3 font-body text-base" style={{ minHeight: 90, backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#E2D7C4", color: INK, textAlignVertical: "top" }} />
        <View style={{ marginTop: 12 }}>
          {placing ? (
            <Btn label="Cancel" onPress={() => setPlacing(false)} />
          ) : (
            <Btn label="Place your candle 🕯" onPress={startPlacing} disabled={!message.trim()} />
          )}
        </View>
      </Card>
      <Card>
        <Kicker color={RED}>The candle stand</Kicker>
        {read ? (
          <View className="mt-3 rounded-2xl px-4 py-3" style={{ backgroundColor: "#FFF3DD", borderWidth: 1.5, borderColor: GOLD }}>
            <Text className="font-body text-sm font-bold" style={{ color: INK }}>Anonymous prayer or wish</Text>
            <Text className="mt-1 font-body text-base italic" style={{ color: INK }}>
              {String((read.data as { message?: string } | null)?.message ?? "A quiet wish.")}
            </Text>
            <Text className="mt-2 font-body text-xs" style={{ color: SUB }}>Tap the candle again to close.</Text>
          </View>
        ) : (
          <Body style={{ marginTop: 6 }}>{placing ? "Tap an empty cup to place your candle there." : "Tap a lit candle to read its anonymous wish."}</Body>
        )}
        <CandleStand spots={spots} placing={placing} fresh={fresh} stand={Math.min(stand, standCount - 1)} onPlace={(sp) => void place(sp)} onRead={(id) => setSelected(selected === id ? null : id)} selected={selected} />
        <StandPager stand={Math.min(stand, standCount - 1)} count={standCount} setStand={setStand} />
        <Body style={{ marginTop: 8, textAlign: "center", color: SUB }}>
          {spots.size} candle{spots.size === 1 ? "" : "s"} lit
        </Body>
      </Card>
    </BoothShell>
  );
}

// The recipe game comes first (2026-12-20); clinking mugs with a friend still
// fills the card's Prost Mug slot.
export const Gluhwein = () => (
  <ForAFriend
    booth="gluhwein"
    bg="#3B2358"
    line="I need an apprentice! Show me you can make a cup of classic German Glühwein. Throw ingredients in the pot and I will taste it."
    top={<GluhweinGame />}
    kind="toast"
    slot="gluhwein"
    verb="Clink mugs with a friend"
    btn="Prost! 🍷"
    done={(n) => `Prost! You raised a purple mug to ${n} 🍷`}
  />
);

// ─── Chocolate Fondue: build a stick, dip it, it becomes a sticker ─────────
// (2026-12-19) Like the craft table: one stick a market day, up to 3 things
// on it, then milk chocolate, strawberry or white chocolate. Migration 033.
export function Fondue() {
  const me = useMe();
  const { got, claim } = useEarn();
  const { list, reload } = useBoothEvents("fondue_stick");
  const [items, setItems] = useState<FondueItem[]>([]);
  const [dip, setDip] = useState<FondueDip>("milk");
  const [today, setToday] = useState<{ items: FondueItem[]; dip: FondueDip } | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    void fondueToday().then((t) => setToday(t ? { items: t.items, dip: t.dip } : null));
  }, []);
  if (!me || today === undefined) return null;
  const toggle = (k: FondueItem) => {
    setMsg(null);
    setItems((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : cur.length >= FONDUE_MAX ? cur : [...cur, k]));
  };
  const make = async () => {
    if (busy || !items.length) return;
    setBusy(true);
    const r = await makeFondue(items, dip);
    setBusy(false);
    if (r === "already") {
      setMsg("You already made today's stick. Come back tomorrow for another.");
      setToday({ items, dip });
      return;
    }
    if ("message" in r) return setMsg(r.message);
    setToday({ items, dip });
    setMsg("Your fondue stick is in your sticker book!");
    await claim("fondue");
    await reload();
  };
  const shown = today ?? { items: items.length ? items : (["marshmallow"] as FondueItem[]), dip };
  return (
    <BoothShell booth="fondue" line="Oops, I fell in a little. Build a stick with up to 3 treats, then dip it in the pot!">
      {got && <EarnedSticker slot="fondue" />}
      <Card style={{ alignItems: "center" }}>
        <Kicker color={RED}>{today ? "Today's fondue stick" : "Your fondue stick"}</Kicker>
        <View style={{ marginTop: 6, opacity: today || items.length ? 1 : 0.35 }}>
          <SvgXml xml={fondueSvg(shown.items, shown.dip)} width={170} height={170} />
        </View>
        {today ? (
          <Body center style={{ marginTop: 4, color: SUB }}>
            It's in your sticker book. You can make one stick a day, so come back tomorrow for another.
          </Body>
        ) : (
          <Body center style={{ marginTop: 4, color: SUB }}>
            {items.length ? `${items.length} of ${FONDUE_MAX} on the stick` : "Pick up to 3 treats for your stick."}
          </Body>
        )}
      </Card>
      {!today && (
        <>
          <Card>
            <Kicker color={RED}>1. Pick up to 3 treats</Kicker>
            <View className="mt-3 flex-row flex-wrap" style={{ gap: 8 }}>
              {FONDUE_ITEMS.map((t) => {
                const on = items.includes(t.k);
                const full = !on && items.length >= FONDUE_MAX;
                return (
                  <Pressable
                    key={t.k}
                    onPress={() => toggle(t.k)}
                    disabled={full}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on, disabled: full }}
                    className="flex-row items-center rounded-full px-3 py-2"
                    style={{ gap: 6, backgroundColor: on ? "#2B2A5E" : "#fff", borderWidth: 1, borderColor: "#E2D7C4", opacity: full ? 0.45 : 1 }}
                  >
                    <SvgXml xml={fondueSvg([t.k], "white").replace("rotate(-24 28 30)", "translate(0 18)")} width={22} height={22} />
                    <Text className="font-body text-sm font-bold" style={{ color: on ? "#fff" : INK }}>
                      {on ? `${items.indexOf(t.k) + 1}. ` : ""}
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
          <Card>
            <Kicker color={RED}>2. Pick a dip</Kicker>
            <View className="mt-3 flex-row flex-wrap" style={{ gap: 8 }}>
              {FONDUE_DIPS.map((d) => (
                <Pressable
                  key={d.k}
                  onPress={() => setDip(d.k)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: dip === d.k }}
                  className="flex-row items-center rounded-full px-3 py-2"
                  style={{ gap: 6, backgroundColor: dip === d.k ? "#2B2A5E" : "#fff", borderWidth: 1, borderColor: "#E2D7C4" }}
                >
                  <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: d.c, borderWidth: 1.5, borderColor: INK }} />
                  <Text className="font-body text-sm font-bold" style={{ color: dip === d.k ? "#fff" : INK }}>
                    {d.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={{ marginTop: 14 }}>
              <Btn label={busy ? "Dipping…" : "Dip it! 🍫"} onPress={() => void make()} disabled={busy || !items.length} />
            </View>
          </Card>
        </>
      )}
      {!!msg && <Body center style={{ color: msg.startsWith("Your") ? "#3F6B4C" : RED, fontWeight: "700" }}>{msg}</Body>}
      <Card>
        <Kicker color={RED}>In the pot</Kicker>
        <Body style={{ marginTop: 6 }}>{list.length ? `${list.length} stick${list.length === 1 ? "" : "s"} dipped by you and your friends.` : "Be the first to dip!"}</Body>
      </Card>
    </BoothShell>
  );
}

// ─── Sticker Booth: pose 4 photos, then your friends jump in (2026-12-20) ───
const BACKS = ["#B5443A", "#4E7E5C", "#2B2A5E", "#F2D27A"];
const SNAP_SECONDS = 5;
const PARTY_GUEST_GRAPES: Grape[] = [
  { id: "guest:holly", name: "Holly", color: "#4E9E7C", sticker: null, x: 0.5, y: 0.6 },
  { id: "guest:jingle", name: "Jingle", color: "#E0903C", sticker: null, x: 0.5, y: 0.6 },
];
const joinNames = (list: { name?: string }[]) => list.map((g) => g.name || "A friend").join(" and ");
export function StickerBooth() {
  const me = useMe();
  const { got, claim } = useEarn();
  const friends = useFriendsHere(me?.id);
  const [profile, setProfile] = useState<Grape | null>(null);
  const [props, setProps] = useState<PhotoPropId[]>([]);
  const [expression, setExpression] = useState<PhotoExpressionId>(PHOTO_EXPRESSIONS[0].id);
  const [back, setBack] = useState(BACKS[0]);
  // Your own four poses, in order. Friends are added once all four are taken.
  const [photos, setPhotos] = useState<PhotoFrame[]>([]);
  const [phase, setPhase] = useState<"posing" | "friends" | "done">("posing");
  const [saving, setSaving] = useState(false);
  const [saveStage, setSaveStage] = useState<"capture" | "claim" | "done">("capture");
  const [saveError, setSaveError] = useState(false);
  const [capturedFriends, setCapturedFriends] = useState<string[]>([]);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [keepLook, setKeepLook] = useState<boolean | null>(null);
  const [allFriends, setAllFriends] = useState<Grape[]>([]);
  const [joining, setJoining] = useState<Grape[]>([]);
  const shooting = useRef(false);
  // A camera flash over the booth each time a photo is taken (2026-12-20).
  const flash = useRef(new Animated.Value(0)).current;
  const fireFlash = () => {
    flash.setValue(1);
    Animated.timing(flash, { toValue: 0, duration: 450, useNativeDriver: Platform.OS !== "web" }).start();
  };
  const propsRef = useRef<PhotoPropId[]>([]);
  const expressionRef = useRef<PhotoExpressionId>(PHOTO_EXPRESSIONS[0].id);

  useEffect(() => {
    if (!me) return;
    void myGrape(me.id).then(setProfile);
    void friendGrapes().then((map) => setAllFriends([...map.values()].filter((g) => g.id !== me.id))).catch(() => {});
    void getMarketLook(me.id).then((look) => {
      if (!look) return;
      const savedProps = look.outfit.flatMap((outfit) => BOOTH_PROPS.filter((item) => item.outfit.includes(outfit as Outfit)).map((item) => item.id));
      const savedExpression = BOOTH_EXPRESSIONS.find((item) => item.primary === look.expressionPrimary && expressionIntensity(item) === look.plutchikEmotion)?.id ?? BOOTH_EXPRESSIONS.find((item) => item.primary === look.expressionPrimary)?.id;
      if (savedProps.length) {
        const next = savedProps.slice(0, 2);
        propsRef.current = next;
        setProps(next);
      }
      if (savedExpression) {
        expressionRef.current = savedExpression;
        setExpression(savedExpression);
      }
    });
  }, [me]);

  if (!me) return null;

  const chooseProp = (id: PhotoPropId) => {
    const current = propsRef.current;
    // Tap a new prop with two on: it swaps out the one put on first.
    const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(-2);
    propsRef.current = next;
    setProps(next);
  };

  const chooseExpression = (id: PhotoExpressionId) => {
    expressionRef.current = id;
    setExpression(id);
  };

  const randomProps = () => {
    const shuffled = [...BOOTH_PROPS].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.random() > 0.35 ? 2 : 1).map((item) => item.id) as PhotoPropId[];
  };
  // Friends mostly smile: the two less happy faces are left out of their picks.
  const FRIEND_FACES = BOOTH_EXPRESSIONS.filter((item) => item.id !== "nervous" && item.id !== "grumpy");
  const randomExpression = () => FRIEND_FACES[Math.floor(Math.random() * FRIEND_FACES.length)].id;
  // Always two friends: first friends at the party, then any other friend,
  // then a party guest grape so nobody's strip is left with an empty spot.
  const pickTwo = (pool: Grape[], taken: Grape[]) => {
    const left = pool.filter((g) => !taken.some((t) => t.id === g.id));
    const picked: Grape[] = [];
    while (taken.length + picked.length < 2 && left.length) picked.push(left.splice(Math.floor(Math.random() * left.length), 1)[0]);
    return [...taken, ...picked];
  };
  const randomFriends = () => pickTwo(PARTY_GUEST_GRAPES, pickTwo(allFriends, pickTwo(friends ?? [], [])));

  const saveStrip = async (frames: PhotoFrame[], friendIds: string[]) => {
    setSaving(true);
    setSaveError(false);
    try {
      if (saveStage === "capture") {
        const saved = await addEvent(me.id, "booth_strip", "booth", null, packPhotoStrip(back, frames, friendIds));
        if (!saved) {
          setSaveError(true);
          return;
        }
        setSaveStage("claim");
      }
      const earned = await claim("booth");
      setSaveError(earned === null);
      if (earned !== null) setSaveStage("done");
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  // Your four poses are done: friends jump into every photo, then it's saved.
  const addFriends = async (mine: PhotoFrame[]) => {
    setPhase("friends");
    const stripFriends = randomFriends();
    setJoining(stripFriends);
    await new Promise((resolve) => setTimeout(resolve, 1800));
    const full = mine.map((photo) => ({
      ...photo,
      friends: stripFriends.map(({ name, color, sticker, x, y }) => ({ name, color, sticker, x, y, props: randomProps(), expression: randomExpression() })),
    }));
    const friendIds = stripFriends.map(({ id }) => id).filter((id) => !id.startsWith("guest:"));
    setPhotos(full);
    setCapturedFriends(friendIds);
    setPhase("done");
    await saveStrip(full, friendIds);
  };

  // Tap Start once: each of the 4 photos gets a 5-second countdown on its own.
  // Change props or face during a countdown to pose for that photo.
  const shoot = async () => {
    if (!friends || shooting.current) return;
    shooting.current = true;
    setKeepLook(null);
    const mine: PhotoFrame[] = [];
    setPhotos([]);
    for (let i = 0; i < 4; i += 1) {
      await new Promise<void>((resolve) => {
        let left = SNAP_SECONDS;
        setCountdown(left);
        const timer = setInterval(() => {
          left -= 1;
          setCountdown(left > 0 ? left : null);
          if (left <= 0) { clearInterval(timer); resolve(); }
        }, 1000);
      });
      mine.push({
        color: profile?.color, sticker: profile?.sticker, x: profile?.x, y: profile?.y,
        props: [...propsRef.current], expression: expressionRef.current, friends: [],
      });
      fireFlash();
      setPhotos([...mine]);
    }
    shooting.current = false;
    await addFriends(mine);
  };

  const selectedExpression = PHOTO_EXPRESSIONS.find((item) => item.id === expression) ?? PHOTO_EXPRESSIONS[0];
  const selectedOutfit = props.flatMap((id) => PHOTO_PROPS.find((item) => item.id === id)?.outfit ?? []);
  const posing = phase === "posing";

  return (
    <BoothShell booth="booth" line="Dress up your grape and pose for 4 photos!">
      <Card>
        <View className="flex-row items-center justify-between">
          <Kicker color={RED}>
            {phase === "done" ? "Your sticker strip" : phase === "friends" ? `${joinNames(joining)} ${joining.length === 1 ? "is" : "are"} jumping in!` : countdown ? `Photo ${photos.length + 1} in ${countdown}…` : `Pose for photo ${photos.length + 1} of 4`}
          </Kicker>
        </View>
        <Info label="How it works" style={{ marginTop: 6 }}>
          Tap Start. Each of the 4 photos has a 5-second countdown, so change props and face in between. Party friends jump into your strip at the end. One strip a day.
        </Info>

        <View className="mt-3 flex-row items-start justify-center" style={{ gap: 14 }}>
          {posing && (
            <View className="items-center rounded-3xl" style={{ flex: 1, maxWidth: 240, backgroundColor: countdown ? "#2B2A5E" : "#FFF8EA", borderWidth: 2, borderColor: countdown ? GOLD : "#F0DDBB", paddingVertical: 12 }}>
              <View className="items-center justify-center" style={{ width: 150, height: 170 }}>
                <WearingGrape
                  color={profile?.color}
                  sticker={profile?.sticker}
                  x={profile?.x}
                  y={profile?.y}
                  size={124}
                  outfit={selectedOutfit}
                  emotionPrimary={selectedExpression.primary}
                  plutchikEmotion={expressionIntensity(selectedExpression)}
                />
                {countdown !== null && (
                  <Text pointerEvents="none" className="font-display font-bold" style={{ position: "absolute", top: 0, right: 0, color: GOLD, fontSize: 48, lineHeight: 52 }}>{countdown}</Text>
                )}
              </View>
              <Text className="font-display text-lg" style={{ color: countdown ? "#FFF3DD" : INK }}>{profile?.name ?? "Your grape"}</Text>
            </View>
          )}
          <PhotoStrip frames={photos} back={back} width={posing ? 120 : 210} />
        </View>

        {posing && (
          <>
            <Text className="mt-4 text-center font-body text-xs font-bold" style={{ color: INK }}>Props {props.length}/2</Text>
            <View className="mt-2 flex-row flex-wrap justify-center" style={{ gap: 7 }}>
              {BOOTH_PROPS.map((item) => {
                const on = props.includes(item.id);
                return (
                  <Pressable key={item.id} onPress={() => chooseProp(item.id)} accessibilityLabel={item.label} className="items-center justify-center rounded-xl" style={{ width: 60, height: 60, backgroundColor: on ? "#EFE7F8" : "#fff", borderWidth: 2, borderColor: on ? "#8E5CB8" : "#EFE6D6" }}>
                    <PropArt outfit={item.outfit[0]} size={42} />
                  </Pressable>
                );
              })}
            </View>
            <Text className="mt-3 text-center font-body text-xs font-bold" style={{ color: INK }}>Face</Text>
            <View className="mt-2 flex-row flex-wrap justify-center" style={{ gap: 6 }}>
              {BOOTH_EXPRESSIONS.map((item) => (
                <Pressable key={item.id} onPress={() => chooseExpression(item.id)} accessibilityLabel={item.label} className="items-center justify-center rounded-xl px-1" style={{ width: 62, minHeight: 58, backgroundColor: expression === item.id ? "#FFF3DD" : "#fff", borderWidth: 2, borderColor: expression === item.id ? GOLD : "#EFE6D6" }}>
                  <WearingGrape color={profile?.color} size={28} emotionPrimary={item.primary} plutchikEmotion={expressionIntensity(item)} />
                  <Text className="mt-1 text-center font-body text-[9px] font-bold" style={{ color: INK }}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
            <View className="mt-3 flex-row items-center justify-center" style={{ gap: 8 }}>
              <Text className="font-body text-xs font-bold" style={{ color: INK }}>Strip</Text>
              {BACKS.map((b) => (
                <Pressable key={b} accessibilityLabel="Strip color" onPress={() => setBack(b)} style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: b, borderWidth: back === b ? 3 : 1, borderColor: back === b ? INK : "#E2D7C4" }} />
              ))}
            </View>
            <View className="flex-row justify-center" style={{ marginTop: 14, gap: 8 }}>
              <Btn label={!friends ? "Loading…" : countdown !== null ? `Photo ${photos.length + 1} in ${countdown}…` : "Start 📸"} onPress={() => void shoot()} disabled={!friends || countdown !== null} />
            </View>
          </>
        )}

        {phase === "done" && joining.length > 0 && (
          <Body center style={{ marginTop: 10, fontWeight: "700" }}>{joinNames(joining)} jumped into your strip!</Body>
        )}
        {phase === "done" && got && (
          <Body center style={{ marginTop: 10, fontWeight: "700", color: "#3F6B4C" }}>You got the Snapshot sticker! It's on your party card and in your sticker book.</Body>
        )}
        {saveError && (
          <View className="mt-3 items-center" style={{ gap: 8 }}>
            <Body center>We couldn’t save your strip. Try again.</Body>
            <Btn label="Retry save" disabled={saving} onPress={() => void saveStrip(photos, capturedFriends)} />
          </View>
        )}
        {phase === "done" && keepLook === null && (
          <View className="mt-4" style={{ gap: 8 }}>
            <Body center>Keep your last look on your grape today?</Body>
            <View className="flex-row justify-center" style={{ gap: 8 }}>
              <Btn label="Keep the look" onPress={() => { setKeepLook(true); void setMarketLook(me.id, { outfit: selectedOutfit, expressionPrimary: selectedExpression.primary, plutchikEmotion: expressionIntensity(selectedExpression) }); }} />
              <Btn label="Just the strip" color={NAVY} onPress={() => { setKeepLook(false); void setMarketLook(me.id, null); }} />
            </View>
          </View>
        )}
        {keepLook !== null && <Body center style={{ marginTop: 10, fontSize: 12, color: SUB }}>{keepLook ? "Your look is set for today." : "Your look stays in the strip."}</Body>}
        <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 26, backgroundColor: "#FFFFFF", opacity: flash }} />
      </Card>
    </BoothShell>
  );
}

// ─── Christmas Sticker Craft: a daily blank canvas ─────────────────────────
const CRAFT_PENS = ["#2B2A5E", "#B5443A", "#4E7E5C", "#D69B2D", "#8E5CB8", "#2C8EA3"];
const CANVAS_SIZE = 292;
type CraftPoint = { x: number; y: number };
type CraftTab = "base" | "addons" | "draw";
const CRAFT_TABS: { k: CraftTab; label: string; hint: string }[] = [
  { k: "base", label: "🧸 Sticker", hint: "Pick a sticker to start." },
  { k: "addons", label: "🎀 Add-ons", hint: "Tap an add-on, then tap the canvas." },
  { k: "draw", label: "✏️ Draw", hint: "Opens a drawing screen." },
];
type CraftExtra = { id: string; k: string; x: number; y: number };
const CRAFT_EXTRA_MAX = 12;
const EXTRA_SIZE = 64;
type CraftStroke = { id: string; color: string; width: number; points: CraftPoint[] };
const pathFor = (points: CraftPoint[]) => points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

export function StickerCraft() {
  const me = useMe();
  const [selectedBase, setSelectedBase] = useState<string | null>(null);
  const [pen, setPen] = useState(CRAFT_PENS[0]);
  const [tool, setTool] = useState<"pen" | "eraser" | "stamp">("pen");
  const [stamp, setStamp] = useState<string | null>(null);
  const [tab, setTab] = useState<CraftTab>("base");
  // iPhone swipe-back left the booth mid-stroke (2026-12-21): turn it off
  // while the drawing screen is open.
  const navigation = useNavigation();
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: tab !== "draw" });
    return () => navigation.setOptions({ gestureEnabled: true });
  }, [navigation, tab]);
  const pickTab = (k: CraftTab) => {
    setTab(k);
    if (k === "draw" && tool === "stamp") setTool("pen");
    if (k === "base" && tool === "stamp") setTool("pen");
    if (k === "addons") setTool("stamp");
  };
  const [strokes, setStrokes] = useState<CraftStroke[]>([]);
  const [extras, setExtras] = useState<CraftExtra[]>([]);
  // Undo: each change (a stroke, a stamp, a base, Clear) saves the canvas before it.
  const [history, setHistory] = useState<{ base: string | null; strokes: CraftStroke[]; extras: CraftExtra[] }[]>([]);
  const remember = () => setHistory((h) => [...h.slice(-40), { base: selectedBase, strokes, extras }]);
  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    setSelectedBase(last.base);
    setStrokes(last.strokes);
    setExtras(last.extras);
  };
  const [made, setMade] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!me) return;
    void hasCustomStickerToday().then((hasCraft) => {
      setMade(hasCraft);
    }).catch(() => {
      setMade(false);
    });
  }, [me]);

  const base = CRAFT_BASES.find((item) => item.id === selectedBase) ?? null;
  // On the web, locationX is measured from whatever was under the finger (the
  // base sticker's art, say), so taps over the art landed in the wrong spot
  // (2026-12-20). Measure from the canvas itself instead.
  const canvasRef = useRef<any>(null);
  // On the web (phone browsers too), tell the browser this box is for drawing,
  // so a finger here never scrolls or zooms the page.
  const setCanvasNode = (node: any) => {
    canvasRef.current = node;
    if (Platform.OS !== "web" || !node?.style || node.__crystalDraw) return;
    node.style.touchAction = "none";
    node.addEventListener("touchmove", (e: Event) => e.preventDefault(), { passive: false });
    node.__crystalDraw = true;
  };
  const pointFromEvent = (event: { nativeEvent: { locationX: number; locationY: number; pageX?: number; pageY?: number } }): CraftPoint => {
    let { locationX: x, locationY: y } = event.nativeEvent;
    const node = canvasRef.current as unknown as { getBoundingClientRect?: () => { left: number; top: number } } | null;
    if (Platform.OS === "web" && node?.getBoundingClientRect && event.nativeEvent.pageX !== undefined && event.nativeEvent.pageY !== undefined) {
      const r = node.getBoundingClientRect();
      x = event.nativeEvent.pageX - (r.left + window.scrollX) - 3;
      y = event.nativeEvent.pageY - (r.top + window.scrollY) - 3;
    }
    return { x: Math.max(0, Math.min(CANVAS_SIZE, x)), y: Math.max(0, Math.min(CANVAS_SIZE, y)) };
  };
  const beginStroke = (event: { nativeEvent: { locationX: number; locationY: number } }) => {
    if (made || saving) return;
    const id = `${Date.now()}-${Math.random()}`;
    if (tool === "stamp" && (!stamp || extras.length >= CRAFT_EXTRA_MAX)) return;
    remember();
    if (tool === "stamp" && stamp) {
      const p = pointFromEvent(event);
      setExtras((current) => [...current, { id, k: stamp, x: p.x, y: p.y }]);
      return;
    }
    setStrokes((current) => [...current, { id, color: tool === "eraser" ? "#FFFDF6" : pen, width: tool === "eraser" ? 18 : 5, points: [pointFromEvent(event)] }]);
    activeStroke.current = id;
  };
  const extendStroke = (event: { nativeEvent: { locationX: number; locationY: number } }) => {
    if (!activeStroke.current || made || saving) return;
    const point = pointFromEvent(event);
    setStrokes((current) => current.map((stroke) => stroke.id === activeStroke.current ? { ...stroke, points: [...stroke.points, point] } : stroke));
  };
  // On phones the page scrolled instead of drawing (2026-12-20): the canvas
  // now claims the touch first, won't hand it to the scroll view, and turns
  // page scrolling off until the finger lifts.
  const setPageScroll = usePageScroll();
  const endStroke = () => { activeStroke.current = null; setPageScroll(true); };
  const activeStroke = useRef<string | null>(null);
  const canDraw = () => !made && !saving && (tab === "draw" || (tab === "addons" && !!stamp));
  const drawingResponder = PanResponder.create({
    onStartShouldSetPanResponder: canDraw,
    onStartShouldSetPanResponderCapture: canDraw,
    onMoveShouldSetPanResponder: canDraw,
    onMoveShouldSetPanResponderCapture: canDraw,
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: (event) => { setPageScroll(false); beginStroke(event); },
    onPanResponderMove: extendStroke,
    onPanResponderRelease: endStroke,
    onPanResponderTerminate: endStroke,
  });

  const make = async () => {
    if (!me || made || saving) return;
    setSaving(true);
    setMessage(null);
    const compactStrokes = strokes.slice(-6).map((stroke) => ({
      color: stroke.color,
      width: stroke.width,
      points: stroke.points.slice(-24).map((point) => [Math.round(point.x * 10) / 10, Math.round(point.y * 10) / 10]),
    }));
    const result = await makeCustomSticker({ base: selectedBase, strokes: compactStrokes, extras: extras.map((e) => ({ k: e.k, x: Math.round(e.x), y: Math.round(e.y) })) });
    setSaving(false);
    if (result === true) {
      setMade(true);
      setMessage("Today's sticker is earned and saved in your Christmas market keepsakes.");
    } else if (result === false) {
      setMade(true);
      setMessage("You already made today's sticker. Come back tomorrow!");
    } else {
      setMessage("We couldn't save the sticker yet. Please try again.");
    }
  };

  if (!me || made === null) return null;

  const canvas = (
        <View ref={setCanvasNode} className="mt-3 items-center justify-center" style={{ width: CANVAS_SIZE, height: CANVAS_SIZE, maxWidth: "100%", backgroundColor: "#FFFDF6", borderWidth: 3, borderColor: "#D9CDB8", borderRadius: 22, overflow: "hidden" }} onTouchStart={() => { if (canDraw()) setPageScroll(false); }} onTouchEnd={() => setPageScroll(true)} onTouchCancel={() => setPageScroll(true)} {...drawingResponder.panHandlers}>
          {base && <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
            <SvgXml xml={base.svg} width={200} height={200} />
          </View>}
          {extras.map((e) => <View key={e.id} pointerEvents="none" style={{ position: "absolute", left: e.x - EXTRA_SIZE / 2, top: e.y - EXTRA_SIZE / 2 }}>
            <SvgXml xml={CRAFT_ACCESSORIES.find((a) => a.id === e.k)?.svg ?? ""} width={EXTRA_SIZE} height={EXTRA_SIZE} />
          </View>)}
          <Svg width={CANVAS_SIZE} height={CANVAS_SIZE} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">
            {strokes.map((stroke) => <Path key={stroke.id} d={pathFor(stroke.points)} stroke={stroke.color} strokeWidth={stroke.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
          </Svg>
          {!base && !strokes.length && !extras.length && <Text pointerEvents="none" className="font-body text-sm font-semibold" style={{ color: "#9B8B75" }}>{tab === "draw" ? "Draw here" : "Pick a sticker below"}</Text>}
        </View>
  );
  const undoRow = (
          <View className="mt-3 flex-row items-center justify-center" style={{ gap: 8 }}>
            <Pressable accessibilityLabel="Undo" onPress={undo} disabled={!history.length} className="items-center justify-center rounded-lg px-3" style={{ height: 32, backgroundColor: "#fff", borderWidth: 2, borderColor: "#EFE6D6", opacity: history.length ? 1 : 0.4 }}><Text className="font-body text-xs font-bold" style={{ color: INK }}>↶ Undo</Text></Pressable>
            <Pressable onPress={() => { if (strokes.length || selectedBase || extras.length) { remember(); setStrokes([]); setExtras([]); setSelectedBase(null); } }} className="items-center justify-center rounded-lg px-3" style={{ height: 32, backgroundColor: "#fff", borderWidth: 2, borderColor: "#EFE6D6" }}><Text className="font-body text-xs font-bold" style={{ color: INK }}>Clear</Text></Pressable>
          </View>
  );

  // Drawing gets its own screen with no page scroll at all (2026-12-21): on
  // phones the page kept moving under the pen even with the scroll lock.
  if (tab === "draw" && !made) {
    return (
      <PartyScreen backLabel="✓ Done" back={() => setTab("base")} scroll={false} bg={NAVY}>
        <Card style={{ alignItems: "center" }}>
          <Kicker color={RED}>✏️ Draw on your sticker</Kicker>
          {canvas}
          {undoRow}
          <View className="mt-3 flex-row flex-wrap items-center justify-center" style={{ gap: 8 }}>
            {CRAFT_PENS.map((color) => <Pressable key={color} accessibilityLabel={`Use ${color} pen`} onPress={() => { setPen(color); setTool("pen"); }} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: color, borderWidth: tool === "pen" && pen === color ? 3 : 1, borderColor: tool === "pen" && pen === color ? INK : "#EFE6D6" }} />)}
            <Pressable accessibilityLabel="Eraser" onPress={() => setTool("eraser")} className="items-center justify-center rounded-lg px-2" style={{ height: 32, backgroundColor: tool === "eraser" ? "#FFF3DD" : "#fff", borderWidth: 2, borderColor: tool === "eraser" ? GOLD : "#EFE6D6" }}><Text className="font-body text-xs font-bold" style={{ color: INK }}>⌫ Eraser</Text></Pressable>
          </View>
          <View className="mt-4 self-stretch"><Btn label="✓ Done drawing" onPress={() => setTab("base")} /></View>
        </Card>
      </PartyScreen>
    );
  }

  return (
    <BoothShell booth="craft" line="Pick a sticker, add cute extras, and draw on it!">
      <Card style={{ alignItems: "center" }}>
        <Kicker color={RED}>{made ? "Today's sticker is already earned" : "Your blank canvas"}</Kicker>
        {canvas}
        {!made && <>
          {undoRow}
          {/* One tool tray at a time, so the canvas stays in view (2026-12-20). */}
          <View className="mt-4 flex-row self-stretch rounded-2xl p-1" style={{ backgroundColor: "#F3ECDF", gap: 4 }}>
            {CRAFT_TABS.map((t) => <Pressable key={t.k} onPress={() => pickTab(t.k)} className="flex-1 items-center rounded-xl py-2" style={{ backgroundColor: tab === t.k ? "#fff" : "transparent", borderWidth: tab === t.k ? 2 : 0, borderColor: GOLD }}>
              <Text className="font-body text-[13px] font-extrabold" style={{ color: INK }}>{t.label}</Text>
            </Pressable>)}
          </View>
          <Text className="mt-2 text-center font-body text-xs" style={{ color: SUB }}>{CRAFT_TABS.find((t) => t.k === tab)?.hint}</Text>
          {tab === "base" && <View className="mt-2 flex-row flex-wrap justify-center" style={{ gap: 8 }}>
            {CRAFT_BASES.map((item) => <Pressable key={item.id} accessibilityLabel={item.label} onPress={() => { if (item.id !== selectedBase) { remember(); setSelectedBase(item.id); } }} className="items-center justify-center rounded-xl px-1" style={{ width: 68, minHeight: 68, backgroundColor: selectedBase === item.id ? "#FFF3DD" : "#fff", borderWidth: 2, borderColor: selectedBase === item.id ? GOLD : "#EFE6D6" }}>
              <SvgXml xml={item.svg} width={46} height={46} />
              <Text className="mt-1 text-center font-body text-[9px] font-bold" style={{ color: INK }} numberOfLines={2}>{item.label}</Text>
            </Pressable>)}
          </View>}
          {tab === "addons" && <View className="mt-2 flex-row flex-wrap justify-center" style={{ gap: 6 }}>
            {CRAFT_ACCESSORIES.map((a) => {
              const on = stamp === a.id;
              return <Pressable key={a.id} accessibilityLabel={a.label} onPress={() => { setStamp(a.id); setTool("stamp"); }} className="items-center justify-center rounded-xl" style={{ width: 50, height: 50, backgroundColor: on ? "#FFF3DD" : "#fff", borderWidth: 2, borderColor: on ? GOLD : "#EFE6D6" }}>
                <SvgXml xml={a.svg} width={34} height={34} />
              </Pressable>;
            })}
          </View>}
          {tab === "addons" && extras.length >= CRAFT_EXTRA_MAX && <Text className="mt-1 font-body text-[11px]" style={{ color: SUB }}>That's the most add-ons for one sticker.</Text>}
          <View className="mt-4 self-stretch"><Btn label={saving ? "Saving your sticker…" : "Save sticker craft ✨"} onPress={() => void make()} disabled={saving} /></View>
        </>}
        {message && <Body center style={{ marginTop: 12, color: made ? "#3F6B4C" : RED }}>{message}</Body>}
      </Card>
    </BoothShell>
  );
}

// ─── Cocoa Cabin: trade points for stickers ─────────────────────────────────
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
    } else setMsg(r.includes("enough") ? "Not enough points yet. Play a game!" : r.includes("already") ? "You already have that sticker." : r.includes("unknown item") ? "That price has changed. Pull down to refresh and try again." : "That didn't work. Try again.");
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
        {COCOA_SHOP.map(({ item, cost }) => {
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
      {/* Start here (2026-12-19): games cost 10 points, and the Soup Kitchen gives the first 50. */}
      <Card style={{ borderWidth: 3, borderColor: GOLD }}>
        <Kicker color={RED}>Start here</Kicker>
        <Body style={{ marginTop: 6 }}>Games cost 10 points. Give a sticker at the Soup Kitchen to get 50.</Body>
        <Info style={{ marginTop: 6 }}>Crystal gives $1 of real money to the Varwick Warming Center in New Haven, CT for each sticker. You can give one every day.</Info>
        <View style={{ marginTop: 10 }}>
          <Btn label="Go to the Soup Kitchen 🍲" onPress={() => router.push("/party/b/soup")} />
        </View>
      </Card>
      <Btn label="🎟 Your party card" color={GOLD} text={INK} onPress={() => router.push("/party/card")} />
      <Btn label="Mayor Vienka's guide" color="#fff" text={INK} onPress={() => setGuide(true)} />
      <Card>
        <Info label="How the party works" color={RED}>
        {[
          "Check in each day to walk in.",
          "Every booth has a sticker for your party card. Fill all 9 for the prize.",
          "Games cost 10 points to play and earn more. Give a sticker at the Soup Kitchen for 50 points.",
          "Trade points for stickers at the Cocoa Cabin.",
          "Party score: 1 per sticker, plus 10, 6 or 3 for 1st, 2nd or 3rd in a game.",
        ].map((t) => (
          <Body key={t} style={{ marginTop: 6 }}>
            • {t}
          </Body>
        ))}
        </Info>
      </Card>
    </BoothShell>
  );
}
