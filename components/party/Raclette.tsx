import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, Text, View } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import { BoothShell, EarnedSticker, useEarn } from "@/components/party/BoothShell";
import { Leaderboard, ResultCard } from "@/components/party/Games";
import { PlayFee, usePoints } from "@/components/party/PlayFee";
import { Body, Btn, Card, INK, Kicker, RED, SUB } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";
import { type Grape, myGrape } from "@/lib/grape";
import { PARTY_ECONOMY } from "@/lib/partyEconomy";
import { startGame, submitScore } from "@/lib/party";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * Crystal — Raclette Rush, the game at the Vermont Raclette booth (2026-12-17),
 * in place of the cheese melt.
 * Fill as many orders as you can in one minute, in the spirit of Overcooked:
 * a kitchen seen from above, your grape chef runs to each station you tap,
 * and order tickets slide in with their own timers (a ticket that runs out
 * is missed). Three dishes:
 *   Raclette on potatoes:  potatoes, then raclette
 *   Raclette on baguette:  baguette, then raclette
 *   Raclette flammkuchen:  flatbread, cured meat and apple jam (either order),
 *                          then raclette
 * The base goes first and the raclette goes last. The wheel melts under the
 * heater, and you can only scrape it once it has melted again.
 * Scores go to the server as the "cheese" game (3 points an order, up to 60).
 *
 * Scoring (2026-12-19): each order served is worth 10 points; serving a plate
 * nobody ordered, or one that isn't finished, costs 10 points and flashes red.
 * The server gets the net orders (served minus wrong). The sticker needs 10
 * net orders in one run, which is 100 points.
 */

type Part = "potatoes" | "baguette" | "flatbread" | "meat" | "jam" | "raclette";
type Dish = "potatoes" | "baguette" | "flamm";

const DISH: Record<Dish, { name: string; parts: Part[] }> = {
  potatoes: { name: "Raclette on potatoes", parts: ["potatoes", "raclette"] },
  baguette: { name: "Raclette on baguette", parts: ["baguette", "raclette"] },
  flamm: { name: "Raclette flammkuchen", parts: ["flatbread", "meat", "jam", "raclette"] },
};
const PART: Record<Part, { label: string; icon: string }> = {
  potatoes: { label: "Potatoes", icon: "🥔" },
  baguette: { label: "Baguette", icon: "🥖" },
  flatbread: { label: "Flatbread", icon: "🫓" },
  meat: { label: "Cured meat", icon: "🥓" },
  jam: { label: "Apple jam", icon: "🍎" },
  raclette: { label: "Raclette", icon: "🧀" },
};
const BASES: Part[] = ["potatoes", "baguette", "flatbread"];
const SECONDS = 60;
const MELT_MS = 1300;

const pick = (): Dish => {
  const r = Math.random();
  return r < 0.38 ? "potatoes" : r < 0.72 ? "baguette" : "flamm";
};

type Ticket = { id: number; dish: Dish; born: number; life: number };
type Station = Part | "bin" | "serve";

// The kitchen, 3 by 3, seen from above (2026-12-17, in the spirit of Overcooked).
const GRID: Station[][] = [
  ["potatoes", "baguette", "flatbread"],
  ["meat", "jam", "raclette"],
  // The plate shows only at the top now (2026-12-19), so the hatch takes two cells.
  ["bin", "serve", "serve"],
];
const ORDER_PTS = 10;
const WRONG_PTS = 10;
const STICKER_ORDERS = 10;
const LIFE: Record<Dish, number> = { potatoes: 22000, baguette: 22000, flamm: 32000 };
const SPAWN_MS = 6500;
const MAX_TICKETS = 4;
const SHORT: Record<Dish, string> = { potatoes: "Potatoes", baguette: "Baguette", flamm: "Flammkuchen" };

