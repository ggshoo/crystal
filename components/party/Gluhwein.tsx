import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, Text, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { PlayFee, usePoints } from "@/components/party/PlayFee";
import { loadParty } from "@/lib/party";
import { Body, Bubble, Btn, Card, Host, INK, RED, SUB } from "@/components/party/ui";
import {
  type Fault,
  GLUH_AMOUNTS,
  GLUH_ITEMS,
  GLUHWEIN_COST,
  GLUHWEIN_SECONDS,
  GLUHWEIN_WIN,
  gluhItem,
  type GluhLevel,
  type GluhBoard,
  gluhweinBoard,
  gluhweinPassed,
  GLUH_LEVEL3_DAY,
  GLUH_STEPS,
  managerLine,
  startGluhwein,
  tasteGluhwein,
} from "@/lib/gluhwein";

/**
 * Crystal — the Glühwein Station recipe game (2026-12-20, migration 035).
 * The manager wants an apprentice. 5 points a try, 1 minute to fill the pot,
 * then the manager tastes it. Right recipe: +30 points (once per level) and
 * the next level. Wrong: the manager says why, the pot flashes red, and you
 * can try again. Advanced (migration 037) opens after Easy: the same 7
 * ingredients, pick the right amount of each.
 */

const POT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 130"><g stroke="#2A1E30" stroke-width="3.5" stroke-linejoin="round"><path d="M14 40 q-12 0 -12 12 M186 40 q12 0 12 12" fill="none" stroke-width="6"/><path d="M20 34 h160 v50 q0 40 -40 40 h-80 q-40 0 -40 -40 z" fill="#C8834A"/><ellipse cx="100" cy="34" rx="82" ry="14" fill="#5A3420"/><ellipse cx="100" cy="36" rx="74" ry="10" fill="LIQUID"/></g><path d="M40 60 q0 30 20 46" stroke="#E8B07A" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/></svg>`;

