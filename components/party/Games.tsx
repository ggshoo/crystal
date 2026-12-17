import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, Text, useWindowDimensions, View } from "react-native";

import { BoothShell, EarnedSticker, useEarn } from "@/components/party/BoothShell";
import { Body, Btn, Card, GOLD, INK, Kicker, NAVY, RED, SUB } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";
import { loadParty, startTrivia, type Game, leaderboard, type LeaderRow, submitScore } from "@/lib/party";
import { TRIVIA_BANK, type TriviaQuestion } from "@/lib/partyTriviaBank";

/** Crystal — the party games and their leaderboards (2026-12-16). */

// ─── Leaderboard: everyone who played, first names only ─────────────────────
export function Leaderboard({ game, level = "", unit, refreshKey }: { game: Game; level?: "" | "easy" | "hard"; unit: (n: number) => string; refreshKey?: number }) {
  const [rows, setRows] = useState<LeaderRow[] | null>(null);
  const [tab, setTab] = useState<"everyone" | "friends">("everyone");
  useEffect(() => {
    void leaderboard(game, level).then(setRows);
  }, [game, level, refreshKey]);
  const shown = (rows ?? []).filter((r) => tab === "everyone" || r.friend || r.mine);
  return (
    <Card>
      <View className="flex-row items-center justify-between">
        <Kicker color={RED}>Leaderboard</Kicker>
        <View className="flex-row rounded-full" style={{ backgroundColor: "#EFE6D6", padding: 2 }}>
          {(["everyone", "friends"] as const).map((t) => (
            <Pressable key={t} onPress={() => setTab(t)} className="rounded-full px-3 py-1" style={{ backgroundColor: tab === t ? "#fff" : "transparent" }}>
              <Text className="font-body text-xs font-bold" style={{ color: INK }}>
                {t === "everyone" ? "Everyone" : "Friends"}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      {rows === null ? (
        <Body style={{ marginTop: 8, color: SUB }}>Loading…</Body>
      ) : shown.length === 0 ? (
        <Body style={{ marginTop: 8, color: SUB }}>No one yet. Be the first!</Body>
      ) : (
        shown.slice(0, 30).map((r, i) => (
          <View key={`${r.rank}-${i}`} className="mt-2 flex-row items-center rounded-2xl px-2 py-1.5" style={{ gap: 10, backgroundColor: r.mine ? "#FFF3DD" : "transparent" }}>
            <Text className="font-display text-lg" style={{ width: 28, color: r.rank <= 3 ? RED : SUB }}>
              {r.rank}
            </Text>
            <WearingGrape color={r.grape_color} sticker={r.grape_sticker} size={24} />
            <Text className="flex-1 font-body text-[15px] font-bold" style={{ color: INK }}>
              {r.mine ? "You" : r.first_name}
            </Text>
            <Text className="font-body text-sm font-extrabold" style={{ color: INK }}>
              {unit(r.best)}
            </Text>
          </View>
        ))
      )}
    </Card>
  );
}

function ResultCard({ title, sub, pointsEarned, onAgain }: { title: string; sub?: string; pointsEarned: number | null; onAgain: () => void }) {
  return (
    <Card style={{ alignItems: "center" }}>
      <Text className="font-display text-2xl" style={{ color: INK }}>
        {title}
      </Text>
      {!!sub && <Body center style={{ marginTop: 4 }}>{sub}</Body>}
      {pointsEarned !== null && (
        <Text className="mt-2 font-body text-base font-extrabold" style={{ color: "#3F6B4C" }}>
          +{pointsEarned} points
        </Text>
      )}
      <View style={{ marginTop: 12, alignSelf: "stretch" }}>
        <Btn label="Play again" color={NAVY} onPress={onAgain} />
      </View>
    </Card>
  );
}

// ─── Vermont Cheese Melt: wait for green, then turn the sandwich ─────────────
export function CheeseMelt() {
  const { got, claim } = useEarn();
  const [playing, setPlaying] = useState(false);
  const [streak, setStreak] = useState(0);
  const [over, setOver] = useState<{ n: number; pts: number | null } | null>(null);
  const [key, setKey] = useState(0);
  const [status, setStatus] = useState<"ready" | "heating" | "golden" | "perfect" | "tooSoon" | "tooLate">("ready");
  const [inZone, setInZone] = useState(false);
  const heat = useRef(new Animated.Value(0)).current;
  const val = useRef(0);
  const zoneRef = useRef(false);
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  const speed = 1400 - Math.min(streak, 10) * 80;
  useEffect(() => {
    const id = heat.addListener(({ value }) => {
      val.current = value;
      const next = value >= 0.68 && value <= 0.86;
      if (next !== zoneRef.current) {
        zoneRef.current = next;
        setInZone(next);
        if (playing) setStatus(next ? "golden" : "heating");
      }
    });
    return () => {
      heat.removeListener(id);
      anim.current?.stop();
    };
  }, [heat, playing]);
  const run = useCallback(() => {
    heat.setValue(0);
    zoneRef.current = false;
    setInZone(false);
    setStatus("heating");
    anim.current = Animated.timing(heat, { toValue: 1, duration: speed, easing: Easing.linear, useNativeDriver: false });
    anim.current.start(({ finished }) => {
      if (finished) {
        setStatus("tooLate");
        void end(streakRef.current);
      }
    });
  }, [heat, speed]);
  const streakRef = useRef(0);
  const end = async (n: number) => {
    anim.current?.stop();
    setPlaying(false);
    const r = await submitScore("cheese", "", n);
    setOver({ n, pts: r?.points_earned ?? null });
    if (n >= 1) await claim("cheese");
    setKey((k) => k + 1);
  };
  const start = () => {
    streakRef.current = 0;
    setStreak(0);
    setOver(null);
    setStatus("heating");
    setInZone(false);
    setPlaying(true);
    setTimeout(run, 50);
  };
  const flip = () => {
    anim.current?.stop();
    if (inZone) {
      streakRef.current += 1;
      setStreak(streakRef.current);
      setStatus("perfect");
      setTimeout(run, 260);
    } else if (val.current < 0.68) {
      setStatus("tooSoon");
      void end(streakRef.current);
    } else {
      setStatus("tooLate");
      void end(streakRef.current);
    }
  };
  const bg = heat.interpolate({ inputRange: [0, 0.68, 0.77, 0.86, 1], outputRange: ["#FFF3C4", "#F4C542", "#E8A33A", "#B9662A", "#4A2E1A"] });
  const statusText = status === "golden" ? "Golden zone — turn it now!" : status === "perfect" ? "Perfect turn! Keep going." : status === "tooSoon" ? "Too soon — let it toast a little longer." : status === "tooLate" ? "Too late — the melt burned." : "Watch the level rise into the green zone.";
  const statusColor = status === "golden" || status === "perfect" ? "#3F6B4C" : status === "tooSoon" || status === "tooLate" ? RED : SUB;
  return (
    <BoothShell booth="cheese" line="Welcome to the Vermont Cheese Melt! Let the sandwich toast, then turn it when the meter reaches the green zone. Make golden melts in a row.">
      {got && <EarnedSticker slot="cheese" />}
      <Card style={{ alignItems: "center" }}>
        <Kicker color={RED}>{playing ? `Melt ${streak + 1} · ${inZone ? "TURN NOW" : "watch the meter"}` : `Golden melts in a row: ${streak}`}</Kicker>
        <Body center style={{ marginTop: 8, color: SUB }}>Wait for green. Tap once. Too soon or too late ends the round.</Body>
        <Animated.View style={{ marginTop: 14, width: 190, height: 112, borderRadius: 18, backgroundColor: bg, borderWidth: 3, borderColor: INK, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: 52 }}>🥪</Text>
          <Text className="font-body text-xs font-extrabold" style={{ color: "#fff", textShadowColor: INK, textShadowRadius: 3 }}>TOASTING</Text>
        </Animated.View>
        <View style={{ marginTop: 14, width: 230 }}>
          <View style={{ height: 16, borderRadius: 8, backgroundColor: "#EFE6D6", overflow: "hidden", borderWidth: 1, borderColor: "#D8CBB9" }}>
            <Animated.View style={{ height: "100%", width: heat.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }), backgroundColor: inZone ? "#4E7E5C" : "#E8A33A" }} />
          </View>
          <View style={{ position: "absolute", left: "68%", width: "18%", top: 0, height: 16, borderRadius: 8, backgroundColor: "rgba(78,126,92,0.35)", borderWidth: 2, borderColor: "#4E7E5C" }} />
        </View>
        <Text className="mt-2 text-center font-body text-sm font-extrabold" style={{ color: statusColor }}>
          {statusText}
        </Text>
        <View style={{ marginTop: 14, alignSelf: "stretch" }}>{playing ? <Btn label={inZone ? "Turn the melt! 🧀" : "Wait for green…"} color={inZone ? "#4E7E5C" : "#A9957B"} onPress={flip} /> : <Btn label={over ? "Play again" : "Start toasting"} onPress={start} />}</View>
      </Card>
      {over && <ResultCard title={over.n ? `${over.n} golden melt${over.n === 1 ? "" : "s"}!` : "Oops, not golden"} pointsEarned={over.pts} onAgain={start} />}
      <Leaderboard game="cheese" unit={(n) => `${n} in a row`} refreshKey={key} />
    </BoothShell>
  );
}

// ─── Toy Workshop: daily grape-color matching ────────────────────────────────
// Each party day has a different deck. The final day deliberately has the most
// pairs and the shortest clock, so it feels like the workshop's finale.
const MATCH_DAYS = [
  {
    day: 1,
    pairs: ["#CDB6EA", "#F28FA6", "#FFD86B", "#8FC1E3", "#A8CC8C", "#F4A261", "#D98BA7", "#86C5B4"],
    seconds: 60,
  },
  {
    day: 2,
    pairs: ["#8E5CB8", "#E8894A", "#F4C542", "#6FA8DC", "#6B9B62", "#E76F51", "#B879A6", "#5EA8A0", "#D9A15E", "#A9C7EA"],
    seconds: 52,
  },
  {
    day: 3,
    pairs: ["#7B4BA3", "#C8352E", "#E0A82E", "#3F7CAC", "#4E7E5C", "#B5443A", "#9A4D83", "#3E8C84", "#B76E3A", "#5679A8", "#8A6446", "#D45D79"],
    seconds: 45,
  },
] as const;

export function OrnamentMatch() {
  const { got, claim } = useEarn();
  const [partyDay, setPartyDay] = useState(1);
  const [cards, setCards] = useState<{ color: string; done: boolean }[]>([]);
  const [open, setOpen] = useState<number[]>([]);
  const config = MATCH_DAYS[Math.min(Math.max(partyDay, 1), MATCH_DAYS.length) - 1];
  const [left, setLeft] = useState<number>(config.seconds);
  const [playing, setPlaying] = useState(false);
  const [result, setResult] = useState<{ win: boolean; secs: number; pts: number | null } | null>(null);
  const [key, setKey] = useState(0);
  const started = useRef(0);
  const { width } = useWindowDimensions();
  const size = Math.min(78, (Math.min(width, 560) - 36 - 36 - 30) / 4);

  useEffect(() => {
    void loadParty().then((state) => setPartyDay(state?.day ?? 1));
  }, []);

  const start = () => {
    const deck = [...config.pairs, ...config.pairs]
      .map((color) => ({ color, r: Math.random(), done: false }))
      .sort((a, b) => a.r - b.r);
    setCards(deck.map(({ color }) => ({ color, done: false })));
    setOpen([]);
    setLeft(config.seconds);
    setResult(null);
    setPlaying(true);
    started.current = Date.now();
  };
  const finish = useCallback(
    async (win: boolean) => {
      setPlaying(false);
      const secs = Math.max(1, Math.round((Date.now() - started.current) / 1000));
      if (win) {
        const r = await submitScore("match", "", secs);
        setResult({ win, secs, pts: r?.points_earned ?? null });
        await claim("match");
      } else setResult({ win, secs, pts: null });
      setKey((k) => k + 1);
    },
    [claim]
  );
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      const l = config.seconds - Math.floor((Date.now() - started.current) / 1000);
      setLeft(Math.max(0, l));
      if (l <= 0) void finish(false);
    }, 250);
    return () => clearInterval(t);
  }, [playing, finish, config.seconds]);
  const tap = (i: number) => {
    if (!playing || cards[i].done || open.includes(i) || open.length === 2) return;
    const o = [...open, i];
    setOpen(o);
    if (o.length === 2) {
      const [a, b] = o;
      if (cards[a].color === cards[b].color) {
        const next = cards.map((c, j) => (j === a || j === b ? { ...c, done: true } : c));
        setTimeout(() => {
          setCards(next);
          setOpen([]);
          if (next.every((c) => c.done)) void finish(true);
        }, 250);
      } else setTimeout(() => setOpen([]), 650);
    }
  };
  return (
    <BoothShell booth="match" line="Welcome to my workshop! Match today's grape-color pairs before the clock runs out.">
      {got && <EarnedSticker slot="match" />}
      <Card style={{ alignItems: "center" }}>
        <Kicker color={RED}>{playing ? `${left} seconds left` : `Day ${config.day} · ${config.pairs.length} pairs · ${config.seconds} seconds`}</Kicker>
        <Body center style={{ marginTop: 4, color: SUB }}>
          {config.day === 3 ? "Final day · hardest deck" : `Same grape, new colors · ${config.day === 1 ? "warm-up" : "getting trickier"}`}
        </Body>
        <View className="mt-3 flex-row flex-wrap justify-center" style={{ gap: 8, width: size * 4 + 30 }}>
          {(cards.length ? cards : Array.from({ length: config.pairs.length * 2 }, () => ({ color: "", done: false }))).map((c, i) => {
            const up = c.done || open.includes(i);
            return (
              <Pressable key={i} onPress={() => tap(i)} style={{ width: size, height: size, borderRadius: 14, backgroundColor: up ? "#fff" : RED, borderWidth: 2, borderColor: c.done ? "#4E7E5C" : INK, alignItems: "center", justifyContent: "center", opacity: c.done ? 0.6 : 1 }}>
                {up && c.color ? <WearingGrape color={c.color} size={size * 0.68} /> : <Text style={{ fontSize: size * 0.45 }}>✦</Text>}
              </Pressable>
            );
          })}
        </View>
        {!playing && (
          <View style={{ marginTop: 14, alignSelf: "stretch" }}>
            <Btn label={result ? "Play again" : "Start"} onPress={start} />
          </View>
        )}
      </Card>
      {result && <ResultCard title={result.win ? `Done in ${result.secs} seconds!` : "Time's up!"} sub={result.win ? undefined : "So close. Try again!"} pointsEarned={result.pts} onAgain={start} />}
      <Leaderboard game="match" unit={(n) => `${n}s`} refreshKey={key} />
    </BoothShell>
  );
}

