/**
 * Snow Day Slopes (2026-12-27, Gigi's design). Pick a run: green (easy),
 * blue (medium) or black (hard). A short ski-lift movie takes you up: green
 * is short with light snow, blue longer and snowier, black the longest and
 * snowiest. Then ski down a winding path, one screen at a time: green has
 * 1 screen, blue 2, black 3. Your grape moves slowly wherever you steer
 * (like Neopets' Dubloon Disaster) and can't leave the path. Dodge the other
 * skiers, who come down at different speeds, and the trees. One crash ends
 * the run. Points come from party_game_points ('ski', migration 058):
 * the score is 40 / 70 / 100 for finishing green / blue / black, less for a
 * crash, and pays half that in points, under the usual daily rule.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, G, Line, Path, Polygon, Rect } from "react-native-svg";
import { SvgXml } from "react-native-svg";

import { BoothShell } from "@/components/party/BoothShell";
import { AllScores, BestRows, ResultCard, useBoard } from "@/components/party/Games";
import { PlayFee, usePoints } from "@/components/party/PlayFee";
import { INK, SUB } from "@/components/party/ui";
import { WearingGrape } from "@/components/WearingGrape";
import { PARTY_ECONOMY } from "@/lib/partyEconomy";
import { addEvent, claimLiftPass, hasLiftPass, partyStickerId, startGame, submitScore } from "@/lib/party";
import { ArtSticker } from "@/components/ArtSticker";
import { useAuthStore } from "@/store/useAuthStore";
import { type Grape, myGrape } from "@/lib/grape";

type Run = "green" | "blue" | "black";
const RUNS: Record<Run, {
  name: string; color: string; what: string;
  screens: number; skiers: number; trees: number; pathW: number;
  speed: [number, number]; pace: number; liftSec: number; snow: number; sky: [string, string]; finish: number;
}> = {
  green: { name: "Green", color: "#3F8F55", what: "Easy: 1 screen, a few slow skiers.", screens: 1, skiers: 5, trees: 5, pathW: 0.6, speed: [0.5, 1.5], pace: 1, liftSec: 4, snow: 18, sky: ["#BFE0F5", "#EAF5FB"], finish: 40 },
  blue: { name: "Blue", color: "#2F66B8", what: "Medium: 2 screens, more skiers, more snow.", screens: 2, skiers: 8, trees: 8, pathW: 0.5, speed: [0.5, 1.5], pace: 1.15, liftSec: 6, snow: 45, sky: ["#A9C4DB", "#DCE7F0"], finish: 70 },
  black: { name: "Black", color: "#2A1E30", what: "Hard: 3 screens, more skiers, a snowstorm.", screens: 3, skiers: 11, trees: 11, pathW: 0.42, speed: [0.5, 1.5], pace: 1.3, liftSec: 8, snow: 90, sky: ["#8C9DB0", "#C9D3DD"], finish: 100 },
};
const ORDER: Run[] = ["green", "blue", "black"];

/** Each run's trail sign (2026-12-27, Gigi): green triangle, blue square, black diamond. */
function RunSign({ run, size = 20, stroke = "#fff", white = true }: { run: Run; size?: number; stroke?: string; white?: boolean }) {
  // On a button of the run's own color the shape is white so it shows.
  const c = white ? "#FFFFFF" : RUNS[run].color;
  if (white) stroke = "none";
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      {run === "green" && <Polygon points="10,2 19,18 1,18" fill={c} stroke={stroke} strokeWidth={1.6} strokeLinejoin="round" />}
      {run === "blue" && <Rect x={2.5} y={2.5} width={15} height={15} fill={c} stroke={stroke} strokeWidth={1.6} />}
      {run === "black" && <Polygon points="10,1 19,10 10,19 1,10" fill={c} stroke={stroke} strokeWidth={1.6} strokeLinejoin="round" />}
    </Svg>
  );
}

const MOVE = 1.7; // how fast you steer (px a frame at 30 fps): slow, like Dubloon Disaster
const GLIDE = 0.45; // how fast you drift downhill with no steering
// Easier runs (2026-12-28, Gigi): blue and black are longer, so your grape
// skis a little faster there (RUNS.pace), and it turns side to side more
// nimbly than it moves up and down. Other skiers move at the same speeds on
// every run and every screen.
const TURN = 1.6;
const ME_R = 11;
const SKIER_R = 10;
const TREE_R = 11;
const JACKETS = ["#D7263D", "#F2A541", "#5B9BD5", "#7BC47F", "#C3A8E8", "#F08AA0", "#45B5AA"];

