import { memo, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";

import { BoothShell, EarnedSticker, useEarn } from "@/components/party/BoothShell";
import { PlayFee, playLabel, usePoints } from "@/components/party/PlayFee";
import { Body, Btn, Card, INK, LinkBtn, NAVY, PartyScreen, RED, SUB } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";
import { PARTY_ECONOMY } from "@/lib/partyEconomy";
import { loadParty, startGame, startTrivia, type Game, leaderboard, type LeaderRow, submitScore } from "@/lib/party";
import { RINK_OBSTACLES, RINK_SNACKS } from "@/lib/rinkArt";
import { type TriviaQuestion } from "@/lib/partyTriviaBank";
import { dealTrivia, TRIVIA_PER_GAME, TRIVIA_STICKER_AT } from "@/lib/triviaDeck";
import { useAuthStore } from "@/store/useAuthStore";

/** Crystal — the party games and their leaderboards (2026-12-16). */

// ─── Leaderboard: everyone who played, first names only ─────────────────────
export function useBoard(game: Game, level: "" | "easy" | "hard" = "", refreshKey?: number) {
  const [rows, setRows] = useState<LeaderRow[] | null>(null);
  useEffect(() => {
    let live = true;
    void leaderboard(game, level).then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, [game, level, refreshKey]);
  return rows;
}

const ScoreRow = ({ label, value }: { label: string; value: string }) => (
  <View className="flex-row items-center justify-between" style={{ minHeight: 44, gap: 12 }}>
    <Text className="font-body" style={{ color: INK, fontSize: 21 }}>
      {label}
    </Text>
    <Text className="flex-1 text-right font-body font-bold" numberOfLines={1} style={{ color: INK, fontSize: 21 }}>
      {value}
    </Text>
  </View>
);

/** Two plain lines: your best, and who's on top. */
export function BestRows({ rows, unit, top }: { rows: LeaderRow[] | null; unit: (n: number) => string; top: string }) {
  const mine = rows?.find((r) => r.mine);
  const first = rows?.[0];
  return (
    <View>
      <ScoreRow label="Your best" value={rows === null ? "" : mine ? unit(mine.best) : "Not yet"} />
      <ScoreRow label={top} value={rows === null ? "" : first ? `${first.mine ? "You" : first.first_name}, ${unit(first.best)}` : "No one yet"} />
    </View>
  );
}

/** The full list, closed until you ask for it. */
export function AllScores({ rows, unit, children }: { rows: LeaderRow[] | null; unit: (n: number) => string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"everyone" | "friends">("everyone");
  const shown = (rows ?? []).filter((r) => tab === "everyone" || r.friend || r.mine);
  if (!open) return <LinkBtn label="All scores ›" onPress={() => setOpen(true)} />;
  return (
    <View>
      {children}
      <TextTabs value={tab} onChange={setTab} options={[["everyone", "Everyone"], ["friends", "Friends"]]} />
      {rows === null ? (
        <Body style={{ marginTop: 8, color: SUB }}>Loading…</Body>
      ) : shown.length === 0 ? (
        <Body style={{ marginTop: 8, color: SUB }}>No one yet. Be the first!</Body>
      ) : (
        shown.slice(0, 30).map((r, i) => (
          <View key={`${r.rank}-${i}`} className="mt-2 flex-row items-center" style={{ gap: 12, minHeight: 44 }}>
            <Text className="font-display font-bold" style={{ width: 28, fontSize: 20, color: r.rank <= 3 ? RED : SUB }}>
              {r.rank}
            </Text>
            <WearingGrape color={r.grape_color} sticker={r.grape_sticker} size={32} />
            <Text className="flex-1 font-body" numberOfLines={1} style={{ color: INK, fontSize: 19, fontWeight: r.mine ? "700" : "400" }}>
              {r.mine ? "You" : r.first_name}
            </Text>
            <Text className="font-body font-bold" style={{ color: INK, fontSize: 19 }}>
              {unit(r.best)}
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

/** A switch made of words: the one you're on is red. */
export function TextTabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <View className="flex-row justify-center" style={{ gap: 12 }}>
      {options.map(([k, label]) => (
        <Pressable key={k} onPress={() => onChange(k)} accessibilityRole="tab" accessibilityState={{ selected: value === k }} style={{ paddingVertical: 10, paddingHorizontal: 12 }}>
          <Text className="font-body" style={{ fontSize: 19, fontWeight: value === k ? "700" : "500", color: value === k ? RED : SUB }}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** How the last game went. The Play button under it starts the next one. */
/** expected: what the game would pay without the shared daily limit. When the
 *  points came in lower, say why (2026-12-26, Gigi: "+0 points makes no sense"). */
export function ResultCard({ title, sub, pointsEarned, expected }: { title: string; sub?: string; pointsEarned: number | null; expected?: number }) {
  const capped = pointsEarned !== null && !!expected && pointsEarned < expected;
  return (
    <Card style={{ alignItems: "center" }}>
      <Text accessibilityLiveRegion="polite" className="text-center font-display font-bold" style={{ color: INK, fontSize: 28, lineHeight: 34 }}>
        {title}
      </Text>
      {pointsEarned !== null && (
        <Text className="mt-1 text-center font-body font-bold" style={{ color: "#3F6B4C", fontSize: 21 }}>
          +{pointsEarned} points
        </Text>
      )}
      {!!sub && <Body center style={{ marginTop: 6, color: SUB }}>{sub}</Body>}
      {capped && (
        <Body center style={{ marginTop: 6, color: SUB }}>
          {pointsEarned === 0 ? "No more points here today. Try another booth!" : pointsEarned! * 2 >= expected! ? `Half points after ${PARTY_ECONOMY.fullPlaysPerDay} plays a day.` : `That's today's ${PARTY_ECONOMY.gameDailyMax} points here.`}
        </Body>
      )}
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

const MATCH_LEVEL_COLOR = ["#4E7E5C", "#C98A1E", "#B5443A"];
/** Which Toy Workshop level is on today, and how the three differ (2026-12-26, Gigi). */
function MatchLevels({ day, compact }: { day: number; compact?: boolean }) {
  const now = Math.min(Math.max(day, 1), MATCH_DAYS.length);
  if (compact)
    return (
      <Text className="font-body font-bold" style={{ color: MATCH_LEVEL_COLOR[now - 1], fontSize: 15 }}>
        Level {now} of {MATCH_DAYS.length} · {MATCH_DAYS[now - 1].pairs.length} pairs
      </Text>
    );
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {MATCH_DAYS.map((d, i) => {
          const on = d.day === now;
          return (
            <View
              key={d.day}
              style={{ flex: 1, alignItems: "center", borderRadius: 12, paddingVertical: 6, borderWidth: 2, borderColor: on ? MATCH_LEVEL_COLOR[i] : "transparent", backgroundColor: on ? "#fff" : "rgba(0,0,0,0.04)", opacity: on || d.day < now ? 1 : 0.55 }}
            >
              <Text className="font-body font-bold" style={{ color: on ? MATCH_LEVEL_COLOR[i] : INK, fontSize: 14 }}>
                {d.day < now ? "✓ " : ""}Level {d.day}
              </Text>
              <Text className="font-body" style={{ color: SUB, fontSize: 12 }}>
                {d.pairs.length} pairs
              </Text>
            </View>
          );
        })}
      </View>
      <Text className="mt-2 text-center font-body" style={{ color: SUB, fontSize: 13 }}>
        Today is Level {now}. Each day of the market adds more pairs; the clock stays at {MATCH_SECONDS} seconds.
      </Text>
    </View>
  );
}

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
  const rows = useBoard("match", "", key);
  // Cards as big as the screen allows, with every row in view.
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const lines = (config.pairs.length * 2) / 4;
  const size = Math.floor(Math.min((Math.min(width, 560) - 28 - 30) / 4, (height - insets.top - insets.bottom - 48 - 130) / lines - 10));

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
    <BoothShell booth="match" line="Match the pairs before time runs out." playing={playing}>
      {playing ? (
        <View className="items-center">
          <MatchLevels day={partyDay} compact />
          <Text className="font-display font-bold" style={{ color: left <= 10 ? RED : INK, fontSize: 28 }}>
            {left} seconds
          </Text>
          <View className="mt-3 flex-row flex-wrap justify-center" style={{ gap: 10, width: size * 4 + 31 }}>
            {cards.map((c, i) => {
              const up = c.done || open.includes(i);
              return (
                <Pressable key={i} onPress={() => tap(i)} style={{ width: size, height: size, borderRadius: 16, backgroundColor: up ? "#fff" : RED, borderWidth: 2, borderColor: c.done ? "#4E7E5C" : INK, alignItems: "center", justifyContent: "center", opacity: c.done ? 0.6 : 1 }}>
                  {up && c.color ? <WearingGrape color={c.color} size={size * 0.68} /> : <Text style={{ fontSize: size * 0.45, color: "#FFE9C7" }}>✦</Text>}
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <>
          {got && <EarnedSticker slot="match" />}
          {result && (
            <ResultCard
              title={result.win ? `Done in ${result.secs} seconds!` : "Time's up!"}
              sub={!result.win ? "No points this time." : undefined}
              expected={result.win ? matchPoints(result.secs) : undefined}
              pointsEarned={result.pts}
            />
          )}
          <MatchLevels day={partyDay} />
          <BestRows rows={rows} unit={(n) => `${n} seconds`} top="Fastest" />
          <View>
            <Btn label={`Play Level ${config.day}${result ? " again" : ""} for ${PARTY_ECONOMY.gameEntry} points`} color={MATCH_LEVEL_COLOR[config.day - 1]} onPress={() => void start()} />
            <PlayFee points={points} game="match" />
            <AllScores rows={rows} unit={(n) => `${n} seconds`} />
          </View>
        </>
      )}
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
  const [doneLevel, setDoneLevel] = useState<"easy" | "hard">("easy");
  const [key, setKey] = useState(0);
  const [board, setBoard] = useState<"easy" | "hard">("easy");
  const [qs, setQs] = useState<TriviaQuestion[]>([]);
  const rows = useBoard("trivia", board, key);
  const { points, setPoints, refresh } = usePoints();
  const secs = level === "hard" ? 12 : 20;

  const finish = useCallback(
    async (n: number, lv: "easy" | "hard") => {
      const r = await submitScore("trivia", lv, n);
      setDone({ right: n, pts: r?.points_earned ?? null });
      setDoneLevel(lv);
      if (r) setPoints(r.points_total);
      if (n >= TRIVIA_STICKER_AT) await claim("trivia");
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
  // While a game is on, the questions get the whole screen (2026-12-20).
  // Quit ends the game early and counts the right answers so far.
  if (level && cur) {
    return (
      <PartyScreen backLabel="Quit" back={() => { const lv = level; setLevel(null); void finish(right, lv); }}>
        <View style={{ flex: 1, justifyContent: "center" }}>
          <Card style={{ padding: 22 }}>
            <View className="flex-row items-center justify-between">
              <Text className="font-body" style={{ color: SUB, fontSize: 19 }}>
                <Text style={{ color: level === "hard" ? RED : "#4E7E5C", fontWeight: "800" }}>{level === "hard" ? "Hard" : "Easy"}</Text> · {q + 1} of {qs.length} · {right} right
              </Text>
              <Text className="font-body font-bold" style={{ color: left <= 5 ? RED : INK, fontSize: 21 }}>
                {left} seconds
              </Text>
            </View>
            <Text className="mt-4 font-display font-bold" style={{ color: INK, fontSize: 26, lineHeight: 33 }}>
              {cur[0]}
            </Text>
            <View style={{ marginTop: 20, gap: 12 }}>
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
                    className="justify-center px-5 py-3"
                    style={{ minHeight: 62, borderRadius: 20, backgroundColor: show && isRight ? "#E5F0E6" : show && picked === i ? "#F8E1DE" : "#fff", borderWidth: 2, borderColor: show && isRight ? "#4E7E5C" : show && picked === i ? RED : "#EFE6D6" }}
                  >
                    <Text className="font-body font-bold" style={{ color: INK, fontSize: 19, lineHeight: 25 }}>
                      {c}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        </View>
      </PartyScreen>
    );
  }
  return (
    <BoothShell booth="trivia" line={`Get ${TRIVIA_STICKER_AT} of ${TRIVIA_PER_GAME} right for the sticker.`}>
      {got && <EarnedSticker slot="trivia" />}
      {done && done.right >= 0 && (
        <ResultCard
          title={`${done.right} of ${qs.length} right${done.right >= TRIVIA_STICKER_AT ? "!" : ""}`}
          expected={done.right * (doneLevel === "hard" ? PARTY_ECONOMY.triviaHardPerAnswer : PARTY_ECONOMY.triviaEasyPerAnswer)}
          pointsEarned={done.pts}
        />
      )}
      <View>
        <View style={{ gap: 12 }}>
          {/* Easy vs Hard in the buttons themselves, few words (2026-12-26, Gigi). */}
          <Btn label={`Easy: ${PARTY_ECONOMY.triviaEasyPerAnswer} points each correct answer`} color="#4E7E5C" onPress={() => begin("easy")} />
          <Btn label={`Hard: ${PARTY_ECONOMY.triviaHardPerAnswer} points each correct answer`} color={RED} onPress={() => begin("hard")} />
          <Text className="text-center font-body" style={{ color: SUB, fontSize: 13 }}>
            Easy gives 20 seconds a question, Hard 12.
          </Text>
        </View>
        <PlayFee points={points} cost={PARTY_ECONOMY.triviaEntry} showCost game="trivia" />
        <AllScores rows={rows} unit={(n) => `${n} of ${TRIVIA_PER_GAME} right`}>
          <TextTabs value={board} onChange={setBoard} options={[["easy", "Easy"], ["hard", "Hard"]]} />
        </AllScores>
      </View>
    </BoothShell>
  );
}

// ─── Skating Pond: Rink Run ─────────────────────────────────────────────────
// The grape skates up the rink. Tap left or right to switch lanes and dodge.
type Thing = { id: number; lane: number; y: number; art: string; snack: boolean };
const RINK_ART = 54;
/** One drawing on the ice. Kept in memory so only its place changes each frame. */
const RinkArt = memo(function RinkArt({ xml }: { xml: string }) {
  return <SvgXml xml={xml} width={RINK_ART} height={RINK_ART} />;
});
export function RinkRun() {
  const { got, claim } = useEarn();
  const { points, setPoints, refresh } = usePoints();
  const paying = useRef(false);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const W = Math.min(width, 560) - 28;
  // The game runs on a rink 360 tall. It's drawn as tall as the screen allows,
  // so it plays the same on every phone.
  const H = 360;
  const tall = Math.max(H, Math.min(620, height - insets.top - insets.bottom - 48 - 180));
  const f = tall / H;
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
        s.things.push({ id: s.id++, lane: Math.floor(Math.random() * 3), y: -40, art: snack ? RINK_SNACKS[s.id % RINK_SNACKS.length] : RINK_OBSTACLES[s.id % RINK_OBSTACLES.length], snack });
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
  const rows = useBoard("rink", "", key);
  return (
    <BoothShell booth="rink" line="Score 300 for the sticker." playing={playing}>
      {playing ? (
        <View>
          <Text className="text-center font-display font-bold" style={{ color: score >= 300 ? "#3F6B4C" : INK, fontSize: 28 }}>
            {score}
          </Text>
          <View style={{ marginTop: 8, width: W, height: tall, borderRadius: 22, overflow: "hidden", backgroundColor: "#CFE6F2", alignSelf: "center" }}>
            {[1, 2].map((i) => (
              <View key={i} style={{ position: "absolute", left: (W / 3) * i - 1, top: 0, bottom: 0, width: 2, backgroundColor: "rgba(255,255,255,0.8)" }} />
            ))}
            {things.map((t) => (
              <View key={t.id} style={{ position: "absolute", left: laneX(t.lane) - RINK_ART / 2, top: t.y * f }}>
                <RinkArt xml={t.art} />
              </View>
            ))}
            <View style={{ position: "absolute", left: laneX(lane) - 28, top: (H - 92) * f }}>
              <WearingGrape size={56} outfit={["skates"]} />
            </View>
          </View>
          <View className="mt-3 flex-row" style={{ gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Btn label="Left" color={NAVY} onPress={() => move(-1)} />
            </View>
            <View style={{ flex: 1 }}>
              <Btn label="Right" color={NAVY} onPress={() => move(1)} />
            </View>
          </View>
        </View>
      ) : (
        <>
          {got && <EarnedSticker slot="rink" />}
          {over && <ResultCard title={`You scored ${over.score}!`} pointsEarned={over.pts} expected={Math.floor(Math.min(over.score, 1500) / 25)} />}
          <BestRows rows={rows} unit={(n) => `${n}`} top="Top skater" />
          <View>
            <Btn label={playLabel(!!over)} onPress={() => void start()} />
            <PlayFee points={points} game="rink" />
            <AllScores rows={rows} unit={(n) => `${n}`} />
          </View>
        </>
      )}
    </BoothShell>
  );
}