// ─── Trivia Tent: Easy (10 points, 20 s) or Hard (30 points, 12 s) ──────────
export function TriviaTent() {
  const { got, claim } = useEarn();
  const [level, setLevel] = useState<"easy" | "hard" | null>(null);
  const [q, setQ] = useState(0);
  const [right, setRight] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [left, setLeft] = useState(20);
  const [done, setDone] = useState<{ right: number; pts: number | null } | null>(null);
  const [key, setKey] = useState(0);
  const [board, setBoard] = useState<"easy" | "hard">("easy");
  const [qs, setQs] = useState<TriviaQuestion[]>([]);
  const secs = level === "hard" ? 12 : 20;

  const finish = useCallback(
    async (n: number, lv: "easy" | "hard") => {
      const r = await submitScore("trivia", lv, n);
      setDone({ right: n, pts: r?.points_earned ?? null });
      if (n >= 5) await claim("trivia");
      setBoard(lv);
      setKey((k) => k + 1);
    },
    [claim]
  );
  const next = useCallback(
    (wasRight: boolean) => {
      const n = right + (wasRight ? 1 : 0);
      setRight(n);
      setTimeout(() => {
        setPicked(null);
        if (q + 1 >= qs.length) {
          void finish(n, level!);
          setLevel(null);
        } else {
          setQ(q + 1);
          setLeft(secs);
        }
      }, 900);
    },
    [right, q, qs.length, finish, level, secs]
  );
  useEffect(() => {
    if (!level || picked !== null) return;
    if (left <= 0) {
      setPicked(-1);
      next(false);
      return;
    }
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [level, left, picked, next]);

  const begin = (lv: "easy" | "hard") => {
    void startTrivia(lv).then((r) => {
      if (typeof r === "string") {
        setDone({ right: -1, pts: null });
        return;
      }
      const shuffled = [...TRIVIA_BANK[lv]].sort(() => Math.random() - 0.5);
      setQs(shuffled);
      setLevel(lv);
      setQ(0);
      setRight(0);
      setPicked(null);
      setDone(null);
      setLeft(lv === "hard" ? 12 : 20);
    });
  };
  const cur = qs[q];
  return (
    <BoothShell booth="trivia" line="Step right up! Each game costs 10 points. Choose a level and try a fresh random set of Christmas questions.">
      {got && <EarnedSticker slot="trivia" />}
      {level && cur ? (
        <Card>
          <View className="flex-row items-center justify-between">
            <Kicker color={RED}>
              {level === "hard" ? "Hard" : "Easy"} · {q + 1} of {qs.length}
            </Kicker>
            <Text className="font-body text-sm font-extrabold" style={{ color: left <= 5 ? RED : INK }}>
              ⏱ {left}s
            </Text>
          </View>
          <Text className="mt-3 font-display text-xl" style={{ color: INK }}>
            {cur[0]}
          </Text>
          <View style={{ marginTop: 12, gap: 8 }}>
            {cur[1].map((c, i) => {
              const isRight = i === cur[2];
              const show = picked !== null;
              return (
                <Pressable
                  key={c}
                  disabled={show}
                  onPress={() => {
                    setPicked(i);
                    next(isRight);
                  }}
                  className="rounded-2xl px-4 py-3"
                  style={{ backgroundColor: show && isRight ? "#E5F0E6" : show && picked === i ? "#F8E1DE" : "#fff", borderWidth: 2, borderColor: show && isRight ? "#4E7E5C" : show && picked === i ? RED : "#EFE6D6" }}
                >
                  <Text className="font-body text-[15px] font-bold" style={{ color: INK }}>
                    {c}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ) : (
        <Card>
          <Kicker color={RED}>Pick a level</Kicker>
          <View style={{ marginTop: 10, gap: 10 }}>
            <Btn label="Easy · 10 point entry · 20 seconds" color="#4E7E5C" onPress={() => begin("easy")} />
            <Btn label="Hard · 10 point entry · 12 seconds" color={RED} onPress={() => begin("hard")} />
          </View>
          <Body style={{ marginTop: 8, fontSize: 13, color: SUB }}>Each level has 30 questions. Get 5 right at either level for the Trivia Star sticker.</Body>
        </Card>
      )}
      {!level && (
        <Card>
          <Kicker color={RED}>What you can earn</Kicker>
          <View className="mt-3 flex-row" style={{ gap: 8 }}>
            <View className="flex-1 rounded-2xl px-3 py-3" style={{ backgroundColor: "#E5F0E6" }}>
              <Text className="font-body text-sm font-extrabold" style={{ color: "#3F6B4C" }}>Easy</Text>
              <Text className="mt-1 font-body text-xs font-bold" style={{ color: INK }}>+10 points per correct answer</Text>
            </View>
            <View className="flex-1 rounded-2xl px-3 py-3" style={{ backgroundColor: "#F8E1DE" }}>
              <Text className="font-body text-sm font-extrabold" style={{ color: RED }}>Hard</Text>
              <Text className="mt-1 font-body text-xs font-bold" style={{ color: INK }}>+30 points per correct answer</Text>
            </View>
          </View>
          <Body style={{ marginTop: 10, fontSize: 13, color: SUB }}>Answer 5 questions correctly at either level to earn the Trivia Star sticker.</Body>
        </Card>
      )}
      {done && <ResultCard title={done.right < 0 ? "You need 10 points to play" : `${done.right} of ${qs.length} right!`} pointsEarned={done.pts} onAgain={() => setDone(null)} />}
      <View className="flex-row justify-center" style={{ gap: 8 }}>
        {(["easy", "hard"] as const).map((l) => (
          <Pressable key={l} onPress={() => setBoard(l)} className="rounded-full px-4 py-1.5" style={{ backgroundColor: board === l ? GOLD : "rgba(255,255,255,0.14)" }}>
            <Text className="font-body text-xs font-bold" style={{ color: board === l ? INK : "#fff" }}>
              {l === "easy" ? "Easy board" : "Hard board"}
            </Text>
          </Pressable>
        ))}
      </View>
      <Leaderboard game="trivia" level={board} unit={(n) => `${n * (board === "hard" ? 30 : 10)} pts`} refreshKey={key} />
    </BoothShell>
  );
}

// ─── Skating Pond: Rink Run ─────────────────────────────────────────────────
// The grape skates up the rink. Tap left or right to switch lanes and dodge.
const OBST = ["🧒", "🚧", "⛸", "💑", "🩰", "🤡", "🐕"];
const SNACKS = ["🥨", "🍟"];
type Thing = { id: number; lane: number; y: number; e: string; snack: boolean };
export function RinkRun() {
  const { got, claim } = useEarn();
  const { width } = useWindowDimensions();
  const W = Math.min(width - 36, 524) - 36;
  const H = 360;
  const [lane, setLane] = useState(1);
  const [things, setThings] = useState<Thing[]>([]);
  const [score, setScore] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [over, setOver] = useState<{ score: number; pts: number | null } | null>(null);
  const [key, setKey] = useState(0);
  const st = useRef({ lane: 1, things: [] as Thing[], score: 0, id: 0, speed: 2.4, t: 0 });
  const laneX = (l: number) => (W / 3) * l + W / 6;

  const end = useCallback(
    async (s: number) => {
      setPlaying(false);
      const r = await submitScore("rink", "", s);
      setOver({ score: s, pts: r?.points_earned ?? null });
      if (s >= 300) await claim("rink");
      setKey((k) => k + 1);
    },
    [claim]
  );

  useEffect(() => {
    if (!playing) return;
    const tick = setInterval(() => {
      const s = st.current;
      s.t++;
      s.speed = 2.4 + s.t / 260;
      s.score += 1;
      if (s.t % Math.max(16, 42 - Math.floor(s.t / 120)) === 0) {
        const snack = Math.random() < 0.18;
        s.things.push({ id: s.id++, lane: Math.floor(Math.random() * 3), y: -40, e: snack ? SNACKS[s.id % 2] : OBST[s.id % OBST.length], snack });
      }
      const next: Thing[] = [];
      for (const th of s.things) {
        const y = th.y + s.speed * 3;
        if (y > H - 90 && y < H - 40 && th.lane === s.lane) {
          if (th.snack) {
            s.score += 25;
            continue;
          }
          clearInterval(tick);
          void end(s.score);
          return;
        }
        if (y < H + 20) next.push({ ...th, y });
      }
      s.things = next;
      setThings(next);
      setScore(s.score);
    }, 33);
    return () => clearInterval(tick);
  }, [playing, end, H]);

  const start = useCallback(() => {
    st.current = { lane: 1, things: [], score: 0, id: 0, speed: 2.4, t: 0 };
    setLane(1);
    setThings([]);
    setScore(0);
    setOver(null);
    setPlaying(true);
  }, []);
  const move = useCallback((d: number) => {
    const l = Math.max(0, Math.min(2, st.current.lane + d));
    st.current.lane = l;
    setLane(l);
  }, []);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === "arrowleft" || key === "a") {
        event.preventDefault();
        if (playing) move(-1);
      } else if (key === "arrowright" || key === "d") {
        event.preventDefault();
        if (playing) move(1);
      } else if ((key === "enter" || key === " " || key === "spacebar") && !playing) {
        event.preventDefault();
        start();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [move, playing, start]);
  const tips = useMemo(() => "Dodge kids, cones, instructors, couples, ballerinas, costumes and twirling dogs. Grab pretzels and curly fries for +25!", []);
  return (
    <BoothShell booth="rink" line="Wheee! Help me skate past everyone. Score 300 for the Skate Star!">
      {got && <EarnedSticker slot="rink" />}
      <Card style={{ padding: 12 }}>
        <View className="flex-row items-center justify-between">
          <Kicker color={RED}>Score {score}</Kicker>
          {score >= 300 && <Text className="font-body text-xs font-extrabold" style={{ color: "#3F6B4C" }}>⭐ 300!</Text>}
        </View>
        <View style={{ marginTop: 8, width: W, height: H, borderRadius: 18, overflow: "hidden", backgroundColor: "#CFE6F2", alignSelf: "center" }}>
          {[1, 2].map((i) => (
            <View key={i} style={{ position: "absolute", left: (W / 3) * i - 1, top: 0, bottom: 0, width: 2, backgroundColor: "rgba(255,255,255,0.8)" }} />
          ))}
          {things.map((t) => (
            <Text key={t.id} style={{ position: "absolute", left: laneX(t.lane) - 18, top: t.y, fontSize: 32 }}>
              {t.e}
            </Text>
          ))}
          <View style={{ position: "absolute", left: laneX(lane) - 22, top: H - 92 }}>
            <WearingGrape size={44} />
            <Text style={{ position: "absolute", bottom: -6, left: 8, fontSize: 18 }}>⛸</Text>
          </View>
          {!playing && (
            <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(43,42,94,0.55)", alignItems: "center", justifyContent: "center", padding: 20 }}>
              <Text className="text-center font-body text-sm font-bold" style={{ color: "#fff" }}>
                {tips}
              </Text>
            </View>
          )}
        </View>
        {playing ? (
          <View className="mt-3 flex-row" style={{ gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Btn label="◀ Left" color={NAVY} onPress={() => move(-1)} />
            </View>
            <View style={{ flex: 1 }}>
              <Btn label="Right ▶" color={NAVY} onPress={() => move(1)} />
            </View>
          </View>
        ) : (
          <View style={{ marginTop: 12 }}>
            <Btn label={over ? "Skate again" : "Start skating"} onPress={start} />
          </View>
        )}
        <Text className="mt-2 text-center font-body text-xs font-bold" style={{ color: SUB }}>
          Keyboard: ← / A to move left · → / D to move right · Enter or Space to start
        </Text>
      </Card>
      {over && <ResultCard title={`You scored ${over.score}!`} pointsEarned={over.pts} onAgain={start} />}
      <Leaderboard game="rink" unit={(n) => `${n}`} refreshKey={key} />
    </BoothShell>
  );
}