type Skier = { id: number; y: number; u0: number; amp: number; w: number; p: number; v: number; color: string };
type Fork = { y0: number; y1: number; D: number; hw2: number };
type Course = { A: number; k: number; ph: number; hw: number; fork?: Fork; trees: { x: number; y: number }[]; drinks: { x: number; y: number; got: boolean }[] };

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function makeCourse(W: number, H: number, run: Run, screen: number, drinks = 0, fork = false): Course {
  const R = RUNS[run];
  const hw = (W * R.pathW) / 2 * (1 - screen * 0.06);
  // A fork needs room for two paths side by side, so the slope winds less.
  const A = fork ? Math.min(W * 0.08, W / 2 - hw - 8) : Math.min(W * 0.22, W / 2 - hw - 8);
  const k = rnd(0.8, 1.4) + screen * 0.2;
  const ph = rnd(0, Math.PI * 2);
  const c: Course = { A, k, ph, hw, trees: [], drinks: [] };
  if (fork) {
    // Two paths (2026-12-27, Gigi): the slope splits around a patch of trees, then joins again.
    const hw2 = hw * 0.52;
    const D = Math.min(hw * 1.3, W / 2 - c.A - hw2 - 6);
    c.fork = { y0: H * 0.26, y1: H * 0.8, D, hw2 };
  }
  // Trees (fairer 2026-12-28, Gigi): near the edges of the run, never in the
  // middle, never in a clump, and clear of the start, so there's always a way through.
  const n = R.trees + screen * 2;
  for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) {
    const y = rnd(110, H - 60);
    const segs = pieces(c, W, H, y);
    const sg = segs[Math.floor(Math.random() * segs.length)];
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = sg.c + side * rnd(0.55, 0.85) * sg.hw;
    if (c.trees.some((t) => Math.hypot(t.x - x, t.y - y) < 70)) continue;
    c.trees.push({ x, y });
    i++;
  }
  // Energy drinks (2026-12-27, Gigi): grab one to go faster for a little bit.
  for (let i = 0; i < drinks; i++) {
    const y = rnd(140, H - 90);
    const segs = pieces(c, W, H, y);
    const sg = segs[Math.floor(Math.random() * segs.length)];
    c.drinks.push({ x: sg.c + rnd(-0.5, 0.5) * sg.hw, y, got: false });
  }
  return c;
}

/** The path at height y: one piece, or two inside a fork. Each piece is a center and a half width. */
function pieces(c: Course, W: number, H: number, y: number): { c: number; hw: number }[] {
  const cx = cxAt(c, W, H, y);
  const f = c.fork;
  if (!f || y <= f.y0 || y >= f.y1) return [{ c: cx, hw: c.hw }];
  const q = Math.sin((Math.PI * (y - f.y0)) / (f.y1 - f.y0));
  const d = f.D * q;
  const hw = f.hw2 + (c.hw - f.hw2) * (1 - q);
  return [{ c: cx - d, hw }, { c: cx + d, hw }];
}

/** How many energy drinks a run has: green 1, blue 1 to 2, black 1 to 3, spread over its screens. */
function drinksPerScreen(run: Run): number[] {
  const R = RUNS[run];
  const total = run === "green" ? 1 : 1 + Math.floor(Math.random() * (run === "blue" ? 2 : 3));
  const out = Array.from({ length: R.screens }, () => 0);
  for (let i = 0; i < total; i++) out[Math.floor(Math.random() * R.screens)]++;
  return out;
}
const BOOST_FRAMES = 90; // 3 seconds at 30 fps
const BOOST = 2.1; // how much faster

/** An energy drink can with a lightning bolt. */
const DRINK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -16 24 32"><g stroke="#2A1E30" stroke-width="1.5" stroke-linejoin="round"><rect x="-8" y="-13" width="16" height="26" rx="4" fill="#35C6E8"/><rect x="-8" y="-13" width="16" height="5" rx="2" fill="#C9D3DD"/><path d="M1 -6 L-4 2 H0 L-2 9 L4 0 H0 Z" fill="#F7D038"/></g></svg>`;
const Drink = memo(function Drink() {
  return <SvgXml xml={DRINK} width={22} height={30} />;
});
function cxAt(c: Course, W: number, H: number, y: number) {
  return W / 2 + c.A * Math.sin((y / H) * Math.PI * 2 * c.k + c.ph);
}
function makeSkiers(run: Run, screen: number, H: number): Skier[] {
  const R = RUNS[run];
  const n = R.skiers + screen * 2;
  const [lo, hi] = R.speed;
  return Array.from({ length: n }, (_, i) => ({
    id: i,
    // None start near the top, where you start.
    y: rnd(-H * 0.6, H) + (i % 2 ? 0 : H * 0.15),
    u0: rnd(-0.7, 0.7),
    amp: rnd(0.1, 0.45),
    w: rnd(0.02, 0.06),
    p: rnd(0, Math.PI * 2),
    v: rnd(lo, hi) * MOVE,
    color: JACKETS[i % JACKETS.length],
  })).map((s) => (s.y > -10 && s.y < 110 ? { ...s, y: s.y + 160 } : s));
}

