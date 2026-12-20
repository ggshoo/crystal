import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, Text, useWindowDimensions, View } from "react-native";

import { BoothShell, EarnedSticker, useEarn } from "@/components/party/BoothShell";
import { PlayFee, usePoints } from "@/components/party/PlayFee";
import { Body, Btn, Card, GOLD, Info, INK, Kicker, NAVY, RED, SUB } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";
import { PARTY_ECONOMY } from "@/lib/partyEconomy";
import { loadParty, startGame, startTrivia, type Game, leaderboard, type LeaderRow, submitScore } from "@/lib/party";
import { type TriviaQuestion } from "@/lib/partyTriviaBank";
import { dealTrivia, TRIVIA_PER_GAME } from "@/lib/triviaDeck";
import { useAuthStore } from "@/store/useAuthStore";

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

export function ResultCard({ title, sub, pointsEarned, onAgain }: { title: string; sub?: string; pointsEarned: number | null; onAgain: () => void }) {
  return (
    <Card style={{ alignItems: "center" }}>
      <Text className="font-display text-2xl" style={{ color: INK }}>
        {title}
      </Text>
      {!!sub && <Body center style={{ marginTop: 4 }}>{sub}</Body>}
      {pointsEarned !== null && (
        <Text className="mt-2 font-body text-base font-extrabold" style={{ color: "#3F6B4C" }}>
          ⭐ +{pointsEarned} points earned
        </Text>
      )}
      <View style={{ marginTop: 12, alignSelf: "stretch" }}>
        <Btn label="Play again" color={NAVY} onPress={onAgain} />
      </View>
    </Card>
  );
}

// Vermont Raclette lives in Raclette.tsx (2026-12-17); it replaced the cheese melt.

// ─── Toy Workshop: daily grape-color matching ────────────────────────────────
// Each party day adds pairs: 8, then 10, then 12 on the final day. Every day
// has the same 60-second clock (2026-12-20).
// All 12 colors are clearly different from each other (each pair at least 30
// apart in CIE Lab). The old final-day deck had two dark blues only 6 apart,
// so four grapes looked the same but only matched in their own pairs.
const MATCH_COLORS = ["#D7263D", "#F28C28", "#F7D038", "#2E8B57", "#7EC8F0", "#2B3A8C", "#8E44C9", "#F8B4CC", "#8B5A2B", "#E040A0", "#20B2AA", "#9ACD32"] as const;
const MATCH_SECONDS = PARTY_ECONOMY.matchSeconds;
const MATCH_DAYS = [
  { day: 1, pairs: MATCH_COLORS.slice(0, 8), seconds: MATCH_SECONDS },
  { day: 2, pairs: MATCH_COLORS.slice(0, 10), seconds: MATCH_SECONDS },
  { day: 3, pairs: MATCH_COLORS.slice(0, 12), seconds: MATCH_SECONDS },
] as const;
/** Points for a finished match (migration 034): 20, plus 1 for every 2 seconds left. */
export const matchPoints = (secs: number) => PARTY_ECONOMY.matchFinish + Math.floor(Math.max(0, MATCH_SECONDS - secs) / 2);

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
  const { points, setPoints, refresh } = usePoints();
  const paying = useRef(false);
  const { width } = useWindowDimensions();
  const size = Math.min(78, (Math.min(width, 560) - 36 - 36 - 30) / 4);

  useEffect(() => {
    void loadParty().then((state) => setPartyDay(state?.day ?? 1));
  }, []);

  const start = async () => {
    // 10 points to play (2026-12-19).
    if (paying.current) return;
    paying.current = true;
    const paid = await startGame("match");
    paying.current = false;
    if (typeof paid === "string") return refresh();
    setPoints(paid);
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
        if (r) setPoints(r.points_total);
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
          Finish: {PARTY_ECONOMY.matchFinish} points, +1 for every 2 seconds left.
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
            <Btn label={`${result ? "Play again" : "Start"} · ${PARTY_ECONOMY.gameEntry} points`} onPress={() => void start()} />
            <PlayFee points={points} />
          </View>
        )}
      </Card>
      {result && <ResultCard title={result.win ? `Done in ${result.secs} seconds!` : "Time's up!"} sub={!result.win ? "No points this time. Try again!" : result.pts !== null && result.pts < matchPoints(result.secs) ? `You reached today's ${PARTY_ECONOMY.dailyGameCap}-point game limit.` : `${PARTY_ECONOMY.matchFinish} for finishing + ${matchPoints(result.secs) - PARTY_ECONOMY.matchFinish} for ${Math.max(0, MATCH_SECONDS - result.secs)} seconds left`} pointsEarned={result.pts} onAgain={() => void start()} />}
      <Leaderboard game="match" unit={(n) => `${n}s`} refreshKey={key} />
    </BoothShell>
  );
}