export function Raclette() {
  const { got, claim } = useEarn();
  const me = useAuthStore((st) => st.user);
  const [look, setLook] = useState<Grape | null>(null);
  const [playing, setPlaying] = useState(false);
  const { points, setPoints, refresh } = usePoints();
  const paying = useRef(false);
  const [left, setLeft] = useState(SECONDS);
  const [served, setServed] = useState(0);
  const [missed, setMissed] = useState(0);
  const [wrong, setWrong] = useState(0);
  const wrongRef = useRef(0);
  const flash = useRef(new Animated.Value(0)).current;
  const [pop, setPop] = useState<{ text: string; good: boolean }>({ text: "+10", good: true });
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [now, setNow] = useState(Date.now());
  const [plate, setPlate] = useState<Part[]>([]);
  const [note, setNote] = useState<{ text: string; good: boolean } | null>(null);
  const [over, setOver] = useState<{ n: number; wrong: number; missed: number; pts: number | null } | null>(null);
  const [key, setKey] = useState(0);
  const [melted, setMelted] = useState(true);
  const [W, setW] = useState(300);
  // Where your grape stands (row, column). Arrow keys move it on the web (2026-12-19).
  const [at, setAt] = useState({ r: 2, c: 1 });
  const melt = useRef(new Animated.Value(1)).current;
  const chef = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const plus = useRef(new Animated.Value(0)).current;
  const servedRef = useRef(0);
  const missedRef = useRef(0);
  const nextId = useRef(1);
  const lastSpawn = useRef(0);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (me) void myGrape(me.id).then(setLook).catch(() => {});
  }, [me]);

  const gap = 8;
  const cell = (W - gap * 2) / 3;
  // The hatch spans the bottom row's last two cells.
  const spot = (r: number, c: number) =>
    r === 2 && c >= 1 ? { x: cell + gap + (cell * 2 + gap) / 2, y: r * (cell + gap) + cell / 2 } : { x: c * (cell + gap) + cell / 2, y: r * (cell + gap) + cell / 2 };
  const chefSize = cell * 0.42;

  // Before a round, the chef waits by the plate.
  useEffect(() => {
    if (!playing) {
      chef.setValue(spot(2, 1));
      setAt({ r: 2, c: 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, playing]);

  const newTicket = (t: number): Ticket => {
    const dish = pick();
    return { id: nextId.current++, dish, born: t, life: LIFE[dish] };
  };

  // The clock, the ticket timers and new orders.
  useEffect(() => {
    if (!playing) return;
    const tick = setInterval(() => {
      const t = Date.now();
      setNow(t);
      setTickets((ts) => {
        const alive = ts.filter((k) => t - k.born < k.life);
        const gone = ts.length - alive.length;
        if (gone) {
          missedRef.current += gone;
          setMissed(missedRef.current);
          say(gone === 1 ? "An order ran out of time" : `${gone} orders ran out of time`, false);
        }
        if ((alive.length < MAX_TICKETS && t - lastSpawn.current > SPAWN_MS) || alive.length === 0) {
          lastSpawn.current = t;
          return [...alive, newTicket(t)];
        }
        return alive;
      });
    }, 200);
    const clock = setInterval(() => setLeft((x) => x - 1), 1000);
    return () => {
      clearInterval(tick);
      clearInterval(clock);
    };
  }, [playing]);
  useEffect(() => {
    if (playing && left <= 0) void end();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, playing]);

  const say = (text: string, good: boolean) => {
    setNote({ text, good });
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(null), 1200);
  };

  const remelt = () => {
    setMelted(false);
    melt.setValue(0);
    Animated.timing(melt, { toValue: 1, duration: MELT_MS, easing: Easing.linear, useNativeDriver: false }).start(({ finished }) => finished && setMelted(true));
  };

  const start = async () => {
    // 10 points to play (2026-12-19).
    if (paying.current) return;
    paying.current = true;
    const paid = await startGame("cheese");
    paying.current = false;
    if (typeof paid === "string") return refresh();
    setPoints(paid);
    const t = Date.now();
    servedRef.current = 0;
    missedRef.current = 0;
    wrongRef.current = 0;
    setServed(0);
    setMissed(0);
    setWrong(0);
    lastSpawn.current = t;
    setTickets([newTicket(t), newTicket(t + 1)]);
    setNow(t);
    setPlate([]);
    setOver(null);
    setNote(null);
    setLeft(SECONDS);
    melt.setValue(1);
    setMelted(true);
    chef.setValue(spot(2, 1));
    setPlaying(true);
  };

  const end = async () => {
    setPlaying(false);
    setTickets([]);
    const n = servedRef.current;
    const net = Math.max(0, n - wrongRef.current);
    const r = await submitScore("cheese", "", net);
    setOver({ n, wrong: wrongRef.current, missed: missedRef.current, pts: r?.points_earned ?? null });
    if (r) setPoints(r.points_total);
    if (net >= STICKER_ORDERS) await claim("cheese");
    setKey((k) => k + 1);
  };

  const plateDish = (): Dish | null => {
    const set = [...plate].sort().join(",");
    return (Object.keys(DISH) as Dish[]).find((d) => [...DISH[d].parts].sort().join(",") === set) ?? null;
  };

  const act = (s: Station) => {
    if (s === "bin") {
      if (!plate.length) return say("The plate is already empty", false);
      setPlate([]);
      return say("Into the bin", false);
    }
    if (s === "serve") {
      if (!plate.length) return say("Nothing on the plate", false);
      const d = plateDish();
      const finished = !!d && plate.includes("raclette");
      const match = finished ? [...tickets].sort((x, y) => x.born - y.born).find((k) => k.dish === d) : undefined;
      if (!match) {
        // A wrong plate goes out: it costs points and the plate is gone (2026-12-19).
        wrongRef.current += 1;
        setWrong(wrongRef.current);
        setPlate([]);
        setPop({ text: `−${WRONG_PTS}`, good: false });
        plus.setValue(0);
        Animated.timing(plus, { toValue: 1, duration: 900, useNativeDriver: true }).start();
        flash.setValue(1);
        Animated.timing(flash, { toValue: 0, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
        return say(finished ? `−${WRONG_PTS} pts: nobody ordered that` : `−${WRONG_PTS} pts: that plate wasn't finished`, false);
      }
      setTickets((ts) => ts.filter((k) => k.id !== match.id));
      servedRef.current += 1;
      setServed(servedRef.current);
      setPlate([]);
      setPop({ text: `+${ORDER_PTS}`, good: true });
      plus.setValue(0);
      Animated.timing(plus, { toValue: 1, duration: 700, useNativeDriver: true }).start();
      return say(`+${ORDER_PTS} pts: ${DISH[d!].name}`, true);
    }
    const p = s as Part;
    if (BASES.includes(p)) {
      if (plate.length) return say("One base per plate", false);
      return setPlate([p]);
    }
    if (!plate.length) return say("Start with a base", false);
    if (p === "meat" || p === "jam") {
      if (plate[0] !== "flatbread") return say("Meat and jam go on flatbread", false);
      if (plate.includes(p) || plate.includes("raclette")) return say("That's already on", false);
      return setPlate([...plate, p]);
    }
    // Raclette
    if (plate.includes("raclette")) return say("Already has raclette", false);
    if (plate[0] === "flatbread" && !(plate.includes("meat") && plate.includes("jam"))) return say("Meat and jam first", false);
    if (!melted) return say("Still melting…", false);
    remelt();
    setPlate([...plate, "raclette"]);
  };

  const walk = (r: number, c: number) => {
    setAt({ r, c });
    Animated.timing(chef, { toValue: spot(r, c), duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  };
  const tap = (r: number, c: number) => {
    if (!playing) return;
    walk(r, c);
    act(GRID[r][c]);
  };

  // Web keyboard (2026-12-19): arrows walk one station, Space or Enter works it.
  const keys = useRef({ playing, at, walk, act });
  keys.current = { playing, at, walk, act };
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current;
      if (!k.playing) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      const move: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (move[e.key]) {
        e.preventDefault();
        e.stopPropagation();
        const r = Math.max(0, Math.min(2, k.at.r + move[e.key][0]));
        const c = Math.max(0, Math.min(2, k.at.c + move[e.key][1]));
        if (r !== k.at.r || c !== k.at.c) k.walk(r, c);
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        k.act(GRID[k.at.r][k.at.c]);
      }
    };
    // Capture first, so a focused station button doesn't also act on the same key.
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, []);

  const mm = Math.floor(Math.max(0, left) / 60);
  const ss = String(Math.max(0, left) % 60).padStart(2, "0");
  const ready = plateDish() !== null && plate.includes("raclette");
  const hatch = spot(2, 2);

  return (
    <BoothShell booth="cheese" line="Welcome to Vermont Raclette! Time for Raclette Rush. Orders slide in at the top. Grab a base from a crate, add toppings, scrape the raclette, then ring it out at the hatch before the ticket runs out.">
      {got && <EarnedSticker slot="cheese" />}
      <Card style={{ padding: 12 }}>
        <View className="flex-row items-center justify-between" style={{ paddingHorizontal: 4 }}>
          <View>
            <Text className="font-display text-lg" style={{ color: RED }}>
              Raclette Rush
            </Text>
            <Animated.Text
              className="font-body text-base font-extrabold"
              style={{ color: flash.interpolate({ inputRange: [0, 1], outputRange: [INK, RED] }) as unknown as string }}
            >
              ⭐ {(served - wrong) * ORDER_PTS} pts
            </Animated.Text>
            <Text className="font-body text-xs font-bold" style={{ color: SUB }}>
              {served >= STICKER_ORDERS + wrong ? "Sticker unlocked!" : `${Math.max(0, served - wrong)} of ${STICKER_ORDERS} orders for the sticker`}
              {wrong ? `  ·  ✗ ${wrong} wrong` : ""}
              {missed ? `  ·  ${missed} missed` : ""}
            </Text>
          </View>
          <View className="rounded-full px-3 py-1" style={{ backgroundColor: playing && left <= 10 ? RED : INK }}>
            <Text className="font-body text-base font-extrabold" style={{ color: "#FFF7EC" }}>
              {mm}:{ss}
            </Text>
          </View>
        </View>

        {/* Your plate, big and at the top (2026-12-19). It's the only plate on
            screen; serve it at the hatch. */}
        <View
          accessibilityLabel="Your plate"
          className="mt-2 flex-row items-center rounded-2xl"
          style={{ backgroundColor: "#FFF7EC", borderWidth: 3, borderColor: ready ? "#4E7E5C" : INK, paddingVertical: 4, paddingRight: 10, gap: 4 }}
        >
          <View style={{ width: Math.min(190, W * 0.5), alignItems: "center" }}>
            <View style={{ transform: [{ scale: Math.min(190, W * 0.5) / 170 }] }}>
              <Plate parts={plate} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text className="font-body text-xs font-extrabold" style={{ color: RED, letterSpacing: 1 }}>
              YOUR PLATE
            </Text>
            <Text className="font-body text-sm font-extrabold" style={{ color: INK }}>
              {plate.length ? plate.map((p) => `${PART[p].icon} ${PART[p].label}`).join("  ") : "Empty"}
            </Text>
            <Text className="mt-0.5 font-body text-xs font-bold" style={{ color: ready ? "#3F6B4C" : SUB }}>
              {ready
                ? `${DISH[plateDish()!].name}. Ready! Serve it at the hatch.`
                : !plate.length
                  ? "Grab a base from a crate."
                  : plate[0] === "flatbread" && !(plate.includes("meat") && plate.includes("jam"))
                    ? "Add meat and jam, then raclette."
                    : "Scrape the raclette on top."}
            </Text>
          </View>
        </View>

        {/* The order rail. */}
        <View className="mt-2 flex-row" style={{ gap: 6, minHeight: 92, paddingHorizontal: 2 }}>
          {playing ? (
            tickets.map((k) => <TicketCard key={k.id} t={k} now={now} width={(W - 18) / 4} />)
          ) : (
            <Body style={{ color: SUB, alignSelf: "center", flex: 1, textAlign: "center" }}>Orders slide in here. Fill them before their timer runs out.</Body>
          )}
        </View>

        {/* The kitchen floor. */}
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ marginTop: 8, borderRadius: 18, padding: 0, overflow: "hidden" }}>
          <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}>
            <Svg width="100%" height="100%">
              {Array.from({ length: 64 }, (_, i) => (
                <Rect key={i} x={`${(i % 8) * 12.5}%`} y={`${Math.floor(i / 8) * 12.5}%`} width="12.5%" height="12.5%" fill={(i + Math.floor(i / 8)) % 2 ? "#E9DFF3" : "#D8CBE8"} />
              ))}
            </Svg>
          </View>
          <View style={{ height: cell * 3 + gap * 2 }}>
            {GRID.map((row, r) =>
              row.map((s, c) => r === 2 && c === 2 ? null : (
                <StationTile
                  key={`${s}${c}`}
                  s={s}
                  x={c * (cell + gap)}
                  y={r * (cell + gap)}
                  size={cell}
                  wide={r === 2 && c === 1 ? cell * 2 + gap : undefined}
                  onPress={() => tap(r, c)}
                  here={playing && at.r === r && (at.c === c || (r === 2 && c === 1 && at.c === 2))}
                  disabled={!playing}
                  plate={plate}
                  ready={ready}
                  melt={melt}
                  melted={melted}
                />
              ))
            )}
            {/* Your grape, in a chef's hat, runs to each station you tap. */}
            <Animated.View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: -chefSize / 2,
                top: -chefSize * 0.9,
                transform: [{ translateX: chef.x }, { translateY: chef.y }],
              }}
            >
              <WearingGrape color={look?.color} sticker={look?.sticker} x={look?.x} y={look?.y} size={chefSize} outfit={["chef"]} />
            </Animated.View>
            {/* A wrong plate flashes the kitchen red (2026-12-19). */}
            <Animated.View
              pointerEvents="none"
              style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 18, backgroundColor: "#D8342A", opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.45] }) }}
            />
            <Animated.Text
              pointerEvents="none"
              className="font-display"
              style={{
                position: "absolute",
                left: hatch.x - 30,
                top: hatch.y - cell * 0.6,
                fontSize: pop.good ? 26 : 34,
                color: pop.good ? "#3F6B4C" : "#D8342A",
                opacity: plus.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
                transform: [{ translateY: plus.interpolate({ inputRange: [0, 1], outputRange: [0, -40] }) }],
              }}
            >
              {pop.text}
            </Animated.Text>
          </View>
        </View>

        <Text className="mt-2 min-h-[20px] text-center font-body text-sm font-extrabold" style={{ color: note ? (note.good ? "#3F6B4C" : RED) : SUB }}>
          {note?.text ?? (playing ? (ready ? "Ready! Tap the hatch to serve." : Platform.OS === "web" ? "Tap a station, or use the arrow keys and Space." : "Tap a station to work it.") : Platform.OS === "web" ? "Base first, raclette last. On a keyboard: arrows to walk, Space to work a station." : "Base first, raclette last.")}
        </Text>

        {!playing && (
          <View style={{ marginTop: 10 }}>
            <Btn label={`${over ? "Play Raclette Rush again" : "Start Raclette Rush (1 minute)"} · ${PARTY_ECONOMY.gameEntry} points`} onPress={() => void start()} />
            <PlayFee points={points} />
          </View>
        )}
      </Card>

      {!playing && !over && (
        <Card>
          <Kicker color={RED}>The menu</Kicker>
          {(Object.keys(DISH) as Dish[]).map((d) => (
            <Body key={d} style={{ marginTop: 8 }}>
              <Text style={{ fontWeight: "800" }}>{DISH[d].name}</Text>: {DISH[d].parts.map((p) => PART[p].label.toLowerCase()).join(", ")}
            </Body>
          ))}
          <Body style={{ marginTop: 8, color: SUB }}>Each order is worth {ORDER_PTS} points. Serve a wrong or unfinished plate and you lose {WRONG_PTS}. Serve {STICKER_ORDERS} orders in one run (100 points) to earn the sticker. You also earn {PARTY_ECONOMY.raclettePerOrder} market points an order, up to {PARTY_ECONOMY.racletteRunCap} a run. Meat and jam go on the flatbread in either order. The wheel has to melt again after each scrape. Made a mistake? Tap the bin.</Body>
        </Card>
      )}

      {over && (
        <ResultCard
          title={`${Math.max(0, over.n - over.wrong) * ORDER_PTS} points`}
          sub={[
            `${over.n} served${over.wrong ? `, ${over.wrong} wrong (−${over.wrong * WRONG_PTS})` : ""}${over.missed ? `, ${over.missed} ran out of time` : ""}.`,
            over.n - over.wrong >= STICKER_ORDERS ? "That's 10 orders: the raclette sticker is yours!" : `Serve ${STICKER_ORDERS} orders in one run (100 points) to earn the sticker.`,
          ].join(" ")}
          pointsEarned={over.pts}
          onAgain={() => void start()}
        />
      )}
      <Leaderboard game="cheese" unit={(n) => `${n * ORDER_PTS} pts`} refreshKey={key} />
    </BoothShell>
  );
}