/** Another skier, seen from above-ish: jacket, hat, skis. */
const OtherSkier = memo(function OtherSkier({ color }: { color: string }) {
  return (
    <Svg width={28} height={30} viewBox="-14 -16 28 30">
      <G stroke="#2A1E30" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
        <Line x1={-6} y1={2} x2={-7} y2={13} stroke="#3A3436" strokeWidth={2.4} />
        <Line x1={6} y1={2} x2={7} y2={13} stroke="#3A3436" strokeWidth={2.4} />
        <Rect x={-7} y={-6} width={14} height={11} rx={4} fill={color} />
        <Circle cx={0} cy={-10} r={5} fill="#F2D3B5" />
        <Path d="M-5 -11 Q0 -18 5 -11 Z" fill={color} />
        <Line x1={-10} y1={-2} x2={-12} y2={10} strokeWidth={1.1} />
        <Line x1={10} y1={-2} x2={12} y2={10} strokeWidth={1.1} />
      </G>
    </Svg>
  );
});

const TREE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -20 28 34"><g stroke="#2A1E30" stroke-width="1.5" stroke-linejoin="round"><rect x="-2.5" y="8" width="5" height="6" fill="#6B4E3A"/><path d="M0 -19l9 12h-4l8 12h-26l8 -12h-4z" fill="#2F5A44"/><path d="M-4 -11l4 -5 4 5M-7 1q7 3 14 0" fill="none" stroke="#fff" stroke-width="1.8"/></g></svg>`;
const Tree = memo(function Tree() {
  return <SvgXml xml={TREE} width={28} height={34} />;
});

/** The snowy hill with the path, drawn once a screen. */
const Hill = memo(function Hill({ course, W, H, color, last }: { course: Course; W: number; H: number; color: string; last: boolean }) {
  // The path as polygons: one for a plain slope; above, two branches and below for a fork.
  const shapes = useMemo(() => {
    const poly = (from: number, to: number, pick: (y: number) => { c: number; hw: number }) => {
      const L: string[] = [];
      const R: string[] = [];
      for (let y = from; y <= to; y += 6) {
        const p = pick(y);
        L.push(`${(p.c - p.hw).toFixed(1)} ${y.toFixed(1)}`);
        R.push(`${(p.c + p.hw).toFixed(1)} ${y.toFixed(1)}`);
      }
      return `M${L.join(" L")} L${R.reverse().join(" L")} Z`;
    };
    const f = course.fork;
    const main = (y: number) => ({ c: cxAt(course, W, H, y), hw: course.hw });
    if (!f) return [poly(-10, H + 10, main)];
    return [
      poly(-10, f.y0 + 12, main),
      poly(f.y0, f.y1, (y) => pieces(course, W, H, y)[0] ?? main(y)),
      poly(f.y0, f.y1, (y) => pieces(course, W, H, y)[1] ?? main(y)),
      poly(f.y1 - 12, H + 10, main),
    ];
  }, [course, W, H]);
  // Trees on the island between the two branches.
  const island = useMemo(() => {
    const f = course.fork;
    if (!f) return [];
    const out: { x: number; y: number }[] = [];
    for (let y = f.y0 + (f.y1 - f.y0) * 0.18; y < f.y1 - (f.y1 - f.y0) * 0.15; y += 26) {
      const [a, b] = pieces(course, W, H, y);
      if (a && b && b.c - b.hw - (a.c + a.hw) > 22) out.push({ x: (a.c + a.hw + b.c - b.hw) / 2, y });
    }
    return out;
  }, [course, W, H]);
  const edgeTrees = useMemo(() => {
    const out: { x: number; y: number }[] = [];
    for (let y = 20; y < H; y += 46) {
      const ps = pieces(course, W, H, y);
      const left = ps[0].c - ps[0].hw;
      const right = ps[ps.length - 1].c + ps[ps.length - 1].hw;
      if (left > 26) out.push({ x: rnd(10, left - 14), y });
      if (right < W - 26) out.push({ x: rnd(right + 14, W - 10), y: y + 20 });
    }
    return out;
  }, [course, W, H]);
  const fy = H - 22;
  const fx = cxAt(course, W, H, fy);
  return (
    <Svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
      <Rect x={0} y={0} width={W} height={H} fill="#DCE8EF" />
      {/* Outlines first, then the white fill over them, so the joins of a fork don't show. */}
      {shapes.map((d, i) => (
        <Path key={`o${i}`} d={d} fill="none" stroke="#9FB9C9" strokeWidth={4} />
      ))}
      {shapes.map((d, i) => (
        <Path key={`f${i}`} d={d} fill="#FFFFFF" />
      ))}
      {island.map((t, i) => (
        <G key={`i${i}`} transform={`translate(${t.x} ${t.y})`}>
          <Rect x={-2} y={6} width={4} height={5} fill="#6B4E3A" />
          <Polygon points="0,-14 9,7 -9,7" fill="#3F7A55" stroke="#2A1E30" strokeWidth={1.2} />
        </G>
      ))}
      {edgeTrees.map((t, i) => (
        <G key={i} transform={`translate(${t.x} ${t.y})`}>
          <Rect x={-2} y={6} width={4} height={5} fill="#6B4E3A" />
          <Polygon points="0,-14 9,7 -9,7" fill="#3F7A55" stroke="#2A1E30" strokeWidth={1.2} />
        </G>
      ))}
      {/* The line at the bottom: the next screen, or the end of the slope. */}
      <Line x1={fx - course.hw} y1={fy} x2={fx + course.hw} y2={fy} stroke={last ? "#D7263D" : color} strokeWidth={4} strokeDasharray="8 6" />
    </Svg>
  );
});

