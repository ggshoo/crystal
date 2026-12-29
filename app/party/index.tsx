import { useFocusEffect, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";

import { AddPeople } from "@/components/party/AddPeople";
import { MayorGuide } from "@/components/party/MayorGuide";
import { PlazaMap } from "@/components/party/PlazaMap";
import { StreetWalk } from "@/components/party/StreetWalk";
import { BackIcon, Body, Bubble, Btn, Card, FriendBar, GOLD, Host, INK, Kicker, Loading, NIGHT, PartyScreen, RED, SoundIcon, SUB, TicketIcon, Title } from "@/components/party/ui";
import { type Grape, myGrape } from "@/lib/grape";
import { fetchAllEntries } from "@/lib/history";
import {
  type Booth,
  boothDay,
  boothOpen,
  claimLiftPass,
  communityDonations,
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
  welcomePoints,
  soupState,
  type PartyState,
  PLAZAS,
} from "@/lib/party";
import { PARTY_ICON } from "@/lib/partyArt";
import { PARTY_ECONOMY } from "@/lib/partyEconomy";
import { GLUH_LEVEL3_DAY, GLUHWEIN_COST, gluhweinPassed } from "@/lib/gluhwein";
import { onSound, setQuiet, startPartySound, toggleSound } from "@/lib/partySound";
import { shareInvite } from "@/lib/share";
import { useAuthStore } from "@/store/useAuthStore";
import { ActivityBoard } from "@/components/party/ActivityBoard";
import { MATCH_GOAL_CENTS, matchLine } from "@/components/party/MatchGoal";
import { SnowDayIntro } from "@/components/party/SnowDayIntro";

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
  // Day 2: tell everyone about the top 3 prize, once a day until closed (2026-12-26, Gigi).
  const [top3Seen, setTop3Seen] = useState(true);
  useEffect(() => {
    void AsyncStorage.getItem("crystal.party.top3Notice").then((d) => setTop3Seen(d === new Date().toDateString())).catch(() => setTop3Seen(false));
  }, []);
  const closeTop3 = () => {
    setTop3Seen(true);
    void AsyncStorage.setItem("crystal.party.top3Notice", new Date().toDateString()).catch(() => {});
  };
  // Mayor Vienka's matching-gift news (2026-12-27, Gigi): once a day until the
  // goal is reached, then one "we did it" note.
  const [raised, setRaised] = useState<number | null>(null);
  const [matchSeen, setMatchSeen] = useState(true);
  const matchKey = (cents: number) => (cents >= MATCH_GOAL_CENTS ? "done" : new Date().toDateString());
  useEffect(() => {
    void communityDonations().then((c) => {
      setRaised(c);
      void AsyncStorage.getItem("crystal.party.matchNotice").then((d) => setMatchSeen(d === matchKey(c))).catch(() => setMatchSeen(false));
    });
  }, []);
  const closeMatch = () => {
    setMatchSeen(true);
    if (raised !== null) void AsyncStorage.setItem("crystal.party.matchNotice", matchKey(raised)).catch(() => {});
  };
  // The snow day movie (2026-12-27, Gigi): once, the day the Slopes open.
  const [snowSeen, setSnowSeen] = useState(true);
  useEffect(() => {
    void AsyncStorage.getItem("crystal.party.snowDay").then((d) => setSnowSeen(d === "seen")).catch(() => setSnowSeen(false));
  }, []);
  const closeSnow = () => {
    setSnowSeen(true);
    // Skipping the movie still gets you the lift pass (065).
    void claimLiftPass();
    void AsyncStorage.setItem("crystal.party.snowDay", "seen").catch(() => {});
  };
  const [gs, setGs] = useState<Guest[]>([]);
  const [checkedIn, setCheckedIn] = useState<boolean | null>(null);
  const [step, setStep] = useState<"movie" | "guide" | "map">("map");
  const [guideAt, setGuideAt] = useState(0);
  const [plaza, setPlaza] = useState(0);
  const [card, setCard] = useState<Set<string>>(new Set());
  const [points, setPoints] = useState(0);
  const [facts, setFacts] = useState<TipFacts | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // Height of whichever banner is at the top, so the activity board sits just under it (2026-12-29).
  const [bannerH, setBannerH] = useState(0);
  // Walking between the squares, and your own grape for the walk.
  const [walking, setWalking] = useState<{ to: number; dir: 1 | -1 } | null>(null);
  const [myLook, setMe] = useState<(Grape & { marketOutfit?: string[]; marketExpressionPrimary?: string; marketPlutchikEmotion?: string }) | null>(null);
  // Browsers and phones allow sound only after a tap, so the first tap
  // anywhere in the market starts the music.
  const soundStarted = useRef(false);
  const [shared, setShared] = useState<string | null>(null);
  const shareLink = async () => {
    if (!user || !st) return;
    const r = await shareInvite(user.id, { name: st.party.name, dates: `${fmtDay(st.party.starts_on)} to ${fmtDay(st.party.ends_on)}` });
    setShared(r === "copied" ? "Link copied. Paste it in a text or email." : r === "failed" ? "That didn't work. Try again." : null);
  };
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
    // Mayor Vienka's 50 starting points, the first time a guest opens the market (2026-12-26).
    const welcome = s.phase === "open" ? await welcomePoints().catch(() => 0) : 0;
    const [g, entries, c, pts] = await Promise.all([guests(), fetchAllEntries(user.id).catch(() => []), myCard(), myPoints()]);
    if (welcome > 0) {
      setToast(`Mayor Vienka gave you ${welcome} points to start. Have fun!`);
      setTimeout(() => setToast(null), 4200);
    }
    setGs(g);
    const t = new Date();
    setCheckedIn(entries.some((e) => new Date(e.occurred_at).toDateString() === t.toDateString()));
    setCard(c);
    setPoints(pts);
    void loadTipFacts(s?.day ?? 0).then(setFacts);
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
    // The finale movie waits until Gigi turns it on (071); admins can still watch it.
    if (st.phase === "after" && st.party.finale_held && !admin) return <Closed text="The party's over. Thank you for coming! The finale is coming soon." />;
    if (st.phase === "after") return <Closed text="The party's over. Walk down memory lane, then see who won!" action={() => router.replace("/party/finale")} actionLabel="Relive the party" />;
    return <Closed text={st.phase === "invite" ? "The doors aren't open yet. See you Saturday, Dec 26!" : "This party has ended."} />;
  }
  if (friends < FRIENDS_NEEDED && !admin) {
    return (
      <PartyScreen backLabel="← Home" back={() => router.replace("/")}>
        <Card style={{ marginTop: 20 }}>
          <Kicker color={RED}>Almost there</Kicker>
          <View style={{ marginTop: 12 }}>
            <FriendBar have={friends} />
          </View>
          <Body style={{ marginTop: 12 }}>You get in as soon as 2 friends tap "I'll be there".</Body>
          <View style={{ marginTop: 14 }}>
            <Btn label="Text a friend the link" onPress={() => void shareLink()} />
          </View>
          <Body style={{ marginTop: 8, color: SUB, fontSize: 14 }}>{shared ?? "You're friends once they sign in from your link."}</Body>
          <View style={{ marginTop: 6 }}>
            <Btn label="Invite or remind friends" color="#fff" text={INK} onPress={() => router.push("/party/forward")} />
          </View>
        </Card>
        <AddPeople me={user.id} />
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
          // First visit (2026-12-26): stay on the market. Mayor Vienka's 50
          // points come with the next load, so nobody has to start at the
          // Soup Kitchen any more.
          void load();
        }}
      />
    );

  const filled = CARD_SLOTS.filter((s) => card.has(s.slot)).length;
  const P = PLAZAS[plaza];
  // Newcomers (2026-12-26): until someone has given a sticker at the Soup
  // Kitchen and they are under 10 points, the market says loudly to go there.
  // Everyone gets 25 welcome points first (049), so this shows once those run out.
  const newcomer = !!facts?.soup && !facts.soup.givenAny && points < PARTY_ECONOMY.gameEntry;
  const soupPlaza = PLAZAS.findIndex((p) => p.center === "soup" || p.ring.includes("soup"));
  // The picture fills the screen down to the bar with the two squares' names.
  const barH = 46 + Math.max(insets.bottom, 8);

  const bannerUp =
    !toast &&
    ((st.phase === "open" && raised !== null && !newcomer && !matchSeen) ||
      (st.phase === "open" && st.day === 2 && !newcomer && matchSeen && !top3Seen) ||
      newcomer);

  const openBooth = (b: Booth) => {
    if (!boothOpen(st.party, b, st.day)) {
      setToast(`This booth is a surprise. It opens ${dayName(boothDay(st.party, b))}.`);
      setTimeout(() => setToast(null), 2600);
      return;
    }
    void startPartySound();
    router.push(`/party/b/${b}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: NIGHT }} onTouchStart={firstTap}>
      <View style={{ height: winH - barH, overflow: "hidden" }}>
        <ZoomIn>
          {/* Keep the plaza scene mounted while StreetWalk crossfades between squares. */}
          <PlazaMap plaza={plaza} party={st} onBooth={openBooth} reveal me={myLook} tips={mayorTips(st, card, points, facts)} startHere={newcomer ? "soup" : undefined} width={winW} height={winH - barH} top={insets.top} />
        </ZoomIn>
        {/* The way out, your points, the sound and your party card (2026-12-21; points 2026-12-26). */}
        <View pointerEvents="box-none" className="flex-row items-center justify-between" style={{ position: "absolute", left: 0, right: 0, top: insets.top + 4, paddingLeft: 6, paddingRight: 14 }}>
          <Pressable onPress={() => router.replace("/")} accessibilityRole="button" accessibilityLabel="Home" className="items-center justify-center" style={{ width: 44, height: 44 }}>
            <BackIcon />
          </Pressable>
          <View className="flex-row items-center" style={{ gap: 6 }}>
            {/* Your points, always in view on the market (2026-12-26). Tap for the
                Community Center and its Top 3 board (Gigi: points lead to the leaderboard). */}
            <Pressable
              onPress={() => router.push("/party/b/center")}
              accessibilityRole="button"
              accessibilityLabel={`You have ${points} points. See the Top 3 at the Community Center`}
              className="flex-row items-center rounded-full"
              style={{ height: 36, gap: 5, paddingHorizontal: 12, backgroundColor: "rgba(255,216,107,0.95)" }}
            >
              <Text style={{ fontSize: 15 }}>⭐</Text>
              <Text className="font-body font-bold" style={{ color: INK, fontSize: 17 }}>
                {points}
              </Text>
              <Text className="font-body font-semibold" style={{ color: INK, fontSize: 13 }}>
                pts
              </Text>
            </Pressable>
            <SoundButton />
            <Pressable onPress={() => router.push("/party/card")} accessibilityRole="button" accessibilityLabel={`Your party card, ${filled} of 9`} className="flex-row items-center" style={{ height: 44, gap: 7, paddingHorizontal: 6 }}>
              <TicketIcon />
              <Text className="font-body font-bold" style={{ color: "#FFF7EC", fontSize: 20 }}>
                {filled}/9
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* The two squares, under the picture. */}
      <View className="flex-row justify-center" style={{ height: barH, backgroundColor: NIGHT }}>
        {PLAZAS.map((p, i) => (
          <Pressable
            key={p.name}
            onPress={() => i !== plaza && !walking && setWalking({ to: i, dir: i > plaza ? 1 : -1 })}
            accessibilityRole="tab"
            accessibilityState={{ selected: plaza === i }}
            className="items-center justify-center"
            style={{ flex: 1, maxWidth: 260, height: 50 }}
          >
            <Text className="font-body" style={{ fontSize: 20, fontWeight: plaza === i ? "700" : "500", color: plaza === i ? GOLD : "#CFC8E6" }}>
              {p.name}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Today at the market (2026-12-26, migration 053). */}
      {/* Just under the banner at the top, measured, so a banner never hides it on a phone (2026-12-29: a fixed gap was too small on narrow screens). */}
      {st.phase === "open" && (
        <ActivityBoard
          top={insets.top + (bannerUp ? 54 + bannerH + 10 : 60)}
        />
      )}
      {st.phase === "open" && raised !== null && !newcomer && !matchSeen && !toast && (
        <View onLayout={(e) => setBannerH(e.nativeEvent.layout.height)} pointerEvents="box-none" style={{ position: "absolute", left: 14, right: 14, top: insets.top + 54, alignItems: "center" }}>
          <Pressable
            onPress={() => {
              closeMatch();
              router.push("/party/b/soup");
            }}
            accessibilityRole="button"
            accessibilityLabel={`${matchLine(raised).title} ${matchLine(raised).sub} Go to Varick.`}
            style={{ width: "100%", maxWidth: 440, backgroundColor: raised >= MATCH_GOAL_CENTS ? "#CFE8C6" : "#FFD86B", borderRadius: 20, borderWidth: 2, borderColor: INK, paddingHorizontal: 12, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 10 }}
          >
            <Host booth="mayor" size={54} />
            <View style={{ flex: 1 }}>
              <Text className="font-body font-bold" style={{ color: INK, fontSize: 12, letterSpacing: 0.5 }}>
                MAYOR VIENKA SAYS
              </Text>
              <Text className="font-body font-extrabold" style={{ color: INK, fontSize: 16, lineHeight: 20 }}>
                {matchLine(raised).title}
              </Text>
              <Text className="font-body font-semibold" style={{ color: INK, fontSize: 13, lineHeight: 18 }}>
                {matchLine(raised).sub}
              </Text>
            </View>
            <Pressable onPress={closeMatch} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
              <Text style={{ color: INK, fontSize: 20, fontWeight: "800" }}>✕</Text>
            </Pressable>
          </Pressable>
        </View>
      )}
      {st.phase === "open" && st.day === 2 && !newcomer && matchSeen && !top3Seen && !toast && (
        <View onLayout={(e) => setBannerH(e.nativeEvent.layout.height)} pointerEvents="box-none" style={{ position: "absolute", left: 14, right: 14, top: insets.top + 54, alignItems: "center" }}>
          <Pressable
            onPress={() => {
              closeTop3();
              router.push("/party/b/center");
            }}
            accessibilityRole="button"
            accessibilityLabel="The top 3 win a real sticker. See the Top 3 board."
            style={{ width: "100%", maxWidth: 440, backgroundColor: "#FFD86B", borderRadius: 20, borderWidth: 2, borderColor: INK, paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 12 }}
          >
            <Text style={{ fontSize: 30 }}>🏆</Text>
            <View style={{ flex: 1 }}>
              <Text className="font-body font-extrabold" style={{ color: INK, fontSize: 17, lineHeight: 21 }}>
                Top 3 win a real sticker!
              </Text>
              <Text className="font-body font-semibold" style={{ color: INK, fontSize: 14, lineHeight: 19 }}>
                Most game points when the market closes. Tap ⭐ any time to see the board.
              </Text>
            </View>
            <Pressable onPress={closeTop3} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
              <Text style={{ color: INK, fontSize: 20, fontWeight: "800" }}>✕</Text>
            </Pressable>
          </Pressable>
        </View>
      )}
      {newcomer && !toast && (
        <View onLayout={(e) => setBannerH(e.nativeEvent.layout.height)} pointerEvents="box-none" style={{ position: "absolute", left: 14, right: 14, top: insets.top + 54, alignItems: "center" }}>
          <Pressable
            onPress={() => {
              void startPartySound();
              router.push("/party/b/soup");
            }}
            accessibilityRole="button"
            accessibilityLabel="Start here: go to the Soup Kitchen. Give one sticker and get 50 points to play."
            style={{ width: "100%", maxWidth: 440, backgroundColor: "#FFD86B", borderRadius: 20, borderWidth: 2, borderColor: INK, paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 12 }}
          >
            <Text style={{ fontSize: 30 }}>🍲</Text>
            <View style={{ flex: 1 }}>
              <Text className="font-body font-extrabold" style={{ color: INK, fontSize: 17, lineHeight: 21 }}>
                Start at the Soup Kitchen
              </Text>
              <Text className="font-body font-semibold" style={{ color: INK, fontSize: 14, lineHeight: 19 }}>
                Give one sticker, get 50 points to play the games.
              </Text>
            </View>
            <View style={{ backgroundColor: INK, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}>
              <Text className="font-body font-bold" style={{ color: "#FFF7EC", fontSize: 15 }}>
                Go
              </Text>
            </View>
          </Pressable>
          {plaza !== soupPlaza && soupPlaza >= 0 && (
            <Text className="mt-1 font-body font-bold" style={{ color: "#FFF7EC", fontSize: 13, textShadowColor: "#000", textShadowRadius: 4 }}>
              It's in {PLAZAS[soupPlaza].name}
            </Text>
          )}
        </View>
      )}

      {toast && (
        <View style={{ position: "absolute", left: 18, right: 18, top: insets.top + 56, alignItems: "center" }}>
          <View accessibilityLiveRegion="polite" style={{ maxWidth: 420, backgroundColor: INK, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 14 }}>
            <Text className="text-center font-body font-bold" style={{ color: "#FFF7EC", fontSize: 18, lineHeight: 24 }}>
              {toast}
            </Text>
          </View>
        </View>
      )}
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
      {/* The snow day movie, the day Snow Day Slopes opens (2026-12-27). */}
      {st.phase === "open" && !snowSeen && boothDay(st.party, "ski") === st.day && boothOpen(st.party, "ski", st.day) && (
        <SnowDayIntro
          onGo={() => {
            closeSnow();
            void startPartySound();
            router.push("/party/b/ski");
          }}
          onClose={closeSnow}
        />
      )}
    </View>
  );
}

/** Turns the market sound (songs and crowd) on or off. */
function SoundButton() {
  const [on, setOn] = useState(false);
  useEffect(() => onSound(setOn), []);
  return (
    <Pressable onPress={() => void toggleSound()} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel="Music and sound" className="items-center justify-center" style={{ width: 44, height: 44 }}>
      <SoundIcon on={on} />
    </Pressable>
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
    wish: "Light a candle at St. Christmas Cathedral!",
    soup: !f.soup ? null : !f.soup.givenToday ? "You can give a sticker at the Soup Kitchen every day: 50 points for you, $1 for the Varick Warming Center." : f.soup.givenAny && !f.soup.bowlToday ? "Make a soup bowl sticker at the Soup Kitchen!" : null,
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

async function loadTipFacts(day: number): Promise<TipFacts> {
  const [gifts, soup, gluh] = await Promise.all([myGifts().catch(() => []), soupState().catch(() => null), gluhweinPassed().catch(() => [])]);
  return {
    giftWaiting: gifts.some((g) => !g.opened_at),
    soup: soup ? { givenToday: soup.stickerDonatedToday, bowlToday: soup.craftedToday, givenAny: soup.donatedAny } : null,
    // Level 3 opens on day 3 (2026-12-27).
    gluhDone: (gluh as string[]).includes("expert") || ((gluh as string[]).includes("advanced") && day < GLUH_LEVEL3_DAY),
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