/** An order ticket on the rail, with a timer bar that runs green to red. */
function TicketCard({ t, now, width }: { t: Ticket; now: number; width: number }) {
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(slide, { toValue: 1, useNativeDriver: true, friction: 6 }).start();
  }, [slide]);
  const leftFrac = Math.max(0, 1 - (now - t.born) / t.life);
  const color = leftFrac > 0.5 ? "#4E7E5C" : leftFrac > 0.25 ? "#E0A82E" : RED;
  const urgent = leftFrac < 0.25;
  return (
    <Animated.View
      style={{
        width,
        borderRadius: 10,
        backgroundColor: "#FFFDF7",
        borderWidth: 2.5,
        borderColor: urgent ? RED : INK,
        padding: 5,
        transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [120, 0] }) }, { rotate: urgent ? `${Math.sin(now / 60) * 3}deg` : "0deg" }],
      }}
    >
      <View style={{ height: 6, borderRadius: 3, backgroundColor: "#EFE6D6", overflow: "hidden" }}>
        <View style={{ height: "100%", width: `${leftFrac * 100}%`, backgroundColor: color }} />
      </View>
      <Text className="mt-1 text-center font-body text-[10px] font-extrabold" style={{ color: INK }} numberOfLines={1}>
        {SHORT[t.dish]}
      </Text>
      <View className="mt-0.5 flex-row flex-wrap justify-center">
        {DISH[t.dish].parts.map((p) => (
          <Text key={p} style={{ fontSize: 15 }}>
            {PART[p].icon}
          </Text>
        ))}
      </View>
    </Animated.View>
  );
}

