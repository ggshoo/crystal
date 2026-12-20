import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { MayorGuide } from "@/components/party/MayorGuide";
import { PlazaMap } from "@/components/party/PlazaMap";
import { StreetWalk } from "@/components/party/StreetWalk";
import { Body, Bubble, Btn, Card, CREAM, FriendBar, GOLD, Host, INK, Kicker, Loading, NAVY, PartyScreen, RED, Title } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";
import { friendGrapes, type Grape, myGrape } from "@/lib/grape";
import { fetchAllEntries } from "@/lib/history";
import {
  BOOTH_NAME,
  type Booth,
  boothDay,
  boothOpen,
  CARD_SLOTS,
  events,
  getMarketLook,
  guests,
  type Guest,
  loadParty,
  markGuideSeen,
  myCard,
  myPoints,
  type PartyEvent,
  type PartyState,
  PLAZAS,
} from "@/lib/party";
import { PARTY_ICON, PARTY_ICON_GREY } from "@/lib/partyArt";
import { isSoundOn, setQuiet, setSoundOn, startPartySound } from "@/lib/partySound";
import { useAuthStore } from "@/store/useAuthStore";

const dayName = (n: number) => (n === 2 ? "Sunday" : n === 3 ? "Monday" : `day ${n}`);

/**
 * Crystal — the party (2026-12-16). Doors: you said yes, 3 friends said yes,
 * and you checked in today. First visit: a short movie, then the Mayor gives
 * you your party card and your map. Then the map: two plazas you flip between.
 */
