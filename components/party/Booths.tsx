import { useNavigation, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, PanResponder, Platform, Pressable, Text, TextInput, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { SvgXml } from "react-native-svg";

import { ArtSticker } from "@/components/ArtSticker";
import { CandleStand, PER_STAND, StandPager, standOf } from "@/components/party/CandleStand";
import { BoothShell, EarnedSticker, FriendPicker, useEarn, useFriendsHere } from "@/components/party/BoothShell";
import { PhotoStrip } from "@/components/party/PhotoStrip";
import { GluhweinGame } from "@/components/party/Gluhwein";
import { PropArt, WearingGrape, type Outfit } from "@/components/WearingGrape";
import { MayorGuide } from "@/components/party/MayorGuide";
import { TopScorers } from "@/components/party/TopScorers";
import { Body, Btn, Card, GOLD, INK, Kicker, LinkBtn, NAVY, PartyScreen, RED, SUB, usePageScroll } from "@/components/party/ui";
import { earnedDaily, earnedMilestones, mergePackPicks, ownedPackStickers, PACKS, stickerById, stickerDayOf } from "@/lib/book";
import { loadSettings } from "@/lib/stickerBook";
import { fetchBook, giftsFromMe } from "@/lib/social";
import { fetchAllEntries } from "@/lib/history";
import { addEvent, donatePoints, donateSticker, donatedStickerIds, donationError, myPartyStickers, refillPoints, events, fondueToday, getMarketLook, hangOnTree, hasCustomStickerToday, loadParty, makeCustomSticker, makeFondue, makeSoupSticker, myCard, myGifts, myPoints, mySanta, myCabinColors, myTrades, openGift, setMarketLook, soupState, soupDonors, type SoupDonor, cabinBuyers, type CabinBuyer, myThanks, type MyThanks, treeHangs, type TreeHang, type PartyEvent, type SantaGift, thankSanta, trade } from "@/lib/party";
import { CRAFT_ACCESSORIES, CRAFT_BASES } from "@/lib/craftBases";
import { FONDUE_DIPS, FONDUE_ITEMS, FONDUE_MAX, type FondueDip, type FondueItem, fondueSvg } from "@/lib/fondue";
import { BOOTH_EXPRESSIONS, BOOTH_PROPS, expressionIntensity, packPhotoStrip, PHOTO_EXPRESSIONS, PHOTO_PROPS, type PhotoExpressionId, type PhotoFrame, type PhotoPropId } from "@/lib/photoStrip";
import { CABIN_COLORS, cabinSticker, type CabinColor, swatchSvg } from "@/lib/cabinArt";
import { CABIN_SHOP } from "@/lib/partyEconomy";
import { BIG_TREE, onTree, ornamentArt, ornamentsForDay } from "@/lib/treeOrnaments";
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
/**
 * The big Gift Tree (2026-12-26, Gigi, migration 057): pick today's ornament,
 * tap a spot on the tree to hang it, and see everyone's. A new set each party
 * day, one ornament per person per day. Tap any ornament to see who hung it.
 */
export function GiftTree() {
  const { got, claim } = useEarn();
  const [had, setHad] = useState<boolean | null>(null);
  const [hangs, setHangs] = useState<TreeHang[]>([]);
  const [day, setDay] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [boxW, setBoxW] = useState(320);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const treeRef = useRef<any>(null);
  const me = useMe();
  const reload = async () => {
    if (!me) return;
    const [c, list, st] = await Promise.all([myCard(), treeHangs(), loadParty()]);
    setHad(c.has("gifts"));
    if (list) setHangs(list);
    setDay(st?.day ?? 1);
  };
  useEffect(() => { void reload(); }, [me]);
  const set = ornamentsForDay(day);
  const hungToday = hangs.some((h) => h.user_id === me?.id && h.today);
  const everHung = hangs.some((h) => h.user_id === me?.id);
  const W = Math.min(boxW, 420);
  const H = W * 1.2;
  const size = Math.max(30, W * 0.1);
  const hang = async () => {
    if (!selected || !spot || busy) return;
    setBusy(true);
    const ok = await hangOnTree(selected, spot.x, spot.y);
    setBusy(false);
    if (ok) {
      setSelected(null);
      setSpot(null);
      await reload();
    }
  };
  // Old ornaments (before spots) sit in a ring near the bottom of the tree.
  const placed = hangs.map((h, i) => (h.x !== null && h.y !== null ? h : { ...h, x: 0.22 + ((i * 0.137) % 0.56), y: 0.7 + ((i * 0.071) % 0.12) }));
  return (
    <BoothShell booth="gifts" line={hungToday ? "New ornaments tomorrow!" : "Tap the tree to hang today's ornament."}>
      {(got || had) && <EarnedSticker slot="gifts" />}
      {!got && had === false && everHung && <Btn label="Open my gift" onPress={() => void claim("gifts")} />}
      <Card>
        <View onLayout={(e) => setBoxW(e.nativeEvent.layout.width)} style={{ alignItems: "center" }}>
          <Pressable
            disabled={!selected || hungToday}
            ref={treeRef}
            onPress={(e) => {
              // Page coordinates work the same on phones and the web (a tap's
              // locationX is relative to whatever piece of the drawing was hit).
              const { pageX, pageY } = e.nativeEvent;
              treeRef.current?.measure((_x: number, _y: number, _w: number, _h: number, px: number, py: number) => setSpot(onTree((pageX - px) / W, (pageY - py) / H)));
            }}
            accessibilityLabel="The Gift Tree. Tap where to hang your ornament."
            style={{ width: W, height: H }}
          >
            <View pointerEvents="none">
              <SvgXml xml={BIG_TREE} width={W} height={H} />
            </View>
            {placed.map((h) => {
              const art = ornamentArt(h.ornament);
              if (!art) return null;
              return (
                <Pressable
                  key={h.id}
                  onPress={() => setRevealed(revealed === h.id ? null : h.id)}
                  accessibilityLabel={`${h.first_name}'s ${art.name}`}
                  style={{ position: "absolute", left: h.x! * W - size / 2, top: h.y! * H - size * 0.35, alignItems: "center" }}
                >
                  <SvgXml xml={art.svg} width={size} height={size * 1.2} />
                  {revealed === h.id && (
                    <View style={{ position: "absolute", top: size * 1.15, backgroundColor: "#fff", borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1.5, borderColor: INK }}>
                      <Text className="font-body font-bold" style={{ color: INK, fontSize: 12 }} numberOfLines={1}>{h.user_id === me?.id ? "You" : h.first_name}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
            {selected && spot && (
              <View pointerEvents="none" style={{ position: "absolute", left: spot.x * W - size / 2, top: spot.y * H - size * 0.35 }}>
                <SvgXml xml={ornamentArt(selected)!.svg} width={size} height={size * 1.2} />
              </View>
            )}
          </Pressable>
        </View>
        {hungToday ? (
          <Body center style={{ color: SUB, marginTop: 10 }}>You hung today's ornament. New ones tomorrow!</Body>
        ) : (
          <>
            <Text className="mt-3 text-center font-body font-bold" style={{ color: INK, fontSize: 15 }}>
              {selected ? (spot ? "Looks good? Hang it." : "Now tap a spot on the tree.") : "Pick today's ornament"}
            </Text>
            <View className="mt-2 flex-row flex-wrap justify-center" style={{ gap: 8 }}>
              {set.map((o) => (
                <Pressable
                  key={o.id}
                  onPress={() => setSelected(o.id)}
                  accessibilityRole="button"
                  accessibilityLabel={o.name}
                  accessibilityState={{ selected: selected === o.id }}
                  className="items-center justify-center"
                  style={{ width: 64, height: 72, borderRadius: 18, borderWidth: 3, borderColor: selected === o.id ? GOLD : "transparent" }}
                >
                  <SvgXml xml={o.svg} width={46} height={55} />
                </Pressable>
              ))}
            </View>
            <View style={{ marginTop: 12 }}>
              <Btn label={busy ? "Hanging…" : "Hang it"} onPress={() => void hang()} disabled={!selected || !spot || busy} />
            </View>
          </>
        )}
      </Card>
    </BoothShell>
  );
}

// ─── Secret Santa: open your friend's gift and note ─────────────────────────
export function SecretSanta() {
  const { got, claim } = useEarn();
  const [gifts, setGifts] = useState<SantaGift[] | null>(null);
  const [opened, setOpened] = useState<SantaGift | null>(null);
  const [thanks, setThanks] = useState("");
  const [mine, setMine] = useState<MyThanks | null>(null);
  const reload = async () => setGifts(await myGifts());
  useEffect(() => {
    void reload();
    void myThanks().then(setMine);
  }, []);
  const sayThanks = (g: SantaGift) => {
    void thankSanta(g.giver, thanks).then(reload);
    setThanks("");
    setOpened(null);
  };
  const open = async (g: SantaGift) => {
    await openGift(g.giver);
    setOpened({ ...g, opened_at: new Date().toISOString() });
    await claim("santa");
    await reload();
  };
  return (
    <BoothShell booth="santa" line={gifts?.length === 0 ? "No gift for you yet. Check back later!" : "Somebody left you a gift."}>
      {mine?.thanked_at && (
        <Card style={{ alignItems: "center" }}>
          <Text className="text-center font-display text-[21px] font-bold" style={{ color: INK }}>
            {mine.receiver_name} said thank you!
          </Text>
          {!!mine.note && <Body center style={{ marginTop: 6, fontStyle: "italic" }}>{`"${mine.note}"`}</Body>}
        </Card>
      )}
      {opened && (
        <Card style={{ alignItems: "center" }}>
          <ArtSticker id={opened.sticker} size={150} />
          <Text className="mt-2 text-center font-display text-[24px] font-bold" style={{ color: INK }}>
            From {opened.giver_name ?? "a friend"}
          </Text>
          {!!opened.note && <Body center style={{ marginTop: 6, fontStyle: "italic" }}>{`"${opened.note}"`}</Body>}
          <Body center style={{ marginTop: 6, color: SUB }}>
            It's in your sticker book now.
          </Body>
          <View style={{ marginTop: 10, alignSelf: "stretch" }}>
            <ThanksNote value={thanks} onChange={setThanks} name={opened.giver_name} />
            <Btn label={thanks.trim() ? "Send thank you" : "Say thank you"} onPress={() => sayThanks(opened)} />
          </View>
        </Card>
      )}
      {got && <EarnedSticker slot="santa" />}
      {(gifts ?? [])
        .filter((g) => g.giver !== opened?.giver)
        .map((g) => (
          <Card key={g.giver} style={{ alignItems: "center" }}>
            <Text style={{ fontSize: 72, lineHeight: 88 }}>{g.opened_at ? "🎀" : "🎁"}</Text>
            {g.opened_at ? (
              <>
                <Text className="text-center font-body text-[21px] font-bold" style={{ color: INK }}>From {g.giver_name ?? "a friend"}</Text>
                {!!g.note && <Body style={{ marginTop: 4, color: SUB }}>"{g.note}"</Body>}
                {g.thanked_at ? (
                  <Body center style={{ marginTop: 6, color: SUB }}>You said thank you.</Body>
                ) : (
                  <View style={{ marginTop: 10, alignSelf: "stretch" }}>
                    <ThanksNote value={thanks} onChange={setThanks} name={g.giver_name} />
                    <Btn label={thanks.trim() ? "Send thank you" : "Say thank you"} onPress={() => sayThanks(g)} />
                  </View>
                )}
              </>
            ) : (
              <View style={{ marginTop: 14, alignSelf: "stretch" }}><Btn label="Open your gift" onPress={() => void open(g)} /></View>
            )}
          </Card>
        ))}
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
  top,
  playing,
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
  top?: React.ReactNode;
  playing?: boolean;
}) {
  const me = useMe();
  const friends = useFriendsHere(me?.id) ?? [];
  const { got, claim, clear } = useEarn();
  const { list, reload } = useBoothEvents(kind);
  // The "you got a sticker" card belongs to this section. Starting a booth
  // game clears it, so it never sits on top of a game result (2026-12-26).
  useEffect(() => {
    if (playing) clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);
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
    <BoothShell booth={booth} line={line} playing={playing}>
      {top}
      {!playing && <Card>
        <Kicker color={RED}>{verb}</Kicker>
        <View style={{ marginTop: 10 }}>
          <FriendPicker friends={friends} value={pick} onChange={setPick} />
        </View>
        {extra?.(text, setText)}
        <View style={{ marginTop: 12 }}>
          <Btn label={btn ?? verb} onPress={() => void go()} disabled={!pick} />
        </View>
        {!!msg && <Body center style={{ marginTop: 8, color: "#3F6B4C", fontWeight: "700" }}>{msg}</Body>}
        {got && <View style={{ marginTop: 12 }}><EarnedSticker slot={slot} /></View>}
      </Card>}
      {forMe.length > 0 && !playing && (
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
  // Two stickers for 50 points stays daily stickers only (042).
  const [ownedDaily, setOwnedDaily] = useState<string[]>([]);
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
    const [state, entries, gifts, santa, book, local, partyIds, given] = await Promise.all([
      soupState(),
      fetchAllEntries(me.id).catch(() => []),
      giftsFromMe(me.id).catch(() => []),
      mySanta().catch(() => null),
      fetchBook(me.id).catch(() => null),
      loadSettings(me.id).catch(() => null),
      me.is_anonymous ? Promise.resolve([] as string[]) : myPartyStickers().catch(() => [] as string[]),
      donatedStickerIds().catch(() => new Set<string>()),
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
    // Every sticker you have can be given (2026-12-26, migration 051): daily,
    // pack, milestone and party stickers. Not decor (free) or notes (a
    // friend's words). Ones you already gave are gone for good.
    const earned = [...new Set([...(book?.settings?.earned ?? []), ...(local?.earned ?? [])])];
    const picks = mergePackPicks(book?.settings?.packPicks, local?.packPicks);
    const extra = [
      ...PACKS.flatMap((pk) => ownedPackStickers(pk.id, earned, picks)).map((x) => x.id),
      ...earnedMilestones(entries).map((x) => x.id),
      ...partyIds,
    ].filter((id) => !given.has(id) && !!stickerById(id));
    const all = [...usable, ...new Set(extra)];
    setOwned(all);
    setOwnedDaily(usable);
    // Only one to give: it's already picked (2026-12-21).
    setSelected((cur) => (cur && all.includes(cur) ? cur : all.length === 1 ? all[0] : null));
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
      setMsg({ text: "Your 50 points added $1 from Crystal to the Varick Warming Center.", good: true });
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
      setMsg({ text: "+50 points for you, and Crystal added $1 to the Varick Warming Center in New Haven. Come back tomorrow to give again. Now go play!", good: true });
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

  const refillOpen = stickerDonatedToday && !refilledToday && points !== null && points < 10;
  // Giving 50 points (once, $1) shows any time, not only after a sticker (2026-12-26).
  const canGivePoints = !pointsDonated && points !== null && points >= 50;
  return (
    <BoothShell booth="soup" line={stickerDonatedToday ? "Thank you! Come back tomorrow to give again." : "Give a sticker every day, get 50 points."}>
      {got && <EarnedSticker slot="soup" />}
      {!!msg && <Body center style={{ color: msg.good ? "#3F6B4C" : RED, fontWeight: "700" }}>{msg.text}</Body>}
      {loadError && <Body style={{ color: RED }}>{donationError("schema cache")}</Body>}
      {!stickerDonatedToday && points !== null && (
        owned.length ? (
          <View>
            <StickerPick owned={owned} picked={selected ? [selected] : []} onPick={setSelected} disabled={!!busy} />
            <View style={{ marginTop: 18 }}><Btn label={busy === "sticker" ? "Giving…" : "Give this sticker"} onPress={() => void giveSticker()} disabled={!selected || !!busy || loadError} /></View>
          </View>
        ) : (
          <Body>No stickers to give right now. Check in to earn one.</Body>
        )
      )}
      {refillOpen && (
        <View>
          <Kicker>Out of points?</Kicker>
          <Body style={{ marginTop: 4, color: SUB }}>{ownedDaily.length < 2 ? "Two daily stickers get you 50 more. Check in to earn some." : "Give 2 daily stickers for 50 more."}</Body>
          {ownedDaily.length >= 2 && (
            <>
              <View style={{ marginTop: 14 }}><StickerPick owned={ownedDaily} picked={refillPicks} onPick={toggleRefill} disabled={!!busy} /></View>
              <View style={{ marginTop: 18 }}><Btn label={busy === "refill" ? "Giving…" : `Give 2 stickers`} onPress={() => void giveRefill()} disabled={refillPicks.length !== 2 || !!busy || loadError} /></View>
            </>
          )}
        </View>
      )}
      {donatedAny && !crafted && <Btn label={busy === "craft" ? "Making…" : "Make a soup bowl sticker"} color={stickerDonatedToday && !refillOpen ? RED : "#fff"} text={stickerDonatedToday && !refillOpen ? "#fff" : INK} onPress={() => void craft()} disabled={!!busy} />}
      <View style={{ gap: 6 }}>
        <Body style={{ color: SUB }}>
          <Text accessibilityLiveRegion="polite" style={{ color: INK, fontWeight: "700" }}>{points === null ? "" : dollars(community)}</Text>
          {points === null ? " " : " raised for the Warming Center"}
        </Body>
        {canGivePoints && <Btn label={busy === "points" ? "Giving…" : "Give 50 points for $1 more"} color="#fff" text={INK} onPress={() => void givePoints()} disabled={!!busy || loadError} />}
        {!pointsDonated && points !== null && points < 50 && <Body center style={{ color: SUB }}>You can also give 50 points for $1 more, once. You have {points}.</Body>}
      </View>
      <SoupDonors refresh={msg?.text ?? null} />
    </BoothShell>
  );
}

const dollars = (cents: number) => (cents % 100 ? `$${(cents / 100).toFixed(2)}` : `$${cents / 100}`);

/** Your stickers, three across. The first three show; the rest are a tap away. */
function StickerPick({ owned, picked, onPick, disabled }: { owned: string[]; picked: string[]; onPick: (id: string) => void; disabled: boolean }) {
  const [all, setAll] = useState(false);
  return (
    <View>
      <View className="flex-row flex-wrap justify-center" style={{ gap: 6 }}>
        {(all ? owned : owned.slice(0, 3)).map((id) => {
          const a = stickerById(id);
          const on = picked.includes(id);
          return (
            <Pressable key={id} disabled={disabled} onPress={() => onPick(id)} accessibilityRole="button" accessibilityLabel={a?.name ?? "Sticker"} accessibilityState={{ selected: on }} className="items-center justify-center" style={{ width: "31%", maxWidth: 120, aspectRatio: 1, borderRadius: 24, borderWidth: 4, borderColor: on ? GOLD : "transparent" }}>
              {a && <SvgXml xml={a.svg} width={84} height={84} />}
            </Pressable>
          );
        })}
      </View>
      {owned.length > 3 && !all && <LinkBtn label="More stickers ›" onPress={() => setAll(true)} />}
    </View>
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
    <BoothShell booth="wish" sky={["#14122A", "#1F1A3A"]} line="Write a prayer or wish. All are anonymous.">
      {got && <EarnedSticker slot="wish" />}
      <Card>
        <TextInput value={message} onChangeText={setMessage} maxLength={240} multiline placeholder={wishExample} placeholderTextColor="#A89A8C" className="rounded-2xl px-4 py-3 font-body text-[19px]" style={{ minHeight: 110, lineHeight: 26, backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#E2D7C4", color: INK, textAlignVertical: "top" }} />
        <View style={{ marginTop: 12 }}>
          {placing ? (
            <Btn label="Cancel" onPress={() => setPlacing(false)} />
          ) : (
            <Btn label="Place your candle" onPress={startPlacing} disabled={!message.trim()} />
          )}
        </View>
      </Card>
      <Card>
        {read ? (
          <Text className="text-center font-body text-[20px] italic" style={{ color: INK, lineHeight: 28 }}>
            "{String((read.data as { message?: string } | null)?.message ?? "A quiet wish.")}"
          </Text>
        ) : (
          <Body style={{ color: SUB }}>{placing ? "Tap an empty cup." : "Tap a candle to read its wish."}</Body>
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
export function Gluhwein() {
  const [playing, setPlaying] = useState(false);
  return (
    <ForAFriend
      booth="gluhwein"
      line="Test your Glühwein skills and earn the apprenticeship."
      top={<GluhweinGame onPlaying={setPlaying} />}
      playing={playing}
      kind="toast"
      slot="gluhwein"
      verb="Clink mugs with a friend"
      btn="Prost!"
      done={(n) => `Prost! You raised a purple mug to ${n}.`}
    />
  );
}

// ─── Fondue Fountain: build a stick, dip it, it becomes a sticker ─────────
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
    <BoothShell booth="fondue" line={today ? "Come back tomorrow for another stick." : `Pick up to ${FONDUE_MAX} treats, then a dip.`}>
      {got && <EarnedSticker slot="fondue" />}
      <Card style={{ alignItems: "center" }}>
        <View style={{ opacity: today || items.length ? 1 : 0.35 }}>
          <SvgXml xml={fondueSvg(shown.items, shown.dip)} width={190} height={190} />
        </View>
        {!today && (
          <>
            <View className="mt-3 flex-row flex-wrap justify-center" style={{ gap: 4 }}>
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
                    className="items-center"
                    style={{ width: 106, borderRadius: 20, paddingVertical: 8, borderWidth: 4, borderColor: on ? GOLD : "transparent", opacity: full ? 0.4 : 1 }}
                  >
                    <SvgXml xml={fondueSvg([t.k], "white").replace("rotate(-24 28 30)", "translate(0 18)").replace(/viewBox="[^"]*"/, 'viewBox="13 15 30 30"')} width={60} height={60} />
                    <Text className="text-center font-body font-bold" style={{ color: INK, fontSize: 15.5 }}>
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View className="mt-4 flex-row flex-wrap justify-center" style={{ gap: 8 }}>
              {FONDUE_DIPS.map((d) => (
                <Pressable
                  key={d.k}
                  onPress={() => setDip(d.k)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: dip === d.k }}
                  className="items-center"
                  style={{ width: 98, paddingVertical: 6 }}
                >
                  <View style={{ padding: 3, borderRadius: 30, borderWidth: 4, borderColor: dip === d.k ? GOLD : "transparent" }}>
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: d.c, borderWidth: 2, borderColor: INK }} />
                  </View>
                  <Text className="text-center font-body font-bold" style={{ color: INK, fontSize: 16 }}>
                    {d.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={{ marginTop: 18, alignSelf: "stretch" }}>
              <Btn label={busy ? "Dipping…" : "Dip it!"} onPress={() => void make()} disabled={busy || !items.length} />
            </View>
          </>
        )}
      </Card>
      {!!msg && <Body center style={{ color: msg.startsWith("Your") ? "#3F6B4C" : RED, fontWeight: "700" }}>{msg}</Body>}
      {!!list.length && <Body style={{ color: SUB }}>{list.length} stick{list.length === 1 ? "" : "s"} dipped by you and your friends</Body>}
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
    <BoothShell booth="booth" line={phase === "done" ? "Your sticker strip" : phase === "friends" ? `${joinNames(joining)} ${joining.length === 1 ? "is" : "are"} jumping in!` : countdown ? "Change your look before the flash." : "Dress up and pose for 4 photos."}>
      <Card>
        <View className="flex-row items-center justify-center" style={{ gap: 14 }}>
          {posing && (
            <View className="items-center rounded-3xl" style={{ flex: 1, maxWidth: 240, backgroundColor: countdown ? "#2B2A5E" : "transparent", paddingVertical: 12 }}>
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
                  <Text pointerEvents="none" className="font-display font-bold" style={{ position: "absolute", top: 0, left: 0, color: GOLD, fontSize: 48, lineHeight: 52 }}>{countdown}</Text>
                )}
              </View>
              <Text className="font-display text-[20px] font-bold" style={{ color: countdown ? "#FFF3DD" : INK }}>{profile?.name ?? "Your grape"}</Text>
            </View>
          )}
          <PhotoStrip frames={photos} back={back} width={posing ? 120 : 210} />
        </View>

        {posing && (
          <>
            <Text className="mt-5 text-center font-body text-[19px] font-bold" style={{ color: INK }}>Pick 2 props</Text>
            <View className="mt-2 flex-row flex-wrap justify-center" style={{ gap: 7 }}>
              {BOOTH_PROPS.map((item) => {
                const on = props.includes(item.id);
                return (
                  <Pressable key={item.id} onPress={() => chooseProp(item.id)} accessibilityLabel={item.label} className="items-center justify-center" style={{ width: 72, height: 72, borderRadius: 20, borderWidth: 4, borderColor: on ? GOLD : "transparent" }}>
                    <PropArt outfit={item.outfit[0]} size={54} />
                  </Pressable>
                );
              })}
            </View>
            <Text className="mt-5 text-center font-body text-[19px] font-bold" style={{ color: INK }}>Pick a face</Text>
            <View className="mt-2 flex-row flex-wrap justify-center" style={{ gap: 6 }}>
              {BOOTH_EXPRESSIONS.map((item) => (
                <Pressable key={item.id} onPress={() => chooseExpression(item.id)} accessibilityLabel={item.label} className="items-center justify-center" style={{ width: 76, paddingVertical: 6, borderRadius: 20, borderWidth: 4, borderColor: expression === item.id ? GOLD : "transparent" }}>
                  <WearingGrape color={profile?.color} size={42} emotionPrimary={item.primary} plutchikEmotion={expressionIntensity(item)} />
                  <Text numberOfLines={1} adjustsFontSizeToFit className="mt-1 text-center font-body text-[14px] font-bold" style={{ color: INK }}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
            <View className="mt-5 flex-row items-center justify-center" style={{ gap: 14 }}>
              {BACKS.map((b) => (
                <Pressable key={b} accessibilityLabel="Strip color" onPress={() => setBack(b)} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: b, borderWidth: back === b ? 3 : 1, borderColor: back === b ? INK : "#E2D7C4" }} />
              ))}
            </View>
            <View style={{ marginTop: 20 }}>
              <Btn label={!friends ? "Loading…" : countdown !== null ? `Photo ${photos.length + 1} in ${countdown}…` : "Start"} onPress={() => void shoot()} disabled={!friends || countdown !== null} />
            </View>
          </>
        )}

        {phase === "done" && joining.length > 0 && (
          <Body center style={{ marginTop: 10, fontWeight: "700" }}>{joinNames(joining)} jumped into your strip!</Body>
        )}
        {phase === "done" && got && (
          <Body center style={{ marginTop: 10, fontWeight: "700", color: "#3F6B4C" }}>You got the Sticker Booth sticker!</Body>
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
            <View style={{ gap: 10 }}>
              <Btn label="Keep the look and Photo" onPress={() => { setKeepLook(true); void setMarketLook(me.id, { outfit: selectedOutfit, expressionPrimary: selectedExpression.primary, plutchikEmotion: expressionIntensity(selectedExpression) }); }} />
              <Btn label="Just the Photo" color="#fff" text={INK} onPress={() => { setKeepLook(false); void setMarketLook(me.id, null); }} />
            </View>
          </View>
        )}
        {keepLook !== null && <Body center style={{ marginTop: 10, color: SUB }}>{keepLook ? "Your look is set for today." : "Your look stays in the photo."}</Body>}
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
  { k: "base", label: "Sticker", hint: "Pick a sticker to start." },
  { k: "addons", label: "Extras", hint: "Tap an extra, then tap the canvas." },
  { k: "draw", label: "Draw", hint: "Opens a drawing screen." },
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
    // The saved row has to stay under 2000 bytes (2026-12-26). Each stroke is
    // thinned to evenly spaced points and packed as base-36 pairs; if it's
    // still too big, keep fewer points until it fits. Nothing reads the
    // drawing back yet, so the packed form is safe to change later.
    const thin = <T,>(pts: T[], n: number) => (pts.length <= n ? pts : Array.from({ length: n }, (_, i) => pts[Math.round((i * (pts.length - 1)) / (n - 1))]));
    const b36 = (v: number) => Math.max(0, Math.min(1295, Math.round(v))).toString(36).padStart(2, "0");
    const pack = (n: number) => ({
      base: selectedBase,
      strokes: strokes.slice(-12).map((st) => ({ c: st.color, w: Math.round(st.width), p: thin(st.points, n).map((pt) => b36(pt.x) + b36(pt.y)).join("") })),
      extras: extras.slice(-16).map((ex) => ({ k: ex.k, x: Math.round(ex.x), y: Math.round(ex.y) })),
    });
    let payload = pack(40);
    for (const n of [30, 22, 16, 10, 6]) {
      if (JSON.stringify(payload).length < 1500) break;
      payload = pack(n);
    }
    const result = await makeCustomSticker(payload);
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
          {!base && !strokes.length && !extras.length && <Text pointerEvents="none" className="font-body text-[18px]" style={{ color: "#7A6B55" }}>{tab === "draw" ? "Draw here" : "Pick a sticker below"}</Text>}
        </View>
  );
  const undoRow = (
          <View className="mt-3 flex-row items-center justify-center" style={{ gap: 8 }}>
            <Pressable accessibilityLabel="Undo" onPress={undo} disabled={!history.length} className="items-center justify-center px-4" style={{ height: 44, opacity: history.length ? 1 : 0.4 }}><Text className="font-body text-[18px] font-bold" style={{ color: INK }}>Undo</Text></Pressable>
            <Pressable onPress={() => { if (strokes.length || selectedBase || extras.length) { remember(); setStrokes([]); setExtras([]); setSelectedBase(null); } }} className="items-center justify-center px-4" style={{ height: 44 }}><Text className="font-body text-[18px] font-bold" style={{ color: INK }}>Clear</Text></Pressable>
          </View>
  );

  // Drawing gets its own screen with no page scroll at all (2026-12-21): on
  // phones the page kept moving under the pen even with the scroll lock.
  if (tab === "draw" && !made) {
    return (
      <PartyScreen backLabel="Done" back={() => setTab("base")} scroll={false} bg={NAVY}>
        <Card style={{ alignItems: "center" }}>
          {canvas}
          {undoRow}
          <View className="mt-3 flex-row flex-wrap items-center justify-center" style={{ gap: 8 }}>
            {CRAFT_PENS.map((color) => <Pressable key={color} accessibilityLabel={`Use ${color} pen`} onPress={() => { setPen(color); setTool("pen"); }} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color, borderWidth: tool === "pen" && pen === color ? 3 : 1, borderColor: tool === "pen" && pen === color ? INK : "#EFE6D6" }} />)}
            <Pressable accessibilityLabel="Eraser" onPress={() => setTool("eraser")} className="items-center justify-center px-3" style={{ height: 44 }}><Text className="font-body text-[18px] font-bold" style={{ color: tool === "eraser" ? RED : INK }}>Eraser</Text></Pressable>
          </View>
          <View className="mt-4 self-stretch"><Btn label="Done drawing" onPress={() => setTab("base")} /></View>
        </Card>
      </PartyScreen>
    );
  }

  return (
    <BoothShell booth="craft" line={made ? "Come back tomorrow for another." : "Make your own sticker. One a day."}>
      <Card style={{ alignItems: "center" }}>
        {(!made || !!base || strokes.length + extras.length > 0) && canvas}
        {!made && <>
          {undoRow}
          {/* One tool tray at a time, so the canvas stays in view (2026-12-20). */}
          <View className="mt-3 flex-row justify-center self-stretch" style={{ gap: 8 }}>
            {CRAFT_TABS.map((t) => <Pressable key={t.k} onPress={() => pickTab(t.k)} accessibilityRole="tab" accessibilityState={{ selected: tab === t.k }} className="items-center px-3 py-2.5">
              <Text className="font-body text-[19px]" style={{ fontWeight: tab === t.k ? "700" : "500", color: tab === t.k ? RED : SUB }}>{t.label}</Text>
            </Pressable>)}
          </View>
          <Text className="mt-1 text-center font-body text-[17px]" style={{ color: SUB }}>{CRAFT_TABS.find((t) => t.k === tab)?.hint}</Text>
          {tab === "base" && <View className="mt-2 flex-row flex-wrap justify-center" style={{ gap: 8 }}>
            {CRAFT_BASES.map((item) => <Pressable key={item.id} accessibilityLabel={item.label} onPress={() => { if (item.id !== selectedBase) { remember(); setSelectedBase(item.id); } }} className="items-center justify-center" style={{ width: 78, height: 78, borderRadius: 20, borderWidth: 4, borderColor: selectedBase === item.id ? GOLD : "transparent" }}>
              <SvgXml xml={item.svg} width={62} height={62} />
            </Pressable>)}
          </View>}
          {tab === "addons" && <View className="mt-2 flex-row flex-wrap justify-center" style={{ gap: 6 }}>
            {CRAFT_ACCESSORIES.map((a) => {
              const on = stamp === a.id;
              return <Pressable key={a.id} accessibilityLabel={a.label} onPress={() => { setStamp(a.id); setTool("stamp"); }} className="items-center justify-center" style={{ width: 62, height: 62, borderRadius: 18, borderWidth: 4, borderColor: on ? GOLD : "transparent" }}>
                <SvgXml xml={a.svg} width={46} height={46} />
              </Pressable>;
            })}
          </View>}
          {tab === "addons" && extras.length >= CRAFT_EXTRA_MAX && <Text className="mt-1 text-center font-body text-[16px]" style={{ color: SUB }}>That's the most extras for one sticker.</Text>}
          <View className="mt-4 self-stretch"><Btn label={saving ? "Saving your sticker…" : "Save my sticker"} onPress={() => void make()} disabled={saving} /></View>
        </>}
        {message && <Body center style={{ marginTop: 12, color: made ? "#3F6B4C" : RED }}>{message}</Body>}
      </Card>
    </BoothShell>
  );
}

// ─── Collectors' Cabin: trade points for ornaments ───────────────────────────────
/** One ornament. A glint of light slides across the ones you have. */
function Ornament({ xml, shine, size = 166 }: { xml: string; shine: boolean; size?: number }) {
  const glint = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!shine) return;
    const loop = Animated.loop(Animated.sequence([Animated.delay(1800), Animated.timing(glint, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }), Animated.delay(2600)]));
    loop.start();
    return () => loop.stop();
  }, [glint, shine]);
  // The ball inside the drawing: center (87, 102) of 174, radius 64.
  const u = size / 174;
  return (
    <View style={{ width: size, height: size }}>
      <SvgXml xml={xml} width={size} height={size} />
      {shine && (
        <View pointerEvents="none" style={{ position: "absolute", left: 23 * u, top: 38 * u, width: 128 * u, height: 128 * u, borderRadius: 64 * u, overflow: "hidden" }}>
          <Animated.View style={{ position: "absolute", top: -20 * u, width: 22 * u, height: 170 * u, backgroundColor: "#FFFFFF", opacity: 0.38, transform: [{ translateX: glint.interpolate({ inputRange: [0, 1], outputRange: [-70 * u, 190 * u] }) }, { rotate: "22deg" }] }} />
        </View>
      )}
    </View>
  );
}

export function CollectorsCabin() {
  const me = useMe();
  const [pts, setPts] = useState<number | null>(null);
  const [owned, setOwned] = useState<Set<string>>(new Set());
  const [colors, setColors] = useState<Record<string, CabinColor>>({});
  // The character you tapped, and the color you're trying on it.
  const [pick, setPick] = useState<{ item: string; cost: number; color: CabinColor } | null>(null);
  const [buying, setBuying] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const reload = async () => {
    const [p, t, c] = await Promise.all([myPoints(), myTrades(), myCabinColors()]);
    setPts(p);
    setOwned(new Set(t));
    setColors(c);
  };
  useEffect(() => {
    void reload();
  }, []);
  const buy = async () => {
    if (!pick || buying || !me) return;
    setBuying(true);
    setMsg(null);
    // The color goes first: if it can't be saved, no points are spent.
    if (!(await addEvent(me.id, "cabin_color", "cabin", null, { item: pick.item, color: pick.color }))) setMsg("That didn't work. Try again.");
    else {
      const r = await trade(pick.item, pick.cost);
      if (typeof r === "number") {
        setMsg(`${cabinSticker(pick.item)?.name} is yours! It's in your sticker book.`);
        await reload();
        setPick(null);
      } else setMsg(r.includes("enough") ? "Not enough points yet. Play a game!" : r.includes("already") ? "You already have that sticker." : r.includes("unknown item") ? "That price has changed. Close the app, open it and try again." : "That didn't work. Try again.");
    }
    setBuying(false);
  };

  if (pick) {
    const a = cabinSticker(pick.item, pick.color)!;
    const short = pick.cost - (pts ?? 0);
    return (
      <BoothShell booth="cabin" line="Pick a color.">
        <View className="items-center">
          <View accessible accessibilityRole="image" accessibilityLabel={`${a.name}, ${CABIN_COLORS.find((c) => c.k === pick.color)?.label}`}>
            <Ornament xml={a.svg} shine size={250} />
          </View>
          <View className="flex-row flex-wrap justify-center" style={{ marginTop: 16, gap: 6 }}>
            {CABIN_COLORS.map((c) => {
              const on = c.k === pick.color;
              return (
                <Pressable key={c.k} onPress={() => setPick({ ...pick, color: c.k })} accessibilityRole="button" accessibilityLabel={c.label} accessibilityState={{ selected: on }} className="items-center justify-center" style={{ width: 98, paddingVertical: 8, borderRadius: 20, borderWidth: 4, borderColor: on ? GOLD : "transparent" }}>
                  <SvgXml xml={swatchSvg(c.k)} width={48} height={54} />
                  <Text className="mt-1 font-body text-[17px] font-bold" style={{ color: INK }}>{c.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        {!!msg && <Body center style={{ fontWeight: "700" }}>{msg}</Body>}
        <View style={{ gap: 8 }}>
          <Btn label={buying ? "Trading…" : `Get it for ${pick.cost} points`} disabled={buying || pts === null || short > 0} onPress={() => void buy()} />
          {pts !== null && short > 0 && <Body center style={{ color: SUB }}>You need {short} more points.</Body>}
          <LinkBtn label="Pick someone else" disabled={buying} onPress={() => { setMsg(null); setPick(null); }} />
        </View>
      </BoothShell>
    );
  }

  return (
    <BoothShell booth="cabin" line={pts === null ? " " : `${CABIN_SHOP.filter((x) => owned.has(x.item)).length} of ${CABIN_SHOP.length} collected. You have ${pts} points.`}>
      {!!msg && <Body center style={{ fontWeight: "700", color: "#3F6B4C" }}>{msg}</Body>}
      <View className="flex-row flex-wrap justify-center" style={{ rowGap: 20, marginHorizontal: -12 }}>
        {CABIN_SHOP.map(({ item, cost }) => {
          const a = cabinSticker(item, colors[item])!;
          const have = owned.has(item);
          return (
            <Pressable key={item} disabled={have || pts === null} onPress={() => { setMsg(null); setPick({ item, cost, color: a.color }); }} accessibilityRole="button" accessibilityLabel={have ? `${a.name}, yours` : `${a.name}, ${cost} points. Pick a color.`} className="items-center" style={{ width: "50%", paddingHorizontal: 4 }}>
              {/* The name is on the ribbon. */}
              <Ornament xml={a.svg} shine={have} />
              <Text className="mt-1 font-body text-[19px] font-bold" style={{ color: have ? "#3F6B4C" : (pts ?? 0) >= cost ? RED : SUB, lineHeight: 28 }}>
                {have ? "Yours" : `${cost} points`}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <CabinBuyers refresh={pts} />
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
    <BoothShell booth="center" line={n === null ? "Ahoj! Welcome back!" : n >= 9 ? "You filled your card! Come get your prize." : n ? `You've filled ${n} of 9 on your card.` : "My guide is right here whenever you want to read it again."}>
      {/* The Mayor's guide is a storybook you can read again any time (2026-12-26). */}
      <View style={{ gap: 12 }}>
        <TopScorers />
        <Btn label="📖 Read the Mayor's guide" onPress={() => setGuide(true)} />
        <LinkBtn label="Your party card ›" onPress={() => router.push("/party/card")} />
        {/* Replace, so Back from the Soup Kitchen goes to the market, not the Mayor (2026-12-26). */}
        <LinkBtn label="Go to the Soup Kitchen ›" onPress={() => router.replace("/party/b/soup")} />
      </View>
    </BoothShell>
  );
}

// ─── Who gave and who bought (2026-12-27, migration 061) ────────────────────
function GaveList({ title, empty, children, count }: { title: string; empty: string; count: number; children: React.ReactNode }) {
  return (
    <Card style={{ marginTop: 4 }}>
      <Text className="font-display font-bold" style={{ fontSize: 21, color: INK }}>
        {title}
      </Text>
      {count === 0 ? <Body style={{ marginTop: 4, color: SUB }}>{empty}</Body> : <View style={{ marginTop: 6, gap: 8 }}>{children}</View>}
    </Card>
  );
}

function GaveRow({ name, mine, what, art }: { name: string; mine: boolean; what: string; art?: React.ReactNode }) {
  return (
    <View className="flex-row items-center" style={{ gap: 10, minHeight: 40 }}>
      {art}
      <Text className="font-body" style={{ flex: 1, fontSize: 17, lineHeight: 23, color: INK }}>
        <Text style={{ fontWeight: "700" }}>{mine ? "You" : name}</Text> {what}
      </Text>
    </View>
  );
}

/** Varick Soup Kitchen: who donated and what, newest first. */
function SoupDonors({ refresh }: { refresh: string | null }) {
  const [rows, setRows] = useState<SoupDonor[] | null>(null);
  useEffect(() => {
    void soupDonors().then(setRows);
  }, [refresh]);
  if (!rows) return null;
  return (
    <GaveList title="Who gave" empty="No one has given yet. Be the first!" count={rows.length}>
      {rows.map((r, i) => (
        <GaveRow
          key={i}
          name={r.first_name}
          mine={r.mine}
          what={r.method === "points" ? "gave 50 points ($1)" : r.stickers.length > 1 ? `gave ${r.stickers.length} stickers` : "gave a sticker"}
          art={
            r.method === "points" ? (
              <Text style={{ width: 40, textAlign: "center", fontSize: 26 }}>🪙</Text>
            ) : (
              <View className="flex-row" style={{ width: r.stickers.length > 1 ? 64 : 40 }}>
                {r.stickers.slice(0, 2).map((id, j) => (
                  <View key={id} style={{ marginLeft: j ? -16 : 0 }}>
                    <ArtSticker id={id} size={40} />
                  </View>
                ))}
              </View>
            )
          }
        />
      ))}
    </GaveList>
  );
}

/** Collectors' Cabin: who bought which item, newest first. */
function CabinBuyers({ refresh }: { refresh: number | null }) {
  const [rows, setRows] = useState<CabinBuyer[] | null>(null);
  useEffect(() => {
    void cabinBuyers().then(setRows);
  }, [refresh]);
  if (!rows) return null;
  return (
    <GaveList title="Who bought" empty="No one has bought a collector's item yet." count={rows.length}>
      {rows.map((r, i) => {
        const a = cabinSticker(r.item, r.color ?? undefined);
        return (
          <GaveRow
            key={i}
            name={r.first_name}
            mine={r.mine}
            what={`bought ${a?.name ?? "a collector's item"}`}
            art={a ? <SvgXml xml={a.svg} width={40} height={40} /> : undefined}
          />
        );
      })}
    </GaveList>
  );
}

/** An optional note with the Secret Santa thank you (061): up to 140 characters. */
function ThanksNote({ value, onChange, name }: { value: string; onChange: (v: string) => void; name: string | null }) {
  return (
    <View style={{ marginBottom: 8 }}>
      <TextInput
        value={value}
        onChangeText={onChange}
        maxLength={140}
        multiline
        placeholder={`Add a note for ${name ?? "your Santa"} (optional)`}
        placeholderTextColor="#A89A8C"
        className="rounded-2xl px-4 py-3 font-body text-[17px]"
        style={{ minHeight: 70, lineHeight: 23, backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#E2D7C4", color: INK, textAlignVertical: "top" }}
      />
      {value.length > 100 && <Text className="mt-1 text-right font-body text-[13px]" style={{ color: SUB }}>{140 - value.length} left</Text>}
    </View>
  );
}