/** One station in the kitchen: a crate, the heater, the bin, the plate or the hatch. */
function StationTile({
  s,
  x,
  y,
  size,
  wide,
  onPress,
  disabled,
  plate,
  ready,
  melt,
  melted,
  here,
}: {
  here: boolean;
  s: Station;
  x: number;
  y: number;
  size: number;
  wide?: number;
  onPress: () => void;
  disabled: boolean;
  plate: Part[];
  ready: boolean;
  melt: Animated.Value;
  melted: boolean;
}) {
  const bump = useRef(new Animated.Value(0)).current;
  const press = () => {
    bump.setValue(0);
    Animated.sequence([
      Animated.timing(bump, { toValue: 1, duration: 70, useNativeDriver: true }),
      Animated.timing(bump, { toValue: 0, duration: 140, useNativeDriver: true }),
    ]).start();
    onPress();
  };
  const crate = s !== "bin" && s !== "serve" && s !== "raclette";
  const fill = s === "serve" ? (ready ? "#7FB77E" : "#4E7E5C") : s === "bin" ? "#5E5A66" : s === "raclette" ? "#B5443A" : "#B07A4A";
  const label = s === "serve" ? "Serve" : s === "bin" ? "Bin" : s === "raclette" ? (melted ? "Scrape" : "Melting") : PART[s as Part].label;
  return (
    <Animated.View style={{ position: "absolute", left: x, top: y, width: wide ?? size, height: size, transform: [{ scale: bump.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }) }] }}>
      <Pressable
        onPress={press}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={s === "raclette" ? "Scrape the raclette" : s === "serve" ? "Serve the plate" : s === "bin" ? "Bin the plate" : `Add ${PART[s as Part].label}`}
        style={{ flex: 1, borderRadius: 14, backgroundColor: fill, borderWidth: here ? 5 : 3, borderColor: here ? "#FFC23D" : INK, alignItems: "center", justifyContent: "center", overflow: "hidden" }}
      >
        {/* Crate slats. */}
        {crate && (
          <>
            <View style={{ position: "absolute", left: 0, right: 0, top: size * 0.2, height: 3, backgroundColor: "rgba(42,30,48,0.25)" }} />
            <View style={{ position: "absolute", left: 0, right: 0, bottom: size * 0.24, height: 3, backgroundColor: "rgba(42,30,48,0.25)" }} />
          </>
        )}
        {s === "raclette" ? (
          <View style={{ transform: [{ scale: size / 110 }] }}>
            <Wheel melt={melt} melted={melted} />
          </View>
        ) : (
          <Text style={{ fontSize: size * 0.36 }}>{s === "serve" ? "🛎️" : s === "bin" ? "🗑️" : PART[s as Part].icon}</Text>
        )}
        <View style={{ position: "absolute", bottom: 4, borderRadius: 6, backgroundColor: "rgba(255,247,236,0.92)", paddingHorizontal: 6, paddingVertical: 1 }}>
          <Text className="font-body text-[10px] font-extrabold" style={{ color: INK }}>
            {label}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** The plate, drawn layer by layer as parts go on. */
