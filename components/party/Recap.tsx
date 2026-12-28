/**
 * Crystal — the party recap (2026-12-20, redone 2026-12-21). A walk down
 * memory lane before the final leaderboard (finale.tsx). Each scene is
 * presented by a booth manager: Mayor Vienka opens, then the Community
 * Center, Soup Kitchen, each game, the Sticker Booth, Fondue Fountain, the
 * Gift Tree (your party), St. Christmas Cathedral (wishes) and Santa (notes).
 * Scenes play by themselves while the finale plays the Christmas song. Tap the left side to go
 * back, anywhere else to go on. Scenes with nothing to show are left out.
 */
import { type ReactNode, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, Text, View } from "react-native";

import { ArtSticker } from "@/components/ArtSticker";
import { Bubble, CREAM, GOLD, Host, INK, Kicker, PartyScreen, RED, SUB, Title } from "@/components/party/ui";
import { BOOTH_NAME, partyStickerId } from "@/lib/party";
import { AWARD_NAME, bestLine, type Recap } from "@/lib/partyRecap";
import { onSound, setQuiet, toggleSound } from "@/lib/partySound";

const SCENE_MS = 8000;
const NIGHT = "#1A1830";

type Scene = {
  key: string;
  /** The booth whose manager presents it ("mayor" for Mayor Vienka). */
  host: string;
  line: string;
  light?: boolean;
  quiet?: boolean;
  body: (still: boolean) => ReactNode;
};

const GAMES: { game: "cheese" | "rink" | "trivia" | "match"; line: string }[] = [
  { game: "cheese", line: "My kitchen was never so busy. The plates kept coming!" },
  { game: "rink", line: "Round and round the pond you went." },
  { game: "trivia", line: "So many good guesses in my tent." },
  { game: "match", line: "All those grapes, matched two by two." },
];

