import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, useWindowDimensions, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { MayorGuide } from "@/components/party/MayorGuide";
import { Body, Bubble, Btn, Card, CREAM, FriendBar, GOLD, Host, INK, Kicker, Loading, NAVY, PartyScreen, RED, Title } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";
import { friendGrapes, type Grape } from "@/lib/grape";
import { fetchAllEntries } from "@/lib/history";
import {
  BOOTH_NAME,
  type Booth,
  boothDay,
  boothOpen,
  CARD_SLOTS,
  events,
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
        onDone={async () => {
          await markGuideSeen(user.id);
          setStep("map");
          setToast("You got your party card and map! Mayor Vienka's guide stays at the Community Center.");
          setTimeout(() => setToast(null), 3200);
        }}
      />
    );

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
    <PartyScreen backLabel="← Home" back={() => router.replace("/")} bg={NAVY}>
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

      <PlazaMap plaza={plaza} party={st} onBooth={openBooth} />

      <View className="mt-2 flex-row justify-center" style={{ gap: 8 }}>
        {PLAZAS.map((p, i) => (
          <Pressable key={p.name} onPress={() => setPlaza(i)} className="rounded-full px-4 py-2" style={{ backgroundColor: plaza === i ? GOLD : "rgba(255,255,255,0.14)" }}>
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
  );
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

/** The two round plazas. Booths sit on a ring around the center. */
export function PlazaMap({ plaza, party, onBooth }: { plaza: number; party: PartyState; onBooth: (b: Booth) => void }) {
  const { width } = useWindowDimensions();
  const W = Math.min(width - 36, 524);
  const H = W * 1.12;
  const P = PLAZAS[plaza];
  const cx = W / 2;
  const cy = H * 0.5;
  const rx = W * 0.36;
  const ry = H * 0.36;
  const icon = W * 0.27;
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.timing(bob, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(bob, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true })]));
    a.start();
    return () => a.stop();
  }, [bob]);
  const ty = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });

  const bg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">
<ellipse cx="${cx}" cy="${cy}" rx="${W * 0.49}" ry="${H * 0.47}" fill="${plaza === 0 ? "#3E3A72" : "#36406E"}"/>
<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#EDE4D3" stroke-width="${W * 0.085}" opacity=".9"/>
<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#D9CDB8" stroke-width="2" stroke-dasharray="6 9"/>
${Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2;
  const x = cx + Math.cos(a) * W * 0.47;
  const y = cy + Math.sin(a) * H * 0.45;
  return `<circle cx="${x}" cy="${y}" r="3.2" fill="${["#FFD86B", "#F28FA6", "#8FC1E3", "#A8CC8C"][i % 4]}"/>`;
}).join("")}
</svg>`;

  const spots: { b: Booth; x: number; y: number; size: number }[] = [{ b: P.center, x: cx, y: cy, size: icon * 1.35 }];
  P.ring.forEach((b, i) => {
    const a = -Math.PI / 2 + (i / P.ring.length) * Math.PI * 2;
    spots.push({ b, x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry, size: icon });
  });

  return (
    <View style={{ width: W, height: H, alignSelf: "center", marginTop: 8 }}>
      <SvgXml xml={bg} width={W} height={H} style={{ position: "absolute" }} />
      {spots.map(({ b, x, y, size }) => {
        const open = boothOpen(party.party, b, party.day);
        return (
          <Pressable
            key={b}
            onPress={() => onBooth(b)}
            accessibilityRole="button"
            accessibilityLabel={open ? BOOTH_NAME[b] : `A surprise booth. Opens ${dayName(boothDay(party.party, b))}.`}
            style={{ position: "absolute", left: x - size / 2, top: y - size * 0.62, width: size, alignItems: "center" }}
          >
            <Animated.View style={{ transform: [{ translateY: open ? ty : 0 }] }}>
              <SvgXml xml={(open ? PARTY_ICON : PARTY_ICON_GREY)[b]} width={size} height={size * (150 / 180)} />
            </Animated.View>
            <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: open ? CREAM : "#D9D3E4", marginTop: -6, maxWidth: size * 1.4 }}>
              <Text className="text-center font-body text-[11px] font-extrabold" style={{ color: open ? INK : "#6B6478" }} numberOfLines={2}>
                {open ? BOOTH_NAME[b] : `🔒 Opens ${dayName(boothDay(party.party, b))}`}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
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