function Plate({ parts }: { parts: Part[] }) {
  const has = (p: Part) => parts.includes(p);
  return (
    <Svg width={170} height={96} viewBox="0 0 170 96">
      <G stroke={INK} strokeWidth={2} strokeLinejoin="round">
        <Ellipse cx={85} cy={66} rx={80} ry={24} fill="#FFFFFF" />
        <Ellipse cx={85} cy={64} rx={62} ry={16} fill="#F7F3EA" strokeWidth={1} />
        {has("potatoes") && (
          <>
            <Ellipse cx={62} cy={58} rx={17} ry={12} fill="#D9A15E" />
            <Ellipse cx={88} cy={54} rx={17} ry={12} fill="#E0AE6A" />
            <Ellipse cx={112} cy={60} rx={15} ry={11} fill="#D9A15E" />
          </>
        )}
        {has("baguette") && (
          <>
            {[52, 84, 116].map((x) => (
              <G key={x}>
                <Ellipse cx={x} cy={58} rx={15} ry={10} fill="#C98B47" />
                <Ellipse cx={x} cy={56} rx={11} ry={6.5} fill="#FFF3DD" strokeWidth={1.4} />
              </G>
            ))}
          </>
        )}
        {has("flatbread") && <Rect x={34} y={44} width={102} height={26} rx={13} fill="#E8C68E" />}
        {has("meat") && (
          <>
            {[50, 78, 106].map((x) => (
              <Path key={x} d={`M${x} 52 q8 -6 16 0 q-6 6 -16 0 z`} fill="#D8707A" strokeWidth={1.4} />
            ))}
          </>
        )}
        {has("jam") && (
          <>
            {[[60, 62], [90, 60], [118, 62], [74, 50], [104, 50]].map(([x, y]) => (
              <Circle key={`${x}-${y}`} cx={x} cy={y} r={4} fill="#B5443A" strokeWidth={1} />
            ))}
          </>
        )}
        {has("raclette") && <Path d="M38 50 q10 -10 24 -4 q12 -10 26 -4 q14 -8 26 -2 q12 -2 18 8 v4 q-4 10 -9 2 q-5 10 -10 1 q-6 12 -12 1 q-6 10 -12 0 q-5 9 -11 0 q-5 9 -10 0 q-5 8 -10 -2 z" fill="#FFC23D" />}
      </G>
      {has("raclette") && <Path d="M64 34 q-4 -6 0 -12 M86 30 q-4 -6 0 -12 M108 34 q-4 -6 0 -12" fill="none" stroke="#B8B0C4" strokeWidth={2} strokeLinecap="round" />}
    </Svg>
  );
}