function scenesFor(r: Recap): Scene[] {
  const t = r.totals;
  const me = r.me;
  const out: Scene[] = [
    {
      key: "doors",
      host: "mayor",
      line: "Ahoj! Let's walk down memory lane together.",
      body: () => (
        <>
          <Kicker center>Dec 26 to 28</Kicker>
          <Title center>Relive the Christmas Sticker Party</Title>
        </>
      ),
    },
  ];
  if (t) {
    out.push({
      key: "market",
      host: "center",
      line: `${t.guests} of us came to the market.`,
      body: (still) => (
        <Stats
          still={still}
          rows={[
            [t.games, "games played"],
            [t.stickers, "party card stickers earned"],
          ]}
        />
      ),
    });
    if (t.donated_cents > 0)
      out.push({
        key: "soup",
        host: "soup",
        line: "Thank you for every sticker you gave.",
        body: (still) => (
          <>
            <Stats
              still={still}
              rows={[
                [Math.round(t.donated_cents / 100), "to the Varick Warming Center in New Haven", "$"],
                [t.gifts, "stickers given at the Soup Kitchen"],
              ]}
            />
            {me.gave > 0 && <Mine>{`You gave ${me.gave} sticker${me.gave === 1 ? "" : "s"}. Crystal gave $${Math.round(me.donatedCents / 100)} for you.`}</Mine>}
          </>
        ),
      });
  }
  for (const g of GAMES) {
    const champ = t?.awards[g.game];
    const mine = me.scores[g.game];
    if (!champ && mine === undefined) continue;
    out.push({
      key: g.game,
      host: g.game,
      line: g.line,
      body: () => (
        <>
          <Kicker center>{BOOTH_NAME[g.game]}</Kicker>
          {champ && (
            <View className="items-center" style={{ marginTop: 10 }}>
              <Text className="font-body text-xs font-bold uppercase" style={{ color: GOLD, letterSpacing: 1.5 }}>
                {AWARD_NAME[g.game]}
              </Text>
              <Text className="font-display" style={{ color: "#FFF7EC", fontSize: 34 }}>
                {champ}
              </Text>
            </View>
          )}
          {mine !== undefined && <Mine>{`Your best: ${bestLine({ game: g.game, best: mine })}`}</Mine>}
        </>
      ),
    });
  }
  // Snow Day Slopes, the last day's surprise (2026-12-28, Gigi).
  const skiChamp = t?.awards.ski;
  const mySki = me.scores.ski;
  const myBeer = me.stickers.includes(partyStickerId("ski-beer"));
  if ((t?.ski_runs ?? 0) > 0 || mySki !== undefined)
    out.push({
      key: "ski",
      host: "ski",
      line: "Then a snowstorm brought a perfect ski day!",
      body: () => (
        <>
          <Kicker center>{BOOTH_NAME.ski}</Kicker>
          {(t?.ski_runs ?? 0) > 0 && (
            <Text className="mt-2 text-center font-body" style={{ color: "#FFF7EC", fontSize: 18 }}>
              {`${t!.ski_runs} run${t!.ski_runs === 1 ? "" : "s"} down the slopes${(t?.ski_finishes ?? 0) > 0 ? `, ${t!.ski_finishes} made it to the bottom` : ""}.`}
            </Text>
          )}
          {skiChamp && (
            <View className="items-center" style={{ marginTop: 10 }}>
              <Text className="font-body text-xs font-bold uppercase" style={{ color: GOLD, letterSpacing: 1.5 }}>
                {AWARD_NAME.ski}
              </Text>
              <Text className="font-display" style={{ color: "#FFF7EC", fontSize: 34 }}>
                {skiChamp}
              </Text>
            </View>
          )}
          {myBeer && (
            <View className="items-center" style={{ marginTop: 8 }}>
              <ArtSticker id={partyStickerId("ski-beer")} size={80} />
            </View>
          )}
          {mySki !== undefined && <Mine>{`Your best run: ${mySki} points`}</Mine>}
        </>
      ),
    });
  if ((t && t.strips > 0) || me.strip)
    out.push({
      key: "strips",
      host: "booth",
      line: "Say cheese! What a lot of photo strips.",
      body: (still) => (
        <>
          {t && t.strips > 0 && <Stats still={still} rows={[[t.strips, "photo strips taken"]]} />}
          {me.strip && (
            <View className="items-center" style={{ marginTop: 12 }}>
              <ArtSticker id={me.strip} size={120} />
            </View>
          )}
        </>
      ),
    });
  if ((t && t.fondue > 0) || me.sticks.length)
    out.push({
      key: "fondue",
      host: "fondue",
      line: "Dipped, dripping and delicious.",
      body: (still) => (
        <>
          {t && t.fondue > 0 && <Stats still={still} rows={[[t.fondue, "fondue sticks made"]]} />}
          {me.sticks.length > 0 && (
            <View className="flex-row flex-wrap justify-center" style={{ gap: 8, marginTop: 12 }}>
              {me.sticks.slice(0, 3).map((id) => (
                <ArtSticker key={id} id={id} size={80} />
              ))}
            </View>
          )}
        </>
      ),
    });
  out.push({
    key: "you",
    host: "gifts",
    light: true,
    line: me.days > 0 ? `You came ${me.days} day${me.days === 1 ? "" : "s"}. Look what you collected!` : "Thanks for coming to the party.",
    body: () => <You me={me} />,
  });
  if (r.wishes.length)
    out.push({
      key: "wishes",
      host: "wish",
      quiet: true,
      line: t && t.candles > 0 ? `${t.candles} candle${t.candles === 1 ? " was" : "s were"} lit for prayers and wishes.` : "Candles were lit for prayers and wishes.",
      body: (still) => <Wishes wishes={r.wishes} still={still} />,
    });
  if (r.notes.length)
    out.push({
      key: "notes",
      host: "santa",
      light: true,
      line: "Ho ho ho! Some kind words came your way.",
      body: () => <Notes notes={r.notes} />,
    });
  out.push({
    key: "finale",
    host: "mayor",
    line: "And now, the moment you've been waiting for…",
    body: () => <Title center>Who won the party?</Title>,
  });
  return out;
}