// ─── Trivia Tent: Easy (5 points, 20 s) or Hard (10 points, 12 s) ──────────
export function TriviaTent() {
  const { got, claim } = useEarn();
  const uid = useAuthStore((st) => st.user?.id);
  const [level, setLevel] = useState<"easy" | "hard" | null>(null);
  const [q, setQ] = useState(0);
  const [right, setRight] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [left, setLeft] = useState(20);
  const [done, setDone] = useState<{ right: number; pts: number | null } | null>(null);
  const [key, setKey] = useState(0);
  const [board, setBoard] = useState<"easy" | "hard">("easy");
  const [qs, setQs] = useState<TriviaQuestion[]>([]);
  const { points, setPoints, refresh } = usePoints();
  const secs = level === "hard" ? 12 : 20;

  const finish = useCallback(
    async (n: number, lv: "easy" | "hard") => {
      const r = await submitScore("trivia", lv, n);
      setDone({ right: n, pts: r?.points_earned ?? null });
      if (r) setPoints(r.points_total);
      if (n >= 5) await claim("trivia");
      setBoard(lv);
      setKey((k) => k + 1);
    },
    [claim, setPoints]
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
        refresh();
        return;
      }
      setPoints(r);
      // 10 questions you haven't seen yet, answers shuffled (2026-12-19).
      void dealTrivia(uid ?? "guest", lv).then((list) => {
        setQs(list);
        setLevel(lv);
        setQ(0);
        setRight(0);
        setPicked(null);
        setDone(null);
        setLeft(lv === "hard" ? 12 : 20);
      });
    });
  };
  const cur = qs[q];
  return (
    <BoothShell booth="trivia" line={`Step right up! Each game costs ${PARTY_ECONOMY.triviaEntry} points. Choose a level and try a fresh random set of Christmas questions.`}>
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
            <Btn label={`Easy · ${PARTY_ECONOMY.triviaEntry} point entry · 20 seconds`} color="#4E7E5C" onPress={() => begin("easy")} />
            <Btn label={`Hard · ${PARTY_ECONOMY.triviaEntry} point entry · 12 seconds`} color={RED} onPress={() => begin("hard")} />
          </View>
          <PlayFee points={points} />
          <Body style={{ marginTop: 8, fontSize: 13, color: SUB }}>Each game is {TRIVIA_PER_GAME} questions, picked from 50 per level. You won't get a repeat until you've seen all 50. Get 5 right at either level for the Trivia Star sticker. All market games share a {PARTY_ECONOMY.dailyGameCap}-point rolling 24-hour cap.</Body>
        </Card>
      )}
      {!level && (
        <Card>
          <Kicker color={RED}>What you can earn</Kicker>
          <View className="mt-3 flex-row" style={{ gap: 8 }}>
            <View className="flex-1 rounded-2xl px-3 py-3" style={{ backgroundColor: "#E5F0E6" }}>
              <Text className="font-body text-sm font-extrabold" style={{ color: "#3F6B4C" }}>Easy</Text>
              <Text className="mt-1 font-body text-xs font-bold" style={{ color: INK }}>+{PARTY_ECONOMY.triviaEasyPerAnswer} points per correct answer</Text>
            </View>
            <View className="flex-1 rounded-2xl px-3 py-3" style={{ backgroundColor: "#F8E1DE" }}>
              <Text className="font-body text-sm font-extrabold" style={{ color: RED }}>Hard</Text>
              <Text className="mt-1 font-body text-xs font-bold" style={{ color: INK }}>+{PARTY_ECONOMY.triviaHardPerAnswer} points per correct answer</Text>
            </View>
          </View>
          <Body style={{ marginTop: 10, fontSize: 13, color: SUB }}>Answer 5 questions correctly at either level to earn the Trivia Star sticker.</Body>
        </Card>
      )}
      {done && <ResultCard title={done.right < 0 ? `You need ${PARTY_ECONOMY.triviaEntry} points to play` : `${done.right} of ${qs.length} right!`} pointsEarned={done.pts} onAgain={() => setDone(null)} />}
      <View className="flex-row justify-center" style={{ gap: 8 }}>
        {(["easy", "hard"] as const).map((l) => (
          <Pressable key={l} onPress={() => setBoard(l)} className="rounded-full px-4 py-1.5" style={{ backgroundColor: board === l ? GOLD : "rgba(255,255,255,0.14)" }}>
            <Text className="font-body text-xs font-bold" style={{ color: board === l ? INK : "#fff" }}>
              {l === "easy" ? "Easy board" : "Hard board"}
            </Text>
          </Pressable>
        ))}
      </View>
      <Leaderboard game="trivia" level={board} unit={(n) => `${n * (board === "hard" ? PARTY_ECONOMY.triviaHardPerAnswer : PARTY_ECONOMY.triviaEasyPerAnswer)} pts`} refreshKey={key} />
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
  const { points, setPoints, refresh } = usePoints();
  const paying = useRef(false);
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
      if (r) setPoints(r.points_total);
      if (s >= 300) await claim("rink");
      setKey((k) => k + 1);
    },
    [claim, setPoints]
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

  const start = useCallback(async () => {
    // 10 points to play (2026-12-19).
    if (paying.current) return;
    paying.current = true;
    const paid = await startGame("rink");
    paying.current = false;
    if (typeof paid === "string") return refresh();
    setPoints(paid);
    st.current = { lane: 1, things: [], score: 0, id: 0, speed: 2.4, t: 0 };
    setLane(1);
    setThings([]);
    setScore(0);
    setOver(null);
    setPlaying(true);
  }, [refresh, setPoints]);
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
        void start();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [move, playing, start]);
  const tips = useMemo(() => "Dodge everyone on the ice. Grab 🥨 and 🍟 for +25.", []);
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
            <Btn label={`${over ? "Skate again" : "Start skating"} · ${PARTY_ECONOMY.gameEntry} points`} onPress={() => void start()} />
            <PlayFee points={points} />
          </View>
        )}
        {Platform.OS === "web" && (
          <Info label="Keyboard" style={{ marginTop: 8, alignSelf: "center" }}>
            ← or A moves left, → or D moves right. Enter or Space starts.
          </Info>
        )}
      </Card>
      {over && <ResultCard title={`You scored ${over.score}!`} pointsEarned={over.pts} onAgain={() => void start()} />}
      <Leaderboard game="rink" unit={(n) => `${n}`} refreshKey={key} />
    </BoothShell>
  );
}