/** The half wheel under the heater, with a melt meter. */
function Wheel({ melt, melted }: { melt: Animated.Value; melted: boolean }) {
  return (
    <View style={{ width: 96, alignItems: "center" }}>
      <Svg width={96} height={70} viewBox="0 0 96 70">
        <G stroke={INK} strokeWidth={2} strokeLinejoin="round">
          <Rect x={8} y={4} width={80} height={12} rx={3} fill="#C8352E" />
          <Path d="M12 17 h72" stroke="#FFB547" strokeWidth={2.5} />
          <Path d="M14 24 h60 v30 h-60 z" fill="#FFD86B" />
          <Path d="M14 24 h60" stroke="#E0A82E" strokeWidth={4} />
          <Path d="M14 54 h60" stroke="#E0A82E" strokeWidth={4} />
          {melted && <Path d="M16 26 h56 v5 q-4 9 -8 2 q-4 10 -9 1 q-5 8 -9 0 q-4 7 -10 0 q-4 6 -8 0 q-4 6 -8 -1 z" fill="#FFC23D" strokeWidth={1.6} />}
          <Path d="M74 20 h10 v40" fill="none" strokeWidth={2.4} />
        </G>
      </Svg>
      <View style={{ width: 80, height: 8, borderRadius: 4, backgroundColor: "#EFE6D6", overflow: "hidden", borderWidth: 1, borderColor: "#D8CBB9" }}>
        <Animated.View style={{ height: "100%", width: melt.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }), backgroundColor: melted ? "#4E7E5C" : "#E8A33A" }} />
      </View>
    </View>
  );
}