const MUG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><g stroke="#2A1E30" stroke-width="2.5" stroke-linejoin="round"><path d="M6 8 h22 v20 a6 6 0 0 1 -6 6 h-10 a6 6 0 0 1 -6 -6 z" fill="#8E5CB8"/><path d="M28 13 a6 6 0 0 1 0 12" fill="none"/><ellipse cx="17" cy="9" rx="10" ry="2.5" fill="#7A2230" stroke-width="1.5"/></g></svg>`;

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

type Phase = "idle" | "playing" | "tasting" | "said";

/** onPlaying tells the booth a round is on, so the pot gets the whole screen. */
/** The two levels: their own color, name and what's different (2026-12-26). */
const LEVELS: { id: GluhLevel; n: number; name: string; what: string; color: string; tint: string }[] = [
  { id: "easy", n: 1, name: "The apprentice test", what: `Put the right ingredients in the pot. Win ${GLUHWEIN_WIN} points and the job.`, color: RED, tint: "rgba(180,69,58,0.08)" },
  { id: "advanced", n: 2, name: "The master's test", what: `Pick the right amount of each ingredient. Win ${GLUHWEIN_WIN} more points.`, color: "#5B3F8C", tint: "rgba(91,63,140,0.09)" },
  // Level 3 (2026-12-27, migration 064): opens on market day 3.
  { id: "expert", n: 3, name: "The old maker's secret", what: `Heat it, steep it and serve it the old way. Win ${GLUHWEIN_WIN} more points.`, color: "#1F6E78", tint: "rgba(31,110,120,0.09)" },
];

export function GluhweinGame({ onPlaying }: { onPlaying?: (v: boolean) => void }) {
  const { points, setPoints, refresh } = usePoints();
  const [passed, setPassed] = useState<GluhLevel[] | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [pot, setPot] = useState<string[]>([]);
  const [left, setLeft] = useState(GLUHWEIN_SECONDS);
  const [hover, setHover] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; faults: Fault[]; pts: number; level: GluhLevel } | null>(null);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const picksRef = useRef<Record<string, string>>({});
  const [choiceOrder, setChoiceOrder] = useState(() => GLUH_AMOUNTS.map((a) => ({ id: a.id, choices: shuffle(a.choices) })));
  const [err, setErr] = useState<string | null>(null);
  const [order, setOrder] = useState(() => shuffle(GLUH_ITEMS.map((i) => i.id)));
  const busy = useRef(false);
  const potRef = useRef<string[]>([]);
  const flash = useRef(new Animated.Value(0)).current;
  const sip = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    void gluhweinPassed().then(setPassed);
  }, []);
  // Who passed each test (2026-12-27). Fetched again after each pass.
  const [board, setBoard] = useState<GluhBoard | null>(null);
  useEffect(() => {
    void gluhweinBoard().then(setBoard);
  }, [passed]);
  useEffect(() => {
    onPlaying?.(phase === "playing" || phase === "tasting");
  }, [phase, onPlaying]);
  const level: GluhLevel = !passed?.includes("easy") ? "easy" : !passed?.includes("advanced") ? "advanced" : "expert";
  const done = !!passed?.includes("expert");
  // Level 3 waits for market day 3 (2026-12-27).
  const [day, setDay] = useState<number | null>(null);
  useEffect(() => {
    void loadParty().then((st) => setDay(st?.day ?? null));
  }, []);
  const level3Locked = level === "expert" && (day === null || day < GLUH_LEVEL3_DAY);
  const [stepOrder, setStepOrder] = useState(() => GLUH_STEPS.map((x) => ({ ...x, choices: shuffle(x.choices) })));
  const lv = LEVELS.find((L) => L.id === level)!;
  // The level being played or just tasted.
  const [playing, setPlaying] = useState<GluhLevel>("easy");

  // The 1 minute clock. At 0 the manager tastes whatever is in the pot.
  useEffect(() => {
    if (phase !== "playing") return;
    const end = Date.now() + GLUHWEIN_SECONDS * 1000;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        clearInterval(t);
        void taste();
      }
    }, 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = async () => {
    if (busy.current) return;
    busy.current = true;
    setErr(null);
    const paid = await startGluhwein(level);
    busy.current = false;
    if (typeof paid === "string") {
      setErr(paid.includes("not enough") ? null : "That didn't work. Try again.");
      return refresh();
    }
    setPoints(paid);
    potRef.current = [];
    setPot([]);
    picksRef.current = {};
    setPicks({});
    setChoiceOrder(shuffle(GLUH_AMOUNTS).map((a) => ({ id: a.id, choices: shuffle(a.choices) })));
    setStepOrder(GLUH_STEPS.map((x) => ({ ...x, choices: shuffle(x.choices) })));
    setPlaying(level);
    setResult(null);
    setOrder(shuffle(GLUH_ITEMS.map((i) => i.id)));
    setLeft(GLUHWEIN_SECONDS);
    setPhase("playing");
  };

  const pickAmount = (id: string, amount: string) => {
    if (phase !== "playing") return;
    const next = { ...picksRef.current, [id]: amount };
    picksRef.current = next;
    setPicks(next);
    potRef.current = Object.keys(next);
    setPot(Object.keys(next));
  };

  const toggle = (id: string) => {
    if (phase !== "playing" || playing !== "easy") return;
    const next = potRef.current.includes(id) ? potRef.current.filter((x) => x !== id) : [...potRef.current, id];
    potRef.current = next;
    setPot(next);
  };

  const taste = async () => {
    if (busy.current) return;
    busy.current = true;
    setHover(null);
    setPhase("tasting");
    sip.setValue(0);
    // The manager lifts the mug and takes a sip while the server checks.
    const drink = new Promise<void>((done) =>
      Animated.sequence([
        Animated.timing(sip, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.delay(500),
        Animated.timing(sip, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]).start(() => done()),
    );
    const sent = playing !== "easy" ? Object.entries(picksRef.current).map(([k, v]) => `${k}=${v}`) : potRef.current;
    const [r] = await Promise.all([tasteGluhwein(sent), drink]);
    busy.current = false;
    if (typeof r === "string") {
      setErr("The manager couldn't taste that. Try again.");
      setPhase("idle");
      return refresh();
    }
    setPoints(r.points_total);
    setResult({ ok: r.ok, faults: r.faults, pts: r.points_earned, level: playing });
    setPhase("said");
    if (r.ok) setPassed((p) => [...(p ?? []), playing]);
    else {
      flash.setValue(1);
      Animated.timing(flash, { toValue: 0, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    }
  };

  const liquid = pot.includes("red-wine") || pot.includes("cabernet") ? "#7A2230" : pot.length ? "#9C7A5A" : "#3A2A24";
  const potXml = useMemo(() => POT.replace("LIQUID", liquid), [liquid]);
  const shown = hover ? gluhItem(hover) : null;

  return (
    <Card style={{ overflow: "hidden" }}>
      {/* The two levels, always shown, so it's clear which one you're on
          and how they differ (2026-12-26, Gigi). */}
      {passed !== null && (
        <View style={{ gap: 6 }}>
          {LEVELS.map((L) => {
            const cleared = !!passed?.includes(L.id);
            const now = phase === "idle" || phase === "said" ? !done && level === L.id && !(phase === "said" && result?.ok && result.level === L.id) : playing === L.id;
            return (
              <View
                key={L.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  borderRadius: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderWidth: 2,
                  borderColor: now ? L.color : "transparent",
                  backgroundColor: now ? L.tint : "rgba(0,0,0,0.03)",
                  opacity: now || cleared ? 1 : 0.6,
                }}
              >
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: cleared ? "#3F6B4C" : L.color, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: "#fff", fontWeight: "800", fontSize: 14 }}>{cleared ? "✓" : L.n}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text className="font-body font-bold" style={{ color: now ? L.color : INK, fontSize: 15 }}>
                    Level {L.n}: {L.name}
                    {now && phase === "playing" ? " · now playing" : ""}
                  </Text>
                  <Text className="font-body" style={{ color: SUB, fontSize: 13 }}>
                    {L.what}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* The pot, with the manager beside it. */}
      <View style={{ marginTop: 12, alignItems: "center" }}>
        {phase === "playing" && (
          <View style={{ alignSelf: "stretch", marginBottom: 8 }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: "#EFE6D6", overflow: "hidden" }}>
              <View style={{ width: `${(left / GLUHWEIN_SECONDS) * 100}%`, height: 8, backgroundColor: left > 15 ? "#4E7E5C" : RED }} />
            </View>
            <Text className="mt-1 text-center font-body font-bold" style={{ color: left > 15 ? INK : RED, fontSize: 24 }}>
              {left} seconds
            </Text>
          </View>
        )}
        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "center" }}>
          <View style={{ width: 200, height: 130 }}>
            <SvgXml xml={potXml} width={200} height={130} />
            {/* What's in the pot. Tap one to take it out. */}
            <View style={{ position: "absolute", left: 30, right: 30, top: 4, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 2 }}>
              {pot.map((id) => (
                <Pressable key={id} onPress={() => toggle(id)} accessibilityLabel={`Take out ${gluhItem(id)?.label}`}>
                  <SvgXml xml={gluhItem(id)!.svg} width={24} height={24} />
                </Pressable>
              ))}
            </View>
          </View>
          {(phase === "tasting" || phase === "said") && (
            <View style={{ marginLeft: -6, alignItems: "center" }}>
              <Host booth="gluhwein" size={92} />
              <Animated.View
                style={{
                  position: "absolute",
                  left: 2,
                  bottom: 18,
                  transform: [
                    { translateY: sip.interpolate({ inputRange: [0, 1], outputRange: [0, -30] }) },
                    { translateX: sip.interpolate({ inputRange: [0, 1], outputRange: [0, 18] }) },
                    { rotate: sip.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-35deg"] }) },
                  ],
                }}
              >
                <SvgXml xml={MUG} width={30} height={30} />
              </Animated.View>
            </View>
          )}
        </View>
        {phase === "tasting" && <Text className="mt-1 font-body text-[19px] font-bold" style={{ color: SUB }}>Sip…</Text>}
        {phase === "said" && result && (
          <View style={{ marginTop: 8, alignSelf: "stretch" }}>
            {/* A clear verdict first, so nobody wonders if they won (2026-12-26). */}
            <Text className="mb-2 text-center font-display font-bold" style={{ fontSize: 26, lineHeight: 31, color: result.ok ? "#3F6B4C" : RED }}>
              {result.ok ? (result.level === "expert" ? "You know the old maker's secret!" : result.level === "advanced" ? "You passed the master's test!" : "You're hired!") : "Not quite yet"}
            </Text>
            <Bubble>{managerLine(result.ok, result.faults, result.level)}</Bubble>
            {!result.ok && (
              <Text className="mt-2 text-center font-body text-[15px]" style={{ color: SUB }}>
                Change what's in the pot and try again.
              </Text>
            )}
            {result.ok && (
              <Text className="mt-2 text-center font-body text-[21px] font-bold" style={{ color: "#3F6B4C" }}>
                +{result.pts} points
              </Text>
            )}
          </View>
        )}
      </View>

      {/* Advanced: the right ingredients, pick an amount for each. */}
      {phase === "playing" && playing === "advanced" && (
        <>
          <View style={{ marginTop: 12, backgroundColor: "#A8764E", borderRadius: 16, borderWidth: 2.5, borderColor: INK, padding: 8, gap: 6 }}>
            {choiceOrder.map((a) => (
              <View key={a.id} style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(255,243,221,0.7)", borderRadius: 12, padding: 4 }}>
                <SvgXml xml={gluhItem(a.id)!.svg} width={36} height={36} />
                <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
                  {a.choices.map((c) => {
                    const on = picks[a.id] === c.id;
                    return (
                      <Pressable
                        key={c.id}
                        onPress={() => pickAmount(a.id, c.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: on ? RED : "#fff", borderWidth: 1.5, borderColor: on ? RED : "#E2D7C4" }}
                      >
                        <Text className="font-body text-[16px] font-bold" style={{ color: on ? "#fff" : INK }}>
                          {c.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
          <View style={{ marginTop: 12 }}>
            <Btn
              label={Object.keys(picks).length < GLUH_AMOUNTS.length ? `Taste (${Object.keys(picks).length}/${GLUH_AMOUNTS.length})` : "Taste"}
              disabled={Object.keys(picks).length < GLUH_AMOUNTS.length}
              color={LEVELS[1].color}
              onPress={() => void taste()}
            />
          </View>
        </>
      )}

      {/* Level 3: how to heat, steep and serve it (2026-12-27). */}
      {phase === "playing" && playing === "expert" && (
        <>
          <View style={{ marginTop: 12, backgroundColor: "#A8764E", borderRadius: 16, borderWidth: 2.5, borderColor: INK, padding: 8, gap: 6 }}>
            {stepOrder.map((st) => (
              <View key={st.id} style={{ backgroundColor: "rgba(255,243,221,0.75)", borderRadius: 12, padding: 6, gap: 4 }}>
                <Text className="font-body font-bold" style={{ color: INK, fontSize: 16 }}>
                  {st.icon} {st.title}
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
                  {st.choices.map((c) => {
                    const on = picks[st.id] === c.id;
                    return (
                      <Pressable
                        key={c.id}
                        onPress={() => pickAmount(st.id, c.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: on ? LEVELS[2].color : "#fff", borderWidth: 1.5, borderColor: on ? LEVELS[2].color : "#E2D7C4" }}
                      >
                        <Text className="font-body text-[16px] font-bold" style={{ color: on ? "#fff" : INK }}>
                          {c.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
          <View style={{ marginTop: 12 }}>
            <Btn
              label={Object.keys(picks).length < GLUH_STEPS.length ? `Taste (${Object.keys(picks).length}/${GLUH_STEPS.length})` : "Taste"}
              disabled={Object.keys(picks).length < GLUH_STEPS.length}
              color={LEVELS[2].color}
              onPress={() => void taste()}
            />
          </View>
        </>
      )}

      {/* The table. */}
      {phase === "playing" && playing === "easy" && (
        <>
          <View style={{ marginTop: 12, minHeight: 26 }}>
            {shown && (
              <Text className="text-center font-body text-[19px] font-bold" style={{ color: INK }}>
                {shown.label}
              </Text>
            )}
          </View>
          <View style={{ marginTop: 4, backgroundColor: "#A8764E", borderRadius: 16, borderWidth: 2.5, borderColor: INK, padding: 8, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
            {order.map((id) => {
              const it = gluhItem(id)!;
              const inPot = pot.includes(id);
              return (
                <Pressable
                  key={id}
                  onPress={() => toggle(id)}
                  onLongPress={() => setHover(id)}
                  onPressOut={() => Platform.OS !== "web" && setHover(null)}
                  onHoverIn={() => setHover(id)}
                  onHoverOut={() => setHover((h) => (h === id ? null : h))}
                  accessibilityRole="button"
                  accessibilityLabel={it.label}
                  style={{ width: 66, height: 66, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: hover === id ? "#FFF3DD" : "rgba(255,243,221,0.55)", opacity: inPot ? 0.3 : 1 }}
                >
                  <SvgXml xml={it.svg} width={54} height={54} />
                </Pressable>
              );
            })}
          </View>
          <View style={{ marginTop: 12 }}>
            <Btn label="Taste" disabled={!pot.length} color={LEVELS[0].color} onPress={() => void taste()} />
          </View>
        </>
      )}

      {(phase === "idle" || phase === "said") && (
        <View style={{ marginTop: 12 }}>
          {done ? (
            <Text className="text-center font-display text-[23px] font-bold" style={{ color: INK }}>
              You know all of the old maker's secrets!
            </Text>
          ) : passed === null ? null : level3Locked ? (
            <Text className="text-center font-body text-[17px] font-bold" style={{ color: LEVELS[2].color }}>
              {day !== null && day < GLUH_LEVEL3_DAY ? "Level 3 opens tomorrow. Come back to learn the old maker's secret!" : " "}
            </Text>
          ) : (
            <>
              <Btn
                label={phase === "said" && !result?.ok ? `Try Level ${lv.n} again for ${GLUHWEIN_COST} points` : `Play Level ${lv.n} for ${GLUHWEIN_COST} points`}
                color={lv.color}
                onPress={() => void start()}
              />
              <PlayFee points={points} cost={GLUHWEIN_COST} />
            </>
          )}
          {!!err && <Body center style={{ marginTop: 6, color: RED }}>{err}</Body>}
        </View>
      )}

      {(phase === "idle" || phase === "said") && board && <PassedBoard board={board} />}

      {/* A wrong recipe flashes red. */}
      <Animated.View
        pointerEvents="none"
        style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "#D8342A", opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.45] }) }}
      />
    </Card>
  );
}

/** Who passed each test, oldest first (2026-12-27, Gigi). */
function PassedBoard({ board }: { board: GluhBoard }) {
  const lists: [(typeof LEVELS)[number], GluhBoard["apprentices"]][] = [
    [LEVELS[0], board.apprentices],
    [LEVELS[1], board.masters],
    [LEVELS[2], board.secret ?? []],
  ];
  return (
    <View style={{ marginTop: 18, gap: 10 }}>
      <Text className="text-center font-display font-bold" style={{ fontSize: 22, color: INK }}>
        Who passed
      </Text>
      {lists.map(([L, rows]) => (
        <View key={L.id} style={{ borderRadius: 14, borderWidth: 2, borderColor: L.color, backgroundColor: L.tint, padding: 10 }}>
          <Text className="font-body font-bold" style={{ fontSize: 16, color: L.color }}>
            Level {L.n}: {L.id === "easy" ? "Apprentices" : L.id === "advanced" ? "Masters" : "Keepers of the secret"} ({rows.length})
          </Text>
          {rows.length === 0 ? (
            <Text className="mt-1 font-body" style={{ fontSize: 16, color: SUB }}>
              No one yet. Be the first!
            </Text>
          ) : (
            rows.map((r, i) => (
              <View key={i} className="flex-row items-center justify-between" style={{ minHeight: 30, gap: 8 }}>
                <Text className="font-body" numberOfLines={1} style={{ flex: 1, fontSize: 17, color: INK, fontWeight: r.mine ? "700" : "400" }}>
                  {i + 1}. {r.mine ? `${r.first_name} (you)` : r.first_name}
                </Text>
                <Text className="font-body" style={{ fontSize: 15, color: SUB }}>
                  {r.tries === 1 ? "first try" : `${r.tries} tries`}
                </Text>
              </View>
            ))
          )}
        </View>
      ))}
      {board.tried > 0 && (
        <Text className="text-center font-body" style={{ fontSize: 15, color: SUB }}>
          {board.tried} {board.tried === 1 ? "person has" : "people have"} tried so far.
        </Text>
      )}
    </View>
  );
}
