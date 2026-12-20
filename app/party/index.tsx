import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";

import { MayorGuide } from "@/components/party/MayorGuide";
import { PlazaMap } from "@/components/party/PlazaMap";
import { StreetWalk } from "@/components/party/StreetWalk";
import { Body, Bubble, Btn, Card, CREAM, FriendBar, GOLD, Host, INK, Kicker, Loading, NAVY, PartyScreen, RED, Title } from "@/components/party/ui";
import { type Grape, myGrape } from "@/lib/grape";
import { fetchAllEntries } from "@/lib/history";
import {
  BOOTH_NAME,
  type Booth,
  boothDay,
  boothOpen,
  CARD_SLOTS,
  fmtDay,
  FRIENDS_NEEDED,
  getMarketLook,
  guests,
  type Guest,
  loadParty,
  markGuideSeen,
  myCard,
  myGifts,
  myPoints,
  soupState,
  type PartyState,
  PLAZAS,
} from "@/lib/party";
import { PARTY_ICON, PARTY_ICON_GREY } from "@/lib/partyArt";
import { PARTY_ECONOMY } from "@/lib/partyEconomy";
import { GLUHWEIN_COST, gluhweinPassed } from "@/lib/gluhwein";
import { isSoundOn, setQuiet, setSoundOn, startPartySound } from "@/lib/partySound";
import { shareInvite } from "@/lib/share";
import { useAuthStore } from "@/store/useAuthStore";

const dayName = (n: number) => (n === 2 ? "Sunday" : n === 3 ? "Monday" : `day ${n}`);

/**
 * Crystal — the party (2026-12-16). Doors: you said yes, 2 friends said yes (3 of you, 2026-12-20),
 * and you checked in today. First visit: a short movie, then the Mayor gives
 * you your party card and your map. Then the map: two plazas you flip between.
 */