export function RecapMovie({ recap, onDone }: { recap: Recap; onDone: () => void }) {
  const scenes = useRef(scenesFor(recap)).current;
  const [i, setI] = useState(0);
  const [still, setStill] = useState(false);
  const [sound, setSound] = useState(false);
  const [restart, setRestart] = useState(0);
  const bar = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;

  // The finale screen plays the Christmas song (see finale.tsx); this only
  // shows the music button and keeps the cathedral scene quiet.
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => undefined);
    const off = onSound(setSound);
    return () => {
      off();
      setQuiet(false);
    };
  }, []);

  const scene = scenes[i];
  // St. Christmas Cathedral is quiet, like the real one.
  useEffect(() => setQuiet(!!scene.quiet), [scene]);

  const next = () => (i + 1 < scenes.length ? setI(i + 1) : onDone());
  const back = () => (i > 0 ? setI(i - 1) : setRestart((n) => n + 1));
  useEffect(() => {
    fade.setValue(still ? 1 : 0);
    bar.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: still ? 0 : 600, useNativeDriver: true }).start();
    const run = Animated.timing(bar, { toValue: 1, duration: SCENE_MS, easing: Easing.linear, useNativeDriver: false });
    run.start(({ finished }) => finished && next());
    return () => run.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, still, restart]);

  const light = !!scene.light;
  return (
    <PartyScreen backLabel="Skip to the leaderboard" back={onDone} bg={scene.quiet ? NIGHT : undefined}>
      <View className="flex-row items-center" style={{ gap: 10, marginBottom: 14 }}>
        <View className="flex-row" style={{ flex: 1, gap: 4 }}>
          {scenes.map((s, k) => (
            <View key={s.key} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.25)", overflow: "hidden" }}>
              <Animated.View
                style={{ height: 4, backgroundColor: GOLD, width: k < i ? "100%" : k > i ? "0%" : bar.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }}
              />
            </View>
          ))}
        </View>
        <Pressable onPress={() => void toggleSound()} accessibilityRole="button" accessibilityLabel={sound ? "Music off" : "Music on"} hitSlop={10}>
          <Text style={{ fontSize: 20 }}>{sound ? "🔊" : "🔇"}</Text>
        </Pressable>
      </View>
      <View style={{ minHeight: 540 }}>
        <Animated.View style={{ opacity: fade, borderRadius: 28, padding: light ? 18 : 0, backgroundColor: light ? CREAM : "transparent" }}>
          <View className="flex-row items-end" style={{ gap: 8 }}>
            <Host booth={scene.host} size={110} />
            <View style={{ flex: 1, marginBottom: 24 }}>
              <Bubble>{scene.line}</Bubble>
            </View>
          </View>
          <View style={{ marginTop: 6 }}>{scene.body(still)}</View>
        </Animated.View>
        {/* Tap the left third to go back, the rest to go on (like stories). */}
        <View className="flex-row" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}>
          <Pressable onPress={back} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel="Back" />
          <Pressable onPress={next} style={{ flex: 2 }} accessibilityRole="button" accessibilityLabel="Next" />
        </View>
      </View>
      <Text className="mt-3 text-center font-body text-xs" style={{ color: "#B9AFD6" }}>
        Tap the left side to go back, the right side to go on
      </Text>
    </PartyScreen>
  );
}

const Mine = ({ children }: { children: string }) => (
  <View style={{ marginTop: 12, backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 }}>
    <Text className="text-center font-body text-[15px] font-semibold" style={{ color: "#FFF7EC" }}>
      {children}
    </Text>
  </View>
);

/** A number that counts up when its scene starts. */
function CountUp({ to, still, prefix = "" }: { to: number; still: boolean; prefix?: string }) {
  const [n, setN] = useState(still ? to : 0);
  useEffect(() => {
    if (still || to <= 0) return setN(to);
    const start = Date.now();
    const t = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / 1400);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p >= 1) clearInterval(t);
    }, 40);
    return () => clearInterval(t);
  }, [to, still]);
  return (
    <Text className="font-display" style={{ fontSize: 34, color: GOLD }}>
      {prefix}
      {n.toLocaleString()}
    </Text>
  );
}