export default function PartyHome() {
  const router = useRouter();
  const { width: winW } = useWindowDimensions();
  const user = useAuthStore((s) => s.user);
  const [st, setSt] = useState<PartyState | null | undefined>(undefined);
  const [gs, setGs] = useState<Guest[]>([]);
  const [checkedIn, setCheckedIn] = useState<boolean | null>(null);
  const [step, setStep] = useState<"movie" | "guide" | "map">("map");
  const [guideAt, setGuideAt] = useState(0);
  const [plaza, setPlaza] = useState(0);
  const [card, setCard] = useState<Set<string>>(new Set());
  const [points, setPoints] = useState(0);
  const [grapes, setGrapes] = useState<Map<string, Grape>>(new Map());
  const [feed, setFeed] = useState<PartyEvent[]>([]);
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
    const [g, entries, c, pts, gr, ev] = await Promise.all([guests(), fetchAllEntries(user.id).catch(() => []), myCard(), myPoints(), friendGrapes(), events(30)]);
    setGs(g);
    const t = new Date();
    setCheckedIn(entries.some((e) => new Date(e.occurred_at).toDateString() === t.toDateString()));
    setCard(c);
    setPoints(pts);
    setGrapes(gr);
    setFeed(ev);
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
  if (friends < 3 && !admin) {
    return (
      <PartyScreen backLabel="← Home" back={() => router.replace("/")}>
        <Card style={{ marginTop: 20 }}>
          <Kicker color={RED}>Almost there</Kicker>
          <Body style={{ marginTop: 6 }}>The party opens for you once 3 friends say yes.</Body>
          <View style={{ marginTop: 12 }}>
            <FriendBar have={friends} />
          </View>
          <View style={{ marginTop: 14 }}>
            <Btn label="Invite friends" onPress={() => router.push("/party/forward")} />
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
    <PartyScreen backLabel="← Home" back={() => router.replace("/")} bg={NAVY} maxWidth={wideMap ? 1120 : 560}>
      <View className="flex-row items-center justify-between" style={{ marginTop: -4 }}>
        <View>
          <Kicker>
            {st.day === st.days ? "Last day" : `Day ${st.day} of ${st.days}`}
            {newToday.length ? " · new booths today!" : ""}
          </Kicker>
          <Title size={22}>{P.name}</Title>
        </View>
        <View className="flex-row" style={{ gap: 8 }}>
          <Pressable
            onPress={() => {
              const v = !sound;
              setSound(v);
              void setSoundOn(v);
            }}
            accessibilityLabel={sound ? "Turn sound off" : "Turn sound on"}
            className="items-center justify-center rounded-full"
            style={{ width: 40, height: 40, backgroundColor: "rgba(255,255,255,0.14)" }}
          >
            <Text style={{ fontSize: 18 }}>{sound ? "🔊" : "🔈"}</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/party/card")} className="flex-row items-center rounded-full px-3" style={{ height: 40, backgroundColor: GOLD, gap: 6 }}>
            <Text style={{ fontSize: 15 }}>🎟</Text>
            <Text className="font-body text-sm font-extrabold" style={{ color: INK }}>
              {filled}/9
            </Text>
          </Pressable>
        </View>
      </View>
      <Text className="mt-1 font-body text-xs font-bold" style={{ color: "#D9D0EA" }}>
        ⭐ {points} points · {friends} friend{friends === 1 ? "" : "s"} here
      </Text>

      <ZoomIn>
        {/* Keep the plaza scene mounted while StreetWalk crossfades between squares. */}
        <PlazaMap plaza={plaza} party={st} onBooth={openBooth} reveal me={myLook} tips={mayorTips(st, card)} />
      </ZoomIn>

      <View className="mt-2 flex-row justify-center" style={{ gap: 8 }}>
        {PLAZAS.map((p, i) => (
          <Pressable key={p.name} onPress={() => i !== plaza && !walking && setWalking({ to: i, dir: i > plaza ? 1 : -1 })} className="rounded-full px-4 py-2" style={{ backgroundColor: plaza === i ? GOLD : "rgba(255,255,255,0.14)" }}>
            <Text className="font-body text-sm font-bold" style={{ color: plaza === i ? INK : "#fff" }}>
              {i === 0 ? "← " : ""}
              {p.name}
              {i === 1 ? " →" : ""}
            </Text>
          </Pressable>
        ))}
      </View>

      {feed.length > 0 && (
        <Card style={{ marginTop: 14, paddingVertical: 12 }}>
          <Kicker color={RED}>Just now</Kicker>
          {feed.slice(0, 4).map((e) => {
            const g = grapes.get(e.user_id);
            return (
              <View key={e.id} className="mt-2 flex-row items-center" style={{ gap: 8 }}>
                <WearingGrape color={g?.color} sticker={g?.sticker} x={g?.x} y={g?.y} size={22} />
                <Text className="flex-1 font-body text-[13px]" style={{ color: INK }} numberOfLines={1}>
                  <Text style={{ fontWeight: "700" }}>{e.user_id === user.id ? "You" : (g?.name ?? "A friend").split(" ")[0]}</Text> {feedText(e, e.target ? (e.target === user.id ? "you" : (grapes.get(e.target)?.name ?? "a friend").split(" ")[0]) : "")}
                </Text>
              </View>
            );
          })}
        </Card>
      )}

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
 * card slot you haven't filled yet, in one short line.
 */
const TIP: Record<string, string> = {
  gifts: "Grab your gift at the Gift Tree!",
  santa: "Open your gift at Secret Santa!",
  wish: "Light a candle at the Christmas Wish Cathedral!",
  soup: "Get 50 points at the Varwick Soup Kitchen!",
  rink: "Earn points at the Skating Pond!",
  gluhwein: "Grab a sticker at the Glühwein Station!",
  cheese: "Earn points at Vermont Raclette!",
  match: "Earn points at the Toy Workshop!",
  booth: "Grab a sticker strip at the Sticker Booth!",
};
function mayorTips(st: PartyState, card: Set<string>): string[] {
  return CARD_SLOTS.filter((s) => !card.has(s.slot) && boothOpen(st.party, s.booth, st.day) && TIP[s.slot]).map((s) => TIP[s.slot]);
}

function feedText(e: PartyEvent, target: string) {
  switch (e.kind) {
    case "soup":
      return `served soup to ${target} 🍲`;
    case "candle":
      return `lit a candle for ${target} 🕯`;
    case "toast":
      return `raised a mug${target ? ` to ${target}` : ""} 🍷`;
    case "fondue_stick":
      return "dipped a fondue stick 🍫";
    case "booth_strip":
      return "took a sticker strip 📸";
    case "visit":
      return `stopped by ${BOOTH_NAME[(e.booth ?? "gifts") as Booth] ?? "a booth"}`;
    default:
      return "is at the party";
  }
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