export default function PartyHome() {
  const router = useRouter();
  const { width: winW, height: winH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const [st, setSt] = useState<PartyState | null | undefined>(undefined);
  const [gs, setGs] = useState<Guest[]>([]);
  const [checkedIn, setCheckedIn] = useState<boolean | null>(null);
  const [step, setStep] = useState<"movie" | "guide" | "map">("map");
  const [guideAt, setGuideAt] = useState(0);
  const [plaza, setPlaza] = useState(0);
  const [card, setCard] = useState<Set<string>>(new Set());
  const [points, setPoints] = useState(0);
  const [facts, setFacts] = useState<TipFacts | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [sound, setSound] = useState(isSoundOn());
  // Walking between the squares, and your own grape for the walk.
  const [walking, setWalking] = useState<{ to: number; dir: 1 | -1 } | null>(null);
  const [myLook, setMe] = useState<(Grape & { marketOutfit?: string[]; marketExpressionPrimary?: string; marketPlutchikEmotion?: string }) | null>(null);
  // Browsers and phones allow sound only after a tap, so the first tap
  // anywhere in the market starts the music.
  const soundStarted = useRef(false);
  const firstTap = () => {
    if (soundStarted.current) return;
    soundStarted.current = true;
    void startPartySound();
  };

  const load = useCallback(async () => {
    if (!user) return;
    const s = await loadParty();
    setSt(s);
    if (!s) return;
    const [g, entries, c, pts] = await Promise.all([guests(), fetchAllEntries(user.id).catch(() => []), myCard(), myPoints()]);
    setGs(g);
    const t = new Date();
    setCheckedIn(entries.some((e) => new Date(e.occurred_at).toDateString() === t.toDateString()));
    setCard(c);
    setPoints(pts);
    void loadTipFacts().then(setFacts);
    void Promise.all([myGrape(user.id), getMarketLook(user.id)]).then(([grape, look]) => {
      setMe(grape ? { ...grape, marketOutfit: look?.outfit, marketExpressionPrimary: look?.expressionPrimary, marketPlutchikEmotion: look?.plutchikEmotion } : null);
    }).catch(() => {});
    const mine = g.find((x) => x.user_id === user.id);
    if (mine && !mine.guide_seen) setStep((cur) => (cur === "map" ? "movie" : cur));
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void load();
      setQuiet(false);
    }, [load])
  );

  if (!user || st === undefined || checkedIn === null) return <Loading />;
  if (!st) return <Closed text="There's no party right now." />;

  const me = gs.find((g) => g.user_id === user.id);
  const friends = gs.filter((g) => g.user_id !== user.id).length;
  const admin = st.admin;

  if (!me) {
    return (
      <PartyScreen backLabel="← Home" back={() => router.replace("/")}>
        <Card style={{ marginTop: 20 }}>
          <Body>Say yes on the invitation first.</Body>
          <View style={{ marginTop: 12 }}>
            <Btn label="Open invitation" onPress={() => router.replace("/party/invite")} />
          </View>
        </Card>
      </PartyScreen>
    );
  }
  if (st.phase !== "open") {
    if (st.phase === "after") return <Closed text="The party's over. See who won!" action={() => router.replace("/party/finale")} actionLabel="Watch the finale" />;
    return <Closed text={st.phase === "invite" ? "The doors aren't open yet. See you Saturday, Dec 26!" : "This party has ended."} />;
  }
  if (friends < FRIENDS_NEEDED && !admin) {
    return (
      <PartyScreen backLabel="← Home" back={() => router.replace("/")}>
        <Card style={{ marginTop: 20 }}>
          <Kicker color={RED}>Almost there</Kicker>
          <Body style={{ marginTop: 6 }}>The party opens for you once 2 friends say yes. Remind friends who haven't, or send your link to someone new.</Body>
          <View style={{ marginTop: 12 }}>
            <FriendBar have={friends} />
          </View>
          <View style={{ marginTop: 14 }}>
            <Btn label="Invite or remind friends" onPress={() => router.push("/party/forward")} />
          </View>
          <View style={{ marginTop: 10 }}>
            <Btn label="Share a link 🔗" color="#fff" text={INK} onPress={() => void shareInvite(user.id, { name: st.party.name, dates: `${fmtDay(st.party.starts_on)} to ${fmtDay(st.party.ends_on)}` })} />
          </View>
        </Card>
      </PartyScreen>
    );
  }
  if (!checkedIn && !admin) {
    return (
      <PartyScreen backLabel="← Home" back={() => router.replace("/")}>
        <View className="items-center" style={{ marginTop: 40 }}>
          <Host booth="mayor" size={140} />
          <Title center>Check in to walk in</Title>
          <Body color="#E8DDF5" center style={{ marginTop: 8 }}>
            The doors open after today's check-in.
          </Body>
          <View style={{ marginTop: 20, alignSelf: "stretch" }}>
            <Btn label="Check in" onPress={() => router.push("/check-in")} />
          </View>
        </View>
      </PartyScreen>
    );
  }

  if (step === "movie")
    return (
      <EntryMovie
        name={st.party.name}
        onDone={() => {
          setStep("guide");
          void startPartySound();
        }}
      />
    );
  if (step === "guide")
    return (
      <MayorGuide
        at={guideAt}
        setAt={setGuideAt}
        day={st.day}
        party={st}
        onDone={async () => {
          await markGuideSeen(user.id);
          setStep("map");
          // First visit (2026-12-19): everyone starts at the Community Center,
          // which points them to the Soup Kitchen for their first points.
          router.push("/party/b/center");
        }}
      />
    );

  // The web gets a wider market square when there's room (2026-12-20).
  const wideMap = Platform.OS === "web" && winW >= 900;
  const filled = CARD_SLOTS.filter((s) => card.has(s.slot)).length;
  const P = PLAZAS[plaza];
  const newToday = (Object.keys(st.party.booth_days ?? {}) as Booth[]).filter((b) => boothDay(st.party, b) === st.day);

  const openBooth = (b: Booth) => {
    if (!boothOpen(st.party, b, st.day)) {
      setToast(`🎁 This booth is a surprise. It opens ${dayName(boothDay(st.party, b))}.`);
      setTimeout(() => setToast(null), 2600);
      return;
    }
    void startPartySound();
    router.push(`/party/b/${b}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: NAVY }} onTouchStart={firstTap}>
    <PartyScreen backLabel="← Home" back={() => router.replace("/")} bg={NAVY} maxWidth={wideMap ? 1120 : 560} noBack>
      {/* One slim row on top (2026-12-20), so the square gets the rest. */}
      <View className="flex-row items-center" style={{ marginTop: 6, gap: 8 }}>
        <Pressable onPress={() => router.replace("/")} accessibilityRole="button" accessibilityLabel="Home" hitSlop={8} className="items-center justify-center rounded-full" style={{ width: 36, height: 36, backgroundColor: "rgba(255,255,255,0.14)" }}>
          <Text className="font-body text-base font-bold" style={{ color: "#fff" }}>←</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Kicker>
            {st.day === st.days ? "Last day" : `Day ${st.day} of ${st.days}`}
            {newToday.length ? " · new booths!" : ""}
          </Kicker>
          <Title size={20}>{P.name}</Title>
        </View>
        <Pressable
          onPress={() => {
            const v = !sound;
            setSound(v);
            void setSoundOn(v);
          }}
          accessibilityLabel={sound ? "Turn sound off" : "Turn sound on"}
          className="items-center justify-center rounded-full"
          style={{ width: 36, height: 36, backgroundColor: "rgba(255,255,255,0.14)" }}
        >
          <Text style={{ fontSize: 16 }}>{sound ? "🔊" : "🔈"}</Text>
        </Pressable>
        <View accessibilityLabel={`${points} points`} className="flex-row items-center rounded-full px-2.5" style={{ height: 36, backgroundColor: "rgba(255,255,255,0.14)", gap: 4 }}>
          <Text style={{ fontSize: 13 }}>⭐</Text>
          <Text className="font-body text-sm font-extrabold" style={{ color: "#fff" }}>{points}</Text>
        </View>
        <Pressable onPress={() => router.push("/party/card")} accessibilityLabel="Your party card" className="flex-row items-center rounded-full px-2.5" style={{ height: 36, backgroundColor: GOLD, gap: 4 }}>
          <Text style={{ fontSize: 14 }}>🎟</Text>
          <Text className="font-body text-sm font-extrabold" style={{ color: INK }}>
            {filled}/9
          </Text>
        </Pressable>
      </View>

      <View style={{ marginHorizontal: wideMap ? 0 : -12 }}>
        <ZoomIn>
          {/* Keep the plaza scene mounted while StreetWalk crossfades between squares. */}
          <PlazaMap plaza={plaza} party={st} onBooth={openBooth} reveal me={myLook} tips={mayorTips(st, card, points, facts)} fillH={winH - insets.top - insets.bottom - 70}>
            <View className="flex-row justify-center" style={{ gap: 8 }}>
              {PLAZAS.map((p, i) => (
                <Pressable key={p.name} onPress={() => i !== plaza && !walking && setWalking({ to: i, dir: i > plaza ? 1 : -1 })} className="rounded-full px-4 py-2" style={{ backgroundColor: plaza === i ? GOLD : "rgba(43,42,94,0.82)" }}>
                  <Text className="font-body text-sm font-bold" style={{ color: plaza === i ? INK : "#fff" }}>
                    {i === 0 ? "← " : ""}
                    {p.name}
                    {i === 1 ? " →" : ""}
                  </Text>
                </Pressable>
              ))}
            </View>
          </PlazaMap>
        </ZoomIn>
      </View>

      {toast && (
        <View style={{ position: "absolute", left: 18, right: 18, top: 70, backgroundColor: INK, borderRadius: 16, padding: 12 }}>
          <Text className="text-center font-body text-sm font-bold" style={{ color: GOLD }}>
            {toast}
          </Text>
        </View>
      )}
    </PartyScreen>
    <SceneOpen title={P.name} />
    {walking && (
      <StreetWalk
        to={PLAZAS[walking.to].name}
        dir={walking.dir}
        me={myLook}
        onHalf={() => setPlaza(walking.to)}
        onDone={() => setWalking(null)}
      />
    )}
    </View>
  );
}

/**
 * What Mayor Vienka suggests on the map (2026-12-20): an open booth whose
 * card slot you haven't filled yet, in one short line. Only things you can
 * really do right now: a Secret Santa gift that's there and unopened, a
 * sticker you haven't given today, a game you have the points for.
 */
export type TipFacts = { giftWaiting: boolean; soup: { givenToday: boolean; bowlToday: boolean; givenAny: boolean } | null; gluhDone: boolean };
function mayorTips(st: PartyState, card: Set<string>, points: number, f: TipFacts | null): string[] {
  if (!f) return [];
  const play = points >= PARTY_ECONOMY.gameEntry;
  const can: Record<string, string | null> = {
    gifts: "Grab your gift at the Gift Tree!",
    santa: f.giftWaiting ? "A gift is waiting for you at Secret Santa!" : null,
    wish: "Light a candle at the Christmas Wish Cathedral!",
    soup: !f.soup ? null : !f.soup.givenToday ? "Give a sticker at the Soup Kitchen for 50 points!" : f.soup.givenAny && !f.soup.bowlToday ? "Make a soup bowl sticker at the Soup Kitchen!" : null,
    rink: play ? "Earn points at the Skating Pond!" : null,
    gluhwein: !f.gluhDone && points >= GLUHWEIN_COST ? "Earn points at the Glühwein Station!" : null,
    cheese: play ? "Earn points at Vermont Raclette!" : null,
    match: play ? "Earn points at the Toy Workshop!" : null,
    booth: "Grab a sticker strip at the Sticker Booth!",
  };
  const tips = CARD_SLOTS.filter((s) => (s.slot === "gluhwein" || !card.has(s.slot)) && boothOpen(st.party, s.booth, st.day) && can[s.slot]).map((s) => can[s.slot]!);
  // Out of points with games left to play: point them to the Soup Kitchen.
  if (!play && can.soup && !tips.includes(can.soup)) tips.push(can.soup);
  return tips;
}

async function loadTipFacts(): Promise<TipFacts> {
  const [gifts, soup, gluh] = await Promise.all([myGifts().catch(() => []), soupState().catch(() => null), gluhweinPassed().catch(() => [])]);
  return {
    giftWaiting: gifts.some((g) => !g.opened_at),
    soup: soup ? { givenToday: soup.stickerDonatedToday, bowlToday: soup.craftedToday, givenAny: soup.donatedAny } : null,
    gluhDone: gluh.length >= 2,
  };
}

function Closed({ text, action, actionLabel }: { text: string; action?: () => void; actionLabel?: string }) {
  const router = useRouter();
  return (
    <PartyScreen backLabel="← Home" back={() => router.replace("/")}>
      <Card style={{ marginTop: 20 }}>
        <Body>{text}</Body>
        {action && (
          <View style={{ marginTop: 12 }}>
            <Btn label={actionLabel ?? "Open"} onPress={action} />
          </View>
        )}
      </Card>
    </PartyScreen>
  );
}

/**
 * A short movie when you first walk in: the tree grows in the snow, the name,
 * then Mayor Vienka says hello and offers a tour.
 */
export function EntryMovie({ name, onDone }: { name: string; onDone: () => void }) {
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const title = useRef(new Animated.Value(0)).current;
  const mayor = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.timing(fade, { toValue: 1, duration: 900, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 1, duration: 1400, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }),
      Animated.timing(title, { toValue: 1, duration: 900, useNativeDriver: true }),
      Animated.delay(900),
      Animated.timing(mayor, { toValue: 1, duration: 700, easing: Easing.out(Easing.back(1.2)), useNativeDriver: true }),
      Animated.delay(6500),
    ]).start(({ finished }) => finished && onDone());
  }, [fade, rise, title, mayor, onDone]);
  const scale = rise.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });
  return (
    <Pressable onPress={onDone} style={{ flex: 1, backgroundColor: "#1E1D47", alignItems: "center", justifyContent: "center", padding: 20 }} accessibilityLabel="Skip the movie">
      <Animated.View style={{ opacity: fade, alignItems: "center", width: "100%", maxWidth: 460 }}>
        <Animated.View style={{ transform: [{ scale }] }}>
          <SvgXml xml={PARTY_ICON.gifts} width={200} height={166} />
        </Animated.View>
        <Animated.View style={{ opacity: title, alignItems: "center", paddingHorizontal: 10 }}>
          <Text className="font-body text-xs font-bold uppercase" style={{ color: GOLD, letterSpacing: 2, marginTop: 6 }}>
            Welcome to
          </Text>
          <Text className="text-center font-display" style={{ color: "#FFF7EC", fontSize: 28, lineHeight: 34, marginTop: 4 }}>
            {name}
          </Text>
        </Animated.View>
        <Animated.View
          style={{
            opacity: mayor,
            transform: [{ translateY: mayor.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
            flexDirection: "row",
            alignItems: "flex-end",
            gap: 8,
            marginTop: 18,
            alignSelf: "stretch",
          }}
        >
          <View className="items-center">
            <Host booth="mayor" size={124} />
            <Text className="font-body text-[11px] font-extrabold" style={{ color: GOLD, marginTop: -4 }}>
              Mayor Vienka
            </Text>
          </View>
          <View style={{ flex: 1, marginBottom: 24 }}>
            <Bubble>Ahoj! I'm Mayor Vienka and I'm so excited to welcome you to the first Christmas Sticker Party. The party will last for 3 days, Saturday to Monday. Let me give you a tour!</Bubble>
          </View>
        </Animated.View>
      </Animated.View>
      <Text className="font-body text-xs font-bold" style={{ position: "absolute", bottom: 40, color: "#B9AFD6" }}>
        Tap to continue
      </Text>
    </Pressable>
  );
}


/** The map pulls back like a camera as you walk in. */
function ZoomIn({ children }: { children: React.ReactNode }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 2200, delay: 250, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [a]);
  return (
    <Animated.View style={{ opacity: a.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1.6, 1] }) }] }}>
      {children}
    </Animated.View>
  );
}

/**
 * Walking in: two dark curtains part from the middle with a seam of gold
 * light, and the plaza name glows, like the opening of a movie.
 */
function SceneOpen({ title }: { title: string }) {
  const { width } = useWindowDimensions();
  const a = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const [done, setDone] = useState(false);
  useEffect(() => {
    Animated.sequence([
      Animated.timing(glow, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.delay(450),
      Animated.parallel([
        Animated.timing(a, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 900, useNativeDriver: true }),
      ]),
    ]).start(() => setDone(true));
  }, [a, glow]);
  if (done) return null;
  const half = width / 2 + 2;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}>
      <Animated.View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: half, backgroundColor: "#141332", transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, -half] }) }] }} />
      <Animated.View style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: half, backgroundColor: "#141332", transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, half] }) }] }} />
      <Animated.View style={{ position: "absolute", left: width / 2 - 2, top: 0, bottom: 0, width: 4, backgroundColor: GOLD, opacity: glow, shadowColor: GOLD, shadowOpacity: 1, shadowRadius: 20 }} />
      <Animated.View style={{ position: "absolute", left: 0, right: 0, top: "42%", alignItems: "center", opacity: glow }}>
        <Text className="font-body text-xs font-bold uppercase" style={{ color: GOLD, letterSpacing: 3 }}>
          Now entering
        </Text>
        <Text className="mt-1 font-display" style={{ color: "#FFF7EC", fontSize: 30 }}>
          {title}
        </Text>
      </Animated.View>
    </View>
  );
}
