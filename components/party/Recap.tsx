/**
 * Crystal — the party recap movie (2026-12-20). Five short scenes that play by
 * themselves before the final leaderboard (finale.tsx): doors, the whole
 * market, your party, prayers and wishes, notes to you. Tap to go on, Skip to
 * jump to the leaderboard. Scenes with nothing to show are left out.
 */
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, Text, View } from "react-native";

import { ArtSticker } from "@/components/ArtSticker";
import { Bubble, CREAM, GOLD, Host, Icon, INK, Kicker, PartyScreen, RED, SUB, Title } from "@/components/party/ui";
import { bestLine, type Recap } from "@/lib/partyRecap";

const SCENE_MS = 9000;
type Scene = "doors" | "market" | "you" | "wishes" | "notes";

export function RecapMovie({ recap, onDone }: { recap: Recap; onDone: () => void }) {
  const scenes: Scene[] = ["doors"];
  if (recap.totals) scenes.push("market");
  scenes.push("you");
  if (recap.wishes.length) scenes.push("wishes");
  if (recap.notes.length) scenes.push("notes");

  const [i, setI] = useState(0);
  const [still, setStill] = useState(false);
  const bar = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => undefined);
  }, []);
  const next = () => (i + 1 < scenes.length ? setI(i + 1) : onDone());
  useEffect(() => {
    fade.setValue(still ? 1 : 0);
    bar.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: still ? 0 : 600, useNativeDriver: true }).start();
    const run = Animated.timing(bar, { toValue: 1, duration: SCENE_MS, easing: Easing.linear, useNativeDriver: false });
    run.start(({ finished }) => finished && next());
    return () => run.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, still]);

  const scene = scenes[i];
  const dark = scene !== "you" && scene !== "notes";
  return (
    <PartyScreen backLabel="Skip to the leaderboard" back={onDone} bg={scene === "wishes" ? "#1A1830" : undefined}>
      <View className="flex-row" style={{ gap: 4, marginBottom: 14 }}>
        {scenes.map((s, k) => (
          <View key={s} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.25)", overflow: "hidden" }}>
            <Animated.View
              style={{ height: 4, backgroundColor: GOLD, width: k < i ? "100%" : k > i ? "0%" : bar.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }}
            />
          </View>
        ))}
      </View>
      <Pressable onPress={next} accessibilityRole="button" accessibilityLabel="Next scene" style={{ minHeight: 520 }}>
        <Animated.View style={{ opacity: fade, flex: 1, borderRadius: 28, padding: dark ? 0 : 18, backgroundColor: dark ? "transparent" : CREAM }}>
          {scene === "doors" && <Doors />}
          {scene === "market" && recap.totals && <Market t={recap.totals} still={still} />}
          {scene === "you" && <You me={recap.me} />}
          {scene === "wishes" && <Wishes wishes={recap.wishes} still={still} />}
          {scene === "notes" && <Notes notes={recap.notes} />}
        </Animated.View>
      </Pressable>
      <Text className="mt-3 text-center font-body text-xs" style={{ color: "#B9AFD6" }}>
        Tap to go on
      </Text>
    </PartyScreen>
  );
}

function Doors() {
  return (
    <View className="items-center" style={{ paddingTop: 10 }}>
      <Kicker center>Dec 26 to 28</Kicker>
      <Title center>That was the Christmas Sticker Party</Title>
      <View style={{ marginTop: 18 }}>
        <Icon booth="gifts" size={200} />
      </View>
      <View className="mt-2 flex-row items-end" style={{ gap: 8, alignSelf: "stretch" }}>
        <Host booth="mayor" size={100} />
        <View style={{ flex: 1, marginBottom: 22 }}>
          <Bubble>Ahoj! Let's walk through the market one more time.</Bubble>
        </View>
      </View>
    </View>
  );
}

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

function Market({ t, still }: { t: NonNullable<Recap["totals"]>; still: boolean }) {
  const rows: [number, string, string?][] = [
    [Math.round(t.donated_cents / 100), "to the Varwick Warming Center", "$"],
    [t.games, "games played"],
    [t.candles, "candles lit in the cathedral"],
    [t.stickers, "party card stickers earned"],
    [t.strips + t.fondue, "photo strips and fondue sticks"],
  ];
  return (
    <View>
      <Kicker center>The whole market</Kicker>
      <Title center>{`${t.guests} of us came. Together we…`}</Title>
      <View style={{ marginTop: 14, gap: 10 }}>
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
    </View>
  );
}

function You({ me }: { me: Recap["me"] }) {
  const lines = [
    me.best && `Best game: ${bestLine(me.best)}`,
    me.gave > 0 && `Gave ${me.gave} sticker${me.gave === 1 ? "" : "s"} at the Soup Kitchen`,
    me.donatedCents > 0 && `Crystal gave $${Math.round(me.donatedCents / 100)} to the Warming Center for you`,
  ].filter(Boolean) as string[];
  return (
    <View>
      <Kicker center color={RED}>
        Your party
      </Kicker>
      <Title center color={INK}>
        {me.days > 0 ? `You came ${me.days} day${me.days === 1 ? "" : "s"}` : "Thanks for coming"}
      </Title>
      {me.stickers.length > 0 && (
        <>
          <View className="mt-4 flex-row flex-wrap justify-center" style={{ gap: 8 }}>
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
      {lines.length > 0 && (
        <View style={{ marginTop: 14, backgroundColor: "#fff", borderRadius: 18, padding: 14, gap: 6 }}>
          {lines.map((l) => (
            <Text key={l} className="font-body text-[15px]" style={{ color: INK }}>
              {l}
            </Text>
          ))}
        </View>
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
      <Kicker center>Prayers and wishes</Kicker>
      <View className="mt-3 flex-row justify-center" style={{ gap: 14 }}>
        {[0, 1, 2, 3, 4].map((k) => (
          <Flame key={k} still={still} delay={k * 180} />
        ))}
      </View>
      <View style={{ marginTop: 18, gap: 14 }}>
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