/** The ride up on the ski lift. Longer and snowier for harder runs. */
function LiftMovie({ run, W, H, me, onDone }: { run: Run; W: number; H: number; me: { color?: string | null; sticker?: string | null } | null; onDone: () => void }) {
  const R = RUNS[run];
  const [t, setT] = useState(0);
  const flakes = useMemo(() => Array.from({ length: R.snow }, () => ({ x: rnd(0, W), y: rnd(0, H), s: rnd(1.4, 3.4), v: rnd(0.6, 1.6), d: rnd(0, 6) })), [R.snow, W, H]);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => {
      const e = (Date.now() - start) / 1000;
      setT(e);
      if (e >= R.liftSec) {
        clearInterval(id);
        onDone();
      }
    }, 33);
    return () => clearInterval(id);
  }, [R.liftSec, onDone]);
  const p = Math.min(1, t / R.liftSec);
  const x0 = W * 0.08, y0 = H * 0.86, x1 = W * 0.86, y1 = H * 0.2;
  const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const cx = x0 + (x1 - x0) * ease;
  const cy = y0 + (y1 - y0) * ease;
  const towers = [0.25, 0.5, 0.75].map((q) => ({ x: x0 + (x1 - x0) * q, y: y0 + (y1 - y0) * q }));
  return (
    <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel="Skip the ski lift ride" style={{ width: W, height: H, alignSelf: "center", borderRadius: 22, overflow: "hidden" }}>
      <Svg width={W} height={H} style={{ position: "absolute" }}>
        <Rect x={0} y={0} width={W} height={H} fill={R.sky[0]} />
        <Rect x={0} y={H * 0.45} width={W} height={H * 0.55} fill={R.sky[1]} opacity={0.6} />
        {/* Far peaks, then the slope we ride up. */}
        <Polygon points={`0,${H * 0.5} ${W * 0.2},${H * 0.22} ${W * 0.4},${H * 0.42} ${W * 0.62},${H * 0.12} ${W},${H * 0.38} ${W},${H} 0,${H}`} fill="#B9C7D8" stroke="#2A1E30" strokeWidth={1.4} />
        <Polygon points={`0,${H} 0,${H * 0.92} ${W * 0.95},${H * 0.15} ${W},${H * 0.16} ${W},${H}`} fill="#FFFFFF" stroke="#2A1E30" strokeWidth={1.6} />
        {[0.2, 0.45, 0.7].map((q, i) => (
          <G key={i} transform={`translate(${W * q - 26} ${H * (0.92 - q * 0.8) + 30})`}>
            <Polygon points="0,-16 10,8 -10,8" fill="#3F7A55" stroke="#2A1E30" strokeWidth={1.2} />
          </G>
        ))}
        {towers.map((tw, i) => (
          <G key={i}>
            <Line x1={tw.x} y1={tw.y - 4} x2={tw.x} y2={tw.y + 56} stroke="#5E5A66" strokeWidth={4} />
            <Line x1={tw.x - 10} y1={tw.y - 4} x2={tw.x + 10} y2={tw.y - 4} stroke="#5E5A66" strokeWidth={3} />
          </G>
        ))}
        <Line x1={x0} y1={y0 - 6} x2={x1} y2={y1 - 6} stroke="#2A1E30" strokeWidth={2} />
        {/* The chair hanging from the cable. */}
        <Line x1={cx} y1={cy - 6} x2={cx} y2={cy + 22} stroke="#2A1E30" strokeWidth={2} />
        <Rect x={cx - 22} y={cy + 22} width={44} height={6} rx={3} fill={R.color} stroke="#2A1E30" strokeWidth={1.4} />
        <Rect x={cx - 22} y={cy + 6} width={5} height={20} rx={2} fill={R.color} stroke="#2A1E30" strokeWidth={1.2} />
        {/* The run's trail sign on a post at the top of the mountain. */}
        <Line x1={x1 + 18} y1={y1 + 8} x2={x1 + 18} y2={y1 - 30} stroke="#6B4E3A" strokeWidth={3} />
        {run === "green" && <Polygon points={`${x1 + 18},${y1 - 58} ${x1 + 34},${y1 - 30} ${x1 + 2},${y1 - 30}`} fill={R.color} stroke="#fff" strokeWidth={2.4} strokeLinejoin="round" />}
        {run === "blue" && <Rect x={x1 + 5} y={y1 - 56} width={26} height={26} fill={R.color} stroke="#fff" strokeWidth={2.4} />}
        {run === "black" && <Polygon points={`${x1 + 18},${y1 - 60} ${x1 + 34},${y1 - 44} ${x1 + 18},${y1 - 28} ${x1 + 2},${y1 - 44}`} fill={R.color} stroke="#fff" strokeWidth={2.4} strokeLinejoin="round" />}
        {flakes.map((f, i) => (
          <Circle key={i} cx={(f.x + Math.sin(t * 1.5 + f.d) * 12 + t * (run === "black" ? 40 : 12)) % W} cy={(f.y + t * 60 * f.v) % H} r={f.s} fill="#FFFFFF" opacity={0.9} />
        ))}
      </Svg>
      <View pointerEvents="none" style={{ position: "absolute", left: cx - 18, top: cy - 8 }}>
        <WearingGrape color={me?.color ?? undefined} sticker={me?.sticker ?? undefined} size={36} outfit={["scarf"]} />
      </View>
      <View pointerEvents="none" style={{ position: "absolute", left: 12, top: 12, right: 12, flexDirection: "row", justifyContent: "space-between" }}>
        <View className="flex-row items-center" style={{ backgroundColor: R.color, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, gap: 6 }}>
          <RunSign run={run} size={16} />
          <Text className="font-body font-extrabold" style={{ color: "#fff", fontSize: 15 }}>Up to the {R.name} run</Text>
        </View>
        <Text className="font-body font-bold" style={{ color: INK, fontSize: 13, backgroundColor: "rgba(255,255,255,0.7)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, overflow: "hidden" }}>
          Tap to skip
        </Text>
      </View>
    </Pressable>
  );
}

export function SkiSlopes() {
  const { points, setPoints, refresh } = usePoints();
  const paying = useRef(false);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const W = Math.min(width, 520) - 28;
  const H = Math.max(380, Math.min(640, height - insets.top - insets.bottom - 48 - 150));
  const [phase, setPhase] = useState<"pick" | "lift" | "ski" | "next" | "over">("pick");
  const [run, setRun] = useState<Run>("green");
  const [screen, setScreen] = useState(0);
  const [course, setCourse] = useState<Course | null>(null);
  const [frame, setFrame] = useState<{ x: number; y: number; skiers: { x: number; y: number; color: string; id: number }[] } | null>(null);
  const [over, setOver] = useState<{ score: number; pts: number | null; won: boolean; why?: "skier" | "tree" | null } | null>(null);
  const [key, setKey] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const me = useRef({ x: W / 2, y: 40 });
  const skiers = useRef<Skier[]>([]);
  const keys = useRef<Record<string, boolean>>({});
  const touch = useRef<{ x: number; y: number } | null>(null);
  const area = useRef<any>(null);
  const areaAt = useRef({ x: 0, y: 0 });
  const t = useRef(0);
  const drinkPlan = useRef<number[]>([]);
  const forkAt = useRef(-1);
  const branch = useRef(0); // which path of a fork you're on
  const boost = useRef(0); // frames of speed left from an energy drink
  const [zoom, setZoom] = useState(false);

  const rows = useBoard("ski", "", key);
  const user = useAuthStore((st) => st.user);
  // The Ski Lift Pass: free rides (065). Anyone who missed the snow day movie gets one here.
  const [pass, setPass] = useState(false);
  useEffect(() => {
    void hasLiftPass().then(async (has) => setPass(has || (await claimLiftPass())));
  }, []);
  // Your own grape rides the lift and skis down (2026-12-27).
  const [look, setLook] = useState<Grape | null>(null);
  useEffect(() => {
    if (user) void myGrape(user.id).then(setLook).catch(() => {});
  }, [user]);

  const finish = useCallback(
    async (won: boolean, screensDone: number, progress: number, why: "skier" | "tree" | null = null) => {
      const R = RUNS[run];
      const score = won ? R.finish : Math.max(1, Math.round(R.finish * ((screensDone + progress) / R.screens) * 0.6));
      setPhase("over");
      // Finish any run: the après-ski beer sticker (2026-12-27, Gigi).
      if (won && user) await addEvent(user.id, "ski_finish", "ski", null, { run });
      const r = await submitScore("ski", "", score);
      setOver({ score, pts: r?.points_earned ?? null, won, why });
      if (r) setPoints(r.points_total);
      setKey((k) => k + 1);
    },
    [run, setPoints, user]
  );

  const beginScreen = useCallback(
    (r: Run, s: number) => {
      const c = makeCourse(W, H, r, s, drinkPlan.current[s] ?? 0, forkAt.current === s);
      setCourse(c);
      me.current = { x: cxAt(c, W, H, 34), y: 34 };
      skiers.current = makeSkiers(r, s, H);
      t.current = 0;
      setScreen(s);
      setPhase("ski");
    },
    [W, H]
  );

  const start = async (r: Run) => {
    if (paying.current) return;
    paying.current = true;
    setErr(null);
    const paid = await startGame("ski");
    paying.current = false;
    if (typeof paid === "string") {
      setErr(paid.includes("not enough") ? null : "That didn't work. Try again.");
      return refresh();
    }
    setPoints(paid);
    setRun(r);
    drinkPlan.current = drinksPerScreen(r);
    // The black run splits into two paths on slope 1 or 2 (2026-12-27, Gigi).
    forkAt.current = r === "black" ? Math.floor(Math.random() * 2) : -1;
    boost.current = 0;
    setOver(null);
    setPhase("lift");
  };

  // The game loop: about 30 frames a second.
  useEffect(() => {
    if (phase !== "ski" || !course) return;
    const R = RUNS[run];
    const id = setInterval(() => {
      t.current++;
      const m = me.current;
      // Steering: arrow keys, or hold a finger or the mouse where you want to go.
      let dx = 0, dy = 0;
      const k = keys.current;
      if (k.ArrowLeft || k.a) dx -= 1;
      if (k.ArrowRight || k.d) dx += 1;
      if (k.ArrowUp || k.w) dy -= 1;
      if (k.ArrowDown || k.s) dy += 1;
      // A finger or mouse only counts when it's a few pixels away (no jitter);
      // the arrow keys always count (2026-12-27: they were ignored before).
      let min = 0;
      if (touch.current) {
        dx = touch.current.x - m.x;
        dy = touch.current.y - m.y;
        min = 4;
      }
      const len = Math.hypot(dx, dy);
      if (len > min) {
        const sp = (boost.current > 0 ? MOVE * BOOST : MOVE) * R.pace;
        m.x += (dx / len) * sp * TURN;
        m.y += (dy / len) * sp;
      } else {
        m.y += (boost.current > 0 ? GLIDE * BOOST * 1.6 : GLIDE) * R.pace; // drift downhill
      }
      // Stay on the path.
      m.y = Math.max(16, Math.min(H - 8, m.y));
      // On a fork, you stay on the branch you picked once the two paths part.
      const ps = pieces(course, W, H, m.y);
      let pc = ps[0];
      if (ps.length === 2) {
        const joined = ps[1].c - ps[1].hw <= ps[0].c + ps[0].hw - ME_R;
        if (joined) branch.current = m.x < cxAt(course, W, H, m.y) ? 0 : 1;
        pc = ps[branch.current];
      }
      m.x = Math.max(pc.c - pc.hw + ME_R, Math.min(pc.c + pc.hw - ME_R, m.x));

      // The other skiers come down at their own speed and weave a little.
      const shown: { x: number; y: number; color: string; id: number }[] = [];
      let hit: "skier" | "tree" | null = null;
      for (const s of skiers.current) {
        s.y += s.v;
        if (s.y > H + 30) {
          s.y = -30;
          s.u0 = rnd(-0.7, 0.7);
        }
        const u = Math.max(-0.85, Math.min(0.85, s.u0 + Math.sin(t.current * s.w + s.p) * s.amp));
        const sp2 = pieces(course, W, H, s.y);
        const sg = sp2[sp2.length === 2 ? (s.id % 2) : 0];
        const sx = sg.c + u * sg.hw;
        shown.push({ x: sx, y: s.y, color: s.color, id: s.id });
        // A second and a half to get going at the top of each screen.
        if (t.current > 45 && Math.hypot(sx - m.x, s.y + 2 - m.y) < ME_R + SKIER_R - 2) hit = "skier";
      }
      // Only the trunk and lower branches count, so brushing the tip of a tree is fine.
      for (const tr of course.trees) if (Math.hypot(tr.x - m.x, tr.y + 4 - m.y) < ME_R + TREE_R - 7) hit = hit ?? "tree";
      // Grab an energy drink: faster for 3 seconds.
      for (const d of course.drinks) {
        if (!d.got && Math.hypot(d.x - m.x, d.y - m.y) < ME_R + 10) {
          d.got = true;
          boost.current = BOOST_FRAMES;
          setZoom(true);
        }
      }
      if (boost.current > 0) {
        boost.current--;
        if (boost.current === 0) setZoom(false);
      }

      setFrame({ x: m.x, y: m.y, skiers: shown });
      if (hit) {
        clearInterval(id);
        void finish(false, screen, Math.max(0, (m.y - 34) / (H - 56)), hit);
        return;
      }
      // Reached the line at the bottom: the next screen, or the end of the slope.
      if (m.y >= H - 24) {
        clearInterval(id);
        if (screen + 1 < R.screens) {
          setPhase("next");
          setTimeout(() => beginScreen(run, screen + 1), 1100);
        } else void finish(true, R.screens, 0);
      }
    }, 33);
    return () => clearInterval(id);
  }, [phase, course, run, screen, W, H, finish, beginScreen]);

  // Arrow keys on the web.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const down = (e: KeyboardEvent) => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) && phase === "ski") e.preventDefault();
      keys.current[e.key.length === 1 ? e.key.toLowerCase() : e.key] = true;
    };
    const up = (e: KeyboardEvent) => {
      keys.current[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false;
    };
    document.addEventListener("keydown", down);
    document.addEventListener("keyup", up);
    return () => {
      document.removeEventListener("keydown", down);
      document.removeEventListener("keyup", up);
    };
  }, [phase]);

  const toLocal = (e: { nativeEvent: { pageX: number; pageY: number } }) => ({ x: e.nativeEvent.pageX - areaAt.current.x, y: e.nativeEvent.pageY - areaAt.current.y });
  const measure = () => area.current?.measure((_x: number, _y: number, _w: number, _h: number, px: number, py: number) => (areaAt.current = { x: px, y: py }));

  const R = RUNS[run];
  const playing = phase === "lift" || phase === "ski" || phase === "next";

  return (
    <BoothShell booth="ski" line="Pick a run." playing={playing}>
      {phase === "lift" && <LiftMovie run={run} W={W} H={H} me={look} onDone={() => beginScreen(run, 0)} />}

      {(phase === "ski" || phase === "next") && course && (
        <View>
          <View className="flex-row items-center justify-between" style={{ marginBottom: 8 }}>
            <View className="flex-row items-center" style={{ backgroundColor: R.color, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, gap: 6 }}>
              <RunSign run={run} size={16} />
              <Text className="font-body font-extrabold" style={{ color: "#fff", fontSize: 15 }}>{R.name} run</Text>
            </View>
            <Text className="font-body font-bold" style={{ color: INK, fontSize: 16 }}>
              Slope {screen + 1} of {R.screens}
            </Text>
          </View>
          <View
            ref={area}
            onLayout={measure}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={(e) => {
              measure();
              touch.current = toLocal(e);
            }}
            onResponderMove={(e) => (touch.current = toLocal(e))}
            onResponderRelease={() => (touch.current = null)}
            onResponderTerminate={() => (touch.current = null)}
            style={{ width: W, height: H, borderRadius: 22, overflow: "hidden", alignSelf: "center" }}
          >
            <Hill course={course} W={W} H={H} color={R.color} last={screen + 1 === R.screens} />
            {course.drinks.map((d, i) =>
              d.got ? null : (
                <View key={`d${i}`} pointerEvents="none" style={{ position: "absolute", left: d.x - 11, top: d.y - 15 }}>
                  <Drink />
                </View>
              )
            )}
            {zoom && (
              <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 10, alignItems: "center" }}>
                <Text className="font-display font-bold" style={{ fontSize: 22, color: "#fff", backgroundColor: "#2BA6C8", paddingHorizontal: 14, paddingVertical: 4, borderRadius: 14, overflow: "hidden" }}>Zoom! ⚡</Text>
              </View>
            )}
            {course.trees.map((tr, i) => (
              <View key={i} pointerEvents="none" style={{ position: "absolute", left: tr.x - 14, top: tr.y - 20 }}>
                <Tree />
              </View>
            ))}
            {frame?.skiers.map((s) => (
              <View key={s.id} pointerEvents="none" style={{ position: "absolute", left: s.x - 14, top: s.y - 16 }}>
                <OtherSkier color={s.color} />
              </View>
            ))}
            {frame && (
              <View pointerEvents="none" style={{ position: "absolute", left: frame.x - 17, top: frame.y - 22, opacity: t.current <= 45 && t.current % 8 < 4 ? 0.45 : 1 }}>
                <WearingGrape color={look?.color ?? undefined} sticker={look?.sticker ?? undefined} size={34} outfit={["scarf"]} />
                <View style={{ position: "absolute", left: 3, right: 3, bottom: -3, height: 4, borderRadius: 2, backgroundColor: R.color === "#2A1E30" ? "#C8372F" : R.color }} />
              </View>
            )}
            {phase === "next" && (
              <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: H * 0.38, alignItems: "center" }}>
                <Text className="font-display font-bold" style={{ fontSize: 28, color: "#fff", backgroundColor: R.color, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 18, overflow: "hidden" }}>
                  Nice! On to slope {screen + 2}
                </Text>
              </View>
            )}
          </View>
          <Text className="mt-2 text-center font-body" style={{ color: SUB, fontSize: 14 }}>
            {Platform.OS === "web" ? "Use the arrow keys." : "Hold your finger where you want to go."}
          </Text>
        </View>
      )}

      {(phase === "pick" || phase === "over") && (
        <>
          {over?.won && (
            <View style={{ alignItems: "center", marginBottom: 6 }}>
              <ArtSticker id={partyStickerId("ski-beer")} size={96} />
              <Text className="mt-1 text-center font-body font-bold" style={{ color: INK, fontSize: 16 }}>
                Après-ski! Your beer sticker is in your sticker book.
              </Text>
            </View>
          )}
          {over && (
            <ResultCard
              title={over.won ? `You made it down the ${R.name} run!` : over.why === "tree" ? "Crash! You hit a tree." : "Crash! You ran into a skier."}
              sub={`Score: ${over.score}`}
              pointsEarned={over.pts}
            />
          )}
          <BestRows rows={rows} unit={(n) => `${n}`} top="Top skier" />
          <View style={{ gap: 10 }}>
            {ORDER.map((r) => (
              <Pressable
                key={r}
                onPress={() => void start(r)}
                accessibilityRole="button"
                accessibilityLabel={`${RUNS[r].name} run`}
                className="flex-row items-center justify-center rounded-2xl hover:opacity-90"
                style={{ backgroundColor: RUNS[r].color, paddingVertical: 14, gap: 10 }}
              >
                <RunSign run={r} size={22} />
                <Text className="font-body font-bold" style={{ color: "#fff", fontSize: 18 }}>{RUNS[r].name} run</Text>
              </Pressable>
            ))}
            {!!err && <Text className="text-center font-body" style={{ color: "#B5443A" }}>{err}</Text>}
            {!pass && <PlayFee points={points} game="ski" />}
            <AllScores rows={rows} unit={(n) => `${n}`} />
          </View>
        </>
      )}
    </BoothShell>
  );
}