function Stats({ rows, still }: { rows: [number, string, string?][]; still: boolean }) {
  return (
    <View style={{ gap: 10 }}>
      {rows
        .filter(([n]) => n > 0)
        .map(([n, label, prefix]) => (
          <View key={label} style={{ backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 18, paddingHorizontal: 16, paddingVertical: 10 }}>
            <CountUp to={n} still={still} prefix={prefix} />
            <Text className="font-body text-sm font-semibold" style={{ color: "#FFF7EC" }}>
              {label}
            </Text>
          </View>
        ))}
    </View>
  );
}

function You({ me }: { me: Recap["me"] }) {
  return (
    <View>
      <Kicker center color={RED}>
        Your party
      </Kicker>
      {me.stickers.length > 0 && (
        <>
          <View className="mt-3 flex-row flex-wrap justify-center" style={{ gap: 8 }}>
            {me.stickers.slice(0, 12).map((id) => (
              <View key={id} style={{ width: 64, height: 64, borderRadius: 16, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" }}>
                <ArtSticker id={id} size={52} />
              </View>
            ))}
          </View>
          <Text className="mt-2 text-center font-body text-sm" style={{ color: SUB }}>
            {me.stickers.length} party sticker{me.stickers.length === 1 ? "" : "s"} in your book
          </Text>
        </>
      )}
    </View>
  );
}

function Flame({ still, delay }: { still: boolean; delay: number }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 0.6, duration: 600, useNativeDriver: true }),
        Animated.timing(v, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [still, delay, v]);
  return (
    <View className="items-center">
      <Animated.View style={{ width: 12, height: 18, borderRadius: 8, backgroundColor: GOLD, opacity: v, transform: [{ scaleY: v }] }} />
      <View style={{ width: 22, height: 30, borderRadius: 5, backgroundColor: RED, marginTop: 2 }} />
    </View>
  );
}

function Wishes({ wishes, still }: { wishes: Recap["wishes"]; still: boolean }) {
  return (
    <View>
      <View className="flex-row justify-center" style={{ gap: 14 }}>
        {[0, 1, 2, 3, 4].map((k) => (
          <Flame key={k} still={still} delay={k * 180} />
        ))}
      </View>
      <View style={{ marginTop: 16, gap: 14 }}>
        {wishes.map((w, k) => (
          <View key={k}>
            <Text className="text-center font-display italic" style={{ color: "#EDE6FF", fontSize: 17, lineHeight: 24 }}>
              {`"${w.text}"`}
            </Text>
            {w.mine && (
              <Text className="mt-1 text-center font-body text-xs font-bold" style={{ color: GOLD }}>
                Yours
              </Text>
            )}
          </View>
        ))}
      </View>
      <Text className="mt-5 text-center font-body text-xs" style={{ color: "#B9AFD6" }}>
        Anonymous, like in the cathedral.
      </Text>
    </View>
  );
}

function Notes({ notes }: { notes: Recap["notes"] }) {
  return (
    <View>
      <Kicker center color={RED}>
        Notes to you
      </Kicker>
      <View style={{ marginTop: 12, gap: 14 }}>
        {notes.map((n, k) => (
          <View
            key={k}
            style={{ backgroundColor: "#fff", borderRadius: 18, padding: 14, transform: [{ rotate: k % 2 ? "1.5deg" : "-1.5deg" }], shadowColor: INK, shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}
          >
            <Text className="font-body text-xs" style={{ color: SUB }}>
              {n.kind === "santa" ? `From your Secret Santa, ${n.from}` : n.kind === "gift" ? `From ${n.from}, with a sticker` : `From ${n.from}`}
            </Text>
            <Text className="mt-1 font-display" style={{ color: INK, fontSize: 16, lineHeight: 22 }}>
              {`"${n.text}"`}
            </Text>
          </View>
        ))}
      </View>
      <Text className="mt-4 text-center font-body text-xs" style={{ color: SUB }}>
        Only you see this.
      </Text>
    </View>
  );
}
