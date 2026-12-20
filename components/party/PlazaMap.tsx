import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, Text, useWindowDimensions, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { CREAM, INK } from "@/components/party/ui";
import { CraftTableArt } from "@/components/party/CraftTableArt";
import { ElfBand } from "@/components/party/ElfBand";
import { type Outfit, WearingGrape } from "@/components/WearingGrape";
import { BOOTH_NAME, type Booth, boothDay, boothOpen, type PartyState, PLAZAS } from "@/lib/party";
import { PARTY_HOST, PARTY_ICON, PARTY_ICON_GREY } from "@/lib/partyArt";

export const dayName = (n: number) => (n === 2 ? "Sunday" : n === 3 ? "Monday" : `day ${n}`);

/** The two round plazas. Booths sit on a ring around the center. */
type Look = { color: string | null; sticker: string | null; x?: number; y?: number; marketOutfit?: string[]; marketExpressionPrimary?: string; marketPlutchikEmotion?: string } | null;

export function PlazaMap({ plaza, party, onBooth, still, reveal, me, tips, fillH, children }: { plaza: number; party?: PartyState | null; onBooth?: (b: Booth) => void; still?: boolean; reveal?: boolean; me?: Look; tips?: string[]; fillH?: number; children?: React.ReactNode }) {
  // Tapping an open booth: your grape walks over from the square's entrance
  // first, then you go in (2026-12-16).
  const [go, setGo] = useState<{ b: Booth; x: number; y: number } | null>(null);
  const walk = useRef(new Animated.Value(0)).current;
  const walkTo = (b: Booth, x: number, y: number) => {
    if (go) return;
    setGo({ b, x, y });
    walk.setValue(0);
    Animated.timing(walk, { toValue: 1, duration: 950, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(() => {
      onBooth?.(b);
      setTimeout(() => setGo(null), 400);
    });
  };
  // Opening scene: booths pop in one by one, from the middle of the lane outward.
  const pops = useRef(Array.from({ length: 8 }, () => new Animated.Value(reveal ? 0 : 1))).current;
  const { width } = useWindowDimensions();
  // On a wide web screen the square spreads out (2026-12-20): up to 1040
  // wide and shorter, so it fills the room. U is the size things are drawn at.
  const wide = Platform.OS === "web" && width >= 900 && !still;
  // Phones (2026-12-20): the square goes nearly edge to edge and as tall as
  // the screen allows (fillH), so the party is as big as it can be.
  const fill = !wide && !still && !!fillH;
  const W = wide ? Math.min(width - 80, 1040) : fill ? Math.min(width - 12, 560) : Math.min(width - 36, 524) * (still ? 0.86 : 1);
  const P = PLAZAS[plaza];
  const n = P.ring.length + 1;
  const H = wide ? W * 0.7 : fill ? Math.max(W * 1.42, Math.min(fillH!, W * 1.95)) : W * 1.42;
  const U = wide ? H / 1.42 : W;
  const cx = W / 2;
  const icon = U * (wide ? 0.32 : 0.27);

  // A round market square, a little uneven like a real one, around a big
  // center (the Gift Tree, or the Skating Pond).
  const CY = H * 0.57;
  const R = W * 0.37;
  const RY = H * 0.3;
  const wob = [1, 0.93, 1.05, 0.96, 1.03, 0.94, 1.02];
  const ring = (ang: number) => {
    const k = 1 + 0.035 * Math.sin(ang * 3 + plaza) + 0.02 * Math.cos(ang * 5);
    return { x: cx + Math.cos(ang) * R * k, y: CY + Math.sin(ang) * RY * k };
  };
  // Walkers stroll round the ring.
  const lane = (t: number) => ring(-Math.PI / 2 + t * Math.PI * 2);
  const ringPath = Array.from({ length: 73 }, (_, i) => ring((i / 72) * Math.PI * 2)).map((q, i) => `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(" ") + " Z";
  // A path that curls from the ring in toward the center.
  const curl = Array.from({ length: 90 }, (_, i) => {
    const t = i / 89;
    const ang = -Math.PI / 2 + t * 2.1 * Math.PI;
    const f = 1 - 0.72 * t;
    return { x: cx + Math.cos(ang) * R * f, y: CY + Math.sin(ang) * RY * f };
  })
    .map((q, i) => `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`)
    .join(" ");

  const spots: { b: Booth; x: number; y: number; size: number }[] = [{ b: P.center, x: cx, y: CY, size: icon * 1.4 }];
  const lamps: string[] = [];
  P.ring.forEach((b, i) => {
    const ang = -Math.PI / 2 + (i / P.ring.length) * Math.PI * 2;
    const q = ring(ang);
    const w = wob[i % wob.length];
    spots.push({ b, x: cx + (q.x - cx) * w, y: CY + (q.y - CY) * w, size: icon });
    const l = ring(ang + Math.PI / P.ring.length);
    lamps.push(`<g transform="translate(${l.x.toFixed(1)} ${l.y.toFixed(1)})"><circle cy="-26" r="13" fill="#FFD86B" opacity=".25"/><path d="M0 0 V-22" stroke="#2A1E30" stroke-width="2.5"/><circle cy="-24" r="5" fill="#FFD86B" stroke="#2A1E30" stroke-width="2"/></g>`);
  });
  // String lights swagged between lamp posts.
  const swags = P.ring
    .map((_, i) => {
      const a1 = -Math.PI / 2 + ((i + 0.5) / P.ring.length) * Math.PI * 2;
      const a2 = -Math.PI / 2 + ((i + 1.5) / P.ring.length) * Math.PI * 2;
      const p1 = ring(a1);
      const p2 = ring(a2);
      const mx = (p1.x + p2.x) / 2 + (cx - (p1.x + p2.x) / 2) * 0.12;
      const my = (p1.y + p2.y) / 2 + (CY - (p1.y + p2.y) / 2) * 0.12 + 10;
      const bulbs = [0.2, 0.4, 0.6, 0.8]
        .map((t, k) => {
          const x = (1 - t) * (1 - t) * p1.x + 2 * (1 - t) * t * mx + t * t * p2.x;
          const y = (1 - t) * (1 - t) * (p1.y - 24) + 2 * (1 - t) * t * my + t * t * (p2.y - 24);
          return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="${["#FFD86B", "#F28FA6", "#8FC1E3", "#A8CC8C"][(i + k) % 4]}"/>`;
        })
        .join("");
      return `<path d="M${p1.x.toFixed(1)} ${(p1.y - 24).toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${p2.x.toFixed(1)} ${(p2.y - 24).toFixed(1)}" fill="none" stroke="#2A1E30" stroke-width="1.2" opacity=".5"/>${bulbs}`;
    })
    .join("");
  const tree = (x: number, y: number, sc: number) =>
    `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${sc})"><path d="M0 -26 L14 -4 L8 -4 L18 12 L-18 12 L-8 -4 L-14 -4 Z" fill="#4E7E5C" stroke="#2A1E30" stroke-width="2" stroke-linejoin="round"/><rect x="-3" y="12" width="6" height="6" fill="#8A6446"/><path d="M-8 -6 h16 M-12 6 h24" stroke="#fff" stroke-width="2.5" opacity=".8"/></g>`;
  useEffect(() => {
    if (!reveal) return;
    const mid = (spots.length - 1) / 2;
    const order = spots.map((_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
    Animated.stagger(
      170,
      order.map((i) => Animated.spring(pops[i], { toValue: 1, friction: 5, tension: 70, delay: 900, useNativeDriver: true }))
    ).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal, plaza]);
  const L = squareLook(plaza);
  const plazaEl = { cx, cy: CY, rx: R * 1.24, ry: RY * 1.2 };
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.sky[0]}"/><stop offset="1" stop-color="${L.sky[1]}"/></linearGradient>
<clipPath id="plz"><ellipse cx="${plazaEl.cx}" cy="${plazaEl.cy}" rx="${plazaEl.rx}" ry="${plazaEl.ry}"/></clipPath></defs>
<rect x="0" y="0" width="${W}" height="${H}" rx="${U * 0.07}" fill="${L.ground}"/>
<path d="M0 ${U * 0.07} Q0 0 ${U * 0.07} 0 H${W - U * 0.07} Q${W} 0 ${W} ${U * 0.07} V${H * 0.17} Q${W * 0.75} ${H * 0.2} ${W * 0.5} ${H * 0.175} T0 ${H * 0.18} Z" fill="url(#sky)"/>
${L.backdrop(W, H)}
<circle cx="${W * 0.86}" cy="${H * 0.075}" r="${W * 0.04}" fill="${L.moon}"/>
${L.stars ? `<circle cx="${W * 0.12}" cy="${H * 0.05}" r="1.6" fill="#fff"/><circle cx="${W * 0.34}" cy="${H * 0.1}" r="1.2" fill="#fff"/><circle cx="${W * 0.62}" cy="${H * 0.04}" r="1.6" fill="#fff"/>` : ""}
<ellipse cx="${cx}" cy="${CY}" rx="${R * 1.24}" ry="${RY * 1.2}" fill="${L.plaza}"/>
<g clip-path="url(#plz)">${L.texture(W, H, U)}</g>
<path d="${ringPath}" fill="none" stroke="${L.path}" stroke-width="${U * 0.05}" stroke-linejoin="round"/>
<path d="${ringPath}" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="1 9" stroke-linecap="round"/>
<path d="${curl}" fill="none" stroke="${L.path}" stroke-width="${U * 0.03}" stroke-linecap="round"/>
<path d="${curl}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="1 8" stroke-linecap="round"/>
${L.trees ? `${still ? tree(W * 0.07, H * 0.25, 0.8) : ""}${tree(W * 0.93, H * 0.27, 0.75)}${tree(W * 0.06, H * 0.94, 0.85)}${tree(W * 0.94, H * 0.95, 0.8)}` : ""}
${L.front(W, H)}
${swags}
${lamps.join("")}
</svg>`;

  return (
    <View style={{ width: W, height: H, alignSelf: "center", marginTop: 8 }} pointerEvents={still ? "none" : "auto"}>
      <SvgXml xml={bg} width={W} height={H} style={{ position: "absolute" }} />
      <Walkers lane={lane} W={U} />
      {spots.map(({ b, x, y, size }, i) => {
        const open = party ? boothOpen(party.party, b, party.day) : true;
        const pop = pops[i] ?? pops[0];
        return (
          <Pressable
            key={b}
            onPress={() => (open && !still && onBooth ? walkTo(b, x, y) : onBooth?.(b))}
            disabled={still}
            accessibilityRole="button"
            accessibilityLabel={open || !party ? BOOTH_NAME[b] : `A surprise booth. Opens ${dayName(boothDay(party.party, b))}.`}
            style={{ position: "absolute", left: x - size / 2, top: y - size * 0.62, width: size, alignItems: "center" }}
          >
            <Animated.View style={{ opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] }}>
              {open ? (
                <BoothLife booth={b} size={size}>
                  {b === "craft" ? <CraftTableArt width={size} height={size * (150 / 180)} /> : <SvgXml xml={PARTY_ICON[b]} width={size} height={size * (150 / 180)} />}
                </BoothLife>
              ) : (
                b === "craft" ? <View style={{ opacity: 0.45 }}><CraftTableArt width={size} height={size * (150 / 180)} /></View> : <SvgXml xml={PARTY_ICON_GREY[b]} width={size} height={size * (150 / 180)} />
              )}
            </Animated.View>
            <Animated.View style={{ opacity: pop, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: open ? CREAM : "#D9D3E4", marginTop: -6, maxWidth: size * 1.4 }}>
              <Text className="text-center font-body text-[11px] font-extrabold" style={{ color: open ? INK : "#6B6478" }} numberOfLines={2}>
                {open || !party ? BOOTH_NAME[b] : `🔒 Opens ${dayName(boothDay(party.party, b))}`}
              </Text>
            </Animated.View>
          </Pressable>
        );
      })}
      {!still && (
        // The elf band plays in the square, top left (2026-12-20).
        // Phones: up at the edge of the sky, clear of the top booth, and the
        // bubble comes and goes.
        <View pointerEvents="none" style={{ position: "absolute", left: W * 0.03, top: wide ? H * 0.185 : H * 0.178 - 44, transform: [{ scale: wide ? 1.5 : 0.85 }], transformOrigin: "left top" }}>
          <ElfBand blink={!wide} />
        </View>
      )}
      {!still && <MayorStroll lane={lane} W={W} U={U} tips={tips} />}
      {go && (() => {
        const from = lane(0.5);
        const size = U * 0.1;
        return (
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: -size / 2,
              top: -size * 1.3,
              transform: [
                { translateX: walk.interpolate({ inputRange: [0, 1], outputRange: [from.x, go.x] }) },
                { translateY: walk.interpolate({ inputRange: [0, 1], outputRange: [from.y + size * 0.4, go.y + size * 0.35] }) },
                { rotate: walk.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: ["-5deg", "5deg", "-5deg", "5deg", "-5deg", "0deg"] }) },
              ],
            }}
          >
            <WearingGrape color={me?.color} sticker={me?.sticker} x={me?.x} y={me?.y} size={size} outfit={["scarf", ...(me?.marketOutfit ?? [])] as Outfit[]} emotionPrimary={me?.marketExpressionPrimary} plutchikEmotion={me?.marketPlutchikEmotion} />
          </Animated.View>
        );
      })()}
      <Sky W={W} H={H} U={U} />
      {children && <View style={{ position: "absolute", left: 0, right: 0, bottom: 10, alignItems: "center" }}>{children}</View>}
    </View>
  );
}

// ─── How each square looks ──────────────────────────────────────────────────
type SquareLook = {
  sky: [string, string];
  moon: string;
  stars: boolean;
  ground: string;
  plaza: string;
  path: string;
  trees: boolean;
  /** Behind the square, below the sky (hills, a tree line). */
  backdrop: (W: number, H: number) => string;
  /** Inside the round plaza (cobbles, grass tufts). */
  texture: (W: number, H: number, U: number) => string;
  /** In front, along the bottom (a fence, a wall). */
  front: (W: number, H: number) => string;
};
const none = () => "";
const ORIGINAL: SquareLook = { sky: ["#141433", "#4A3F78"], moon: "#FBEFC0", stars: true, ground: "#EEEAF6", plaza: "#E3DCF0", path: "#D2C7B4", trees: true, backdrop: none, texture: none, front: none };

const cobbles = (W: number, H: number, U: number, fill: string, line: string) => {
  const s = U * 0.05;
  let out = "";
  for (let y = H * 0.2, r = 0; y < H; y += s * 0.75, r++)
    for (let x = (r % 2) * s * 0.5 - s; x < W; x += s) out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(s * 0.9).toFixed(1)}" height="${(s * 0.65).toFixed(1)}" rx="${(s * 0.25).toFixed(1)}" fill="${fill}" stroke="${line}" stroke-width=".8"/>`;
  return out;
};
const tufts = (W: number, H: number, color: string) => {
  let out = "";
  for (let i = 0; i < 70; i++) {
    const x = ((i * 137) % 100) / 100 * W;
    const y = H * 0.22 + (((i * 61) % 100) / 100) * H * 0.75;
    out += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} l2 -6 l2 6 l2 -5 l2 5" fill="none" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>`;
  }
  return out;
};
const picket = (W: number, H: number, color: string) => {
  const y = H * 0.965;
  let out = `<path d="M0 ${(y - 8).toFixed(1)} H${W}" stroke="${color}" stroke-width="3"/><path d="M0 ${(y - 2).toFixed(1)} H${W}" stroke="${color}" stroke-width="3"/>`;
  for (let x = 6; x < W; x += 12) out += `<path d="M${x} ${y + 4} V${y - 14} l3 -4 l3 4 V${y + 4} Z" fill="${color}" stroke="#2A1E30" stroke-width=".8"/>`;
  return out;
};
const hills = (W: number, H: number, c1: string, c2: string) =>
  `<path d="M0 ${H * 0.2} Q${W * 0.2} ${H * 0.13} ${W * 0.45} ${H * 0.19} T${W} ${H * 0.17} V${H * 0.26} H0 Z" fill="${c1}"/><path d="M0 ${H * 0.23} Q${W * 0.35} ${H * 0.18} ${W * 0.65} ${H * 0.22} T${W} ${H * 0.21} V${H * 0.28} H0 Z" fill="${c2}"/>`;
const bunting = (W: number, H: number, colors: string[]) => {
  let out = `<path d="M0 ${H * 0.215} Q${W / 2} ${H * 0.25} ${W} ${H * 0.215}" fill="none" stroke="#2A1E30" stroke-width="1"/>`;
  for (let i = 0, x = 8; x < W - 4; x += 16, i++) {
    const t = x / W;
    const y = H * 0.215 + Math.sin(t * Math.PI) * H * 0.0175;
    out += `<path d="M${x - 5} ${y.toFixed(1)} L${x + 5} ${y.toFixed(1)} L${x} ${(y + 10).toFixed(1)} Z" fill="${colors[i % colors.length]}" stroke="#2A1E30" stroke-width=".6"/>`;
  }
  return out;
};

/**
 * Each square has its own look (2026-12-20, Gigi picked "A"): Market Square
 * is warm cobblestones under bunting; Village Green is a lawn with snowy
 * hills behind it and a white picket fence in front.
 */
function squareLook(plaza: number): SquareLook {
  return plaza === 0
    ? { ...ORIGINAL, ground: "#EADBC8", plaza: "#DCC6AA", path: "#B99A78", texture: (W, H, U) => cobbles(W, H, U, "#E5D2BA", "#B99A78"), backdrop: (W, H) => bunting(W, H, ["#B5443A", "#FFD86B", "#4E7E5C"]) }
    : { ...ORIGINAL, sky: ["#1E2B4F", "#5C7BA8"], ground: "#E6F0E1", plaza: "#C7DFBC", path: "#D9CBB0", texture: (W, H) => tufts(W, H, "#8DB57F"), backdrop: (W, H) => hills(W, H, "#B8D2AE", "#D5E6CD"), front: (W, H) => picket(W, H, "#FFFFFF") };
}

/**
 * Mayor Vienka strolls round the square now and then (2026-12-16): she walks
 * part of the ring, stops to talk, and leaves, then comes back a while later.
 * Most visits (7 in 10, 2026-12-20) she suggests an open booth you haven't
 * filled on your card yet; otherwise, or when your card is full, "Ahoj!".
 */
function MayorStroll({ lane, W, U, tips }: { lane: (t: number) => { x: number; y: number }; W: number; U: number; tips?: string[] }) {
  const t = useRef(new Animated.Value(0)).current;
  const step = useRef(new Animated.Value(0)).current;
  const say = useRef(new Animated.Value(0)).current;
  const [line, setLine] = useState("Ahoj!");
  const tipsRef = useRef(tips);
  tipsRef.current = tips;
  useEffect(() => {
    let alive = true;
    let pass: Animated.CompositeAnimation | null = null;
    const STOP = 0.42;
    const run = (wait: number) => {
      const list = tipsRef.current ?? [];
      const tip = list.length && Math.random() < 0.7 ? list[Math.floor(Math.random() * list.length)] : null;
      setLine(tip ?? "Ahoj!");
      const talk = tip ? 5200 : 2600;
      t.setValue(0);
      pass = Animated.sequence([
        Animated.delay(wait),
        Animated.timing(t, { toValue: STOP, duration: 6700, easing: Easing.linear, useNativeDriver: true }),
        // She stops to talk, then walks on.
        Animated.timing(say, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.delay(talk),
        Animated.timing(say, { toValue: 0, duration: 300, useNativeDriver: true }),
        Animated.timing(t, { toValue: 1, duration: 9300, easing: Easing.linear, useNativeDriver: true }),
      ]);
      pass.start(({ finished }) => {
        if (alive && finished) run(30000);
      });
    };
    run(7000);
    const b = Animated.loop(
      Animated.sequence([
        Animated.timing(step, { toValue: 1, duration: 320, useNativeDriver: true }),
        Animated.timing(step, { toValue: 0, duration: 320, useNativeDriver: true }),
      ])
    );
    b.start();
    return () => {
      alive = false;
      pass?.stop();
      b.stop();
    };
  }, [t, step, say]);
  const size = U * 0.15;
  const h = size * (128 / 120);
  const N = 16;
  const ins = Array.from({ length: N + 1 }, (_, i) => i / N);
  // She walks the lower half of the ring, left to right, past the front booths.
  const pts = ins.map((u) => lane(0.75 - u * 0.5));
  const long = line.length > 8;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: -size / 2,
        top: -h * 0.95,
        opacity: t.interpolate({ inputRange: [0, 0.04, 0.96, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateX: t.interpolate({ inputRange: ins, outputRange: pts.map((p) => p.x) }) },
          { translateY: t.interpolate({ inputRange: ins, outputRange: pts.map((p) => p.y) }) },
          { translateY: step.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) },
          { rotate: step.interpolate({ inputRange: [0, 1], outputRange: ["-3deg", "3deg"] }) },
        ],
      }}
    >
      <Animated.View
        style={{
          position: "absolute",
          // A tip is wider, so it sits above her, centered on the square.
          left: long ? size / 2 - Math.min(W * 0.26, 170) : size * 0.55,
          top: long ? -size * 0.75 : -size * 0.3,
          width: long ? Math.min(W * 0.52, 340) : undefined,
          opacity: say,
          backgroundColor: CREAM,
          borderRadius: 12,
          paddingHorizontal: 8,
          paddingVertical: 4,
          borderWidth: 1.5,
          borderColor: INK,
        }}
      >
        <Text className={`font-body font-extrabold ${long ? "text-center text-[12px]" : "text-[11px]"}`} style={{ color: INK }}>
          {line}
        </Text>
      </Animated.View>
      <SvgXml xml={PARTY_HOST.mayor} width={size} height={h} />
    </Animated.View>
  );
}


// ─── Each booth's own little animation (from the prototype) ─────────────────
type Fx = "sway" | "steam" | "smoke" | "glide" | "flash" | "glow" | "hop" | "twinkle" | "bubble" | "wave";
const FX: Record<Booth, Fx[]> = {
  gifts: ["twinkle", "sway"],
  santa: ["hop"],
  soup: ["steam"],
  gluhwein: ["steam"],
  fondue: ["bubble"],
  cheese: ["steam"],
  cabin: ["smoke", "glow"],
  match: ["hop"],
  wish: ["glow"],
  center: ["wave"],
  booth: ["flash"],
  trivia: ["wave"],
  rink: ["glide"],
  craft: ["twinkle"],
};

function useLoop(ms: number, delay = 0) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true })]));
    l.start();
    return () => l.stop();
  }, [v, ms, delay]);
  return v;
}

function Puff({ size, x, color, delay, rise = 0.32 }: { size: number; x: number; color: string; delay: number; rise?: number }) {
  const v = useLoop(2000, delay);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: x,
        top: size * 0.12,
        width: size * 0.09,
        height: size * 0.09,
        borderRadius: size,
        backgroundColor: color,
        opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.85, 0] }),
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -size * rise] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.6] }) }],
      }}
    />
  );
}

export function BoothLife({ booth, size, children }: { booth: Booth; size: number; children: React.ReactNode }) {
  const fx = FX[booth] ?? [];
  const swing = useLoop(2600);
  const fast = useLoop(1300);
  const slow = useLoop(3200);
  const has = (f: Fx) => fx.includes(f);
  const transforms: object[] = [];
  if (has("sway") || has("wave")) transforms.push({ rotate: swing.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["-2.5deg", "2.5deg", "-2.5deg"] }) });
  if (has("hop")) transforms.push({ translateY: fast.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -5, 0] }) });
  if (has("glide")) transforms.push({ translateX: slow.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-6, 6, -6] }) });
  if (!transforms.length) transforms.push({ translateY: slow.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -3, 0] }) });
  return (
    <View style={{ width: size, height: size * (150 / 180) }}>
      {has("glow") && (
        <Animated.View
          pointerEvents="none"
          style={{ position: "absolute", left: size * 0.15, top: size * 0.05, width: size * 0.7, height: size * 0.7, borderRadius: size, backgroundColor: "#FFD86B", opacity: fast.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.08, 0.32, 0.08] }) }}
        />
      )}
      <Animated.View style={{ transform: transforms as never }}>{children}</Animated.View>
      {has("steam") && [0, 1, 2].map((i) => <Puff key={i} size={size} x={size * (0.42 + i * 0.07)} color="#FFFFFF" delay={i * 600} />)}
      {has("smoke") && [0, 1].map((i) => <Puff key={i} size={size} x={size * 0.62} color="#E8E2F2" delay={i * 1000} rise={0.4} />)}
      {has("bubble") && [0, 1, 2].map((i) => <Puff key={i} size={size} x={size * (0.38 + i * 0.1)} color="#8A5A3A" delay={i * 500} rise={0.18} />)}
      {has("twinkle") &&
        [0, 1, 2, 3].map((i) => (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: "absolute",
              left: size * [0.38, 0.58, 0.45, 0.62][i],
              top: size * [0.22, 0.32, 0.45, 0.52][i],
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: ["#FFD86B", "#F28FA6", "#8FC1E3", "#fff"][i],
              opacity: (i % 2 ? fast : slow).interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.2, 1, 0.2] }),
            }}
          />
        ))}
      {has("flash") && (
        <Animated.View
          pointerEvents="none"
          style={{ position: "absolute", left: size * 0.3, top: size * 0.1, width: size * 0.4, height: size * 0.4, borderRadius: size, backgroundColor: "#fff", opacity: slow.interpolate({ inputRange: [0, 0.82, 0.86, 0.92, 1], outputRange: [0, 0, 0.95, 0, 0] }) }}
        />
      )}
    </View>
  );
}

// ─── Things passing by on the map ───────────────────────────────────────────

/** Little grapes strolling down the lane, in different colors. */
function Walkers({ lane, W }: { lane: (t: number) => { x: number; y: number }; W: number }) {
  const walkers: { color: string; dur: number; delay: number; sticker: string | null; outfit: Outfit[] }[] = [
    { color: "#F2A7BD", dur: 22000, delay: 0, sticker: "party:christmas-2026:gingerbread", outfit: ["santa", "skates"] },
    { color: "#B5D68E", dur: 30000, delay: 6000, sticker: null, outfit: ["scarf", "gift"] },
    { color: "#A9CFEA", dur: 20000, delay: 12000, sticker: "party:christmas-2026:candle", outfit: ["scarf", "skates"] },
    { color: "#F2D27A", dur: 33000, delay: 18000, sticker: null, outfit: ["antlers"] },
  ];
  return (
    <>
      {walkers.map((w, i) => (
        <Walker key={i} lane={lane} size={W * 0.085} {...w} reverse={i % 2 === 1} />
      ))}
    </>
  );
}

function Walker({ lane, size, color, dur, delay, sticker, reverse, outfit }: { lane: (t: number) => { x: number; y: number }; size: number; color: string; dur: number; delay: number; sticker: string | null; reverse?: boolean; outfit: Outfit[] }) {
  const skating = outfit.includes("skates");
  const t = useRef(new Animated.Value(0)).current;
  const step = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(t, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true }), Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: true })]));
    const b = Animated.loop(Animated.sequence([Animated.timing(step, { toValue: 1, duration: outfit.includes("skates") ? 700 : 260, useNativeDriver: true }), Animated.timing(step, { toValue: 0, duration: outfit.includes("skates") ? 700 : 260, useNativeDriver: true })]));
    a.start();
    b.start();
    return () => {
      a.stop();
      b.stop();
    };
  }, [t, step, dur, delay, outfit]);
  const N = 24;
  const ins = Array.from({ length: N + 1 }, (_, i) => i / N);
  const pts = ins.map((u) => lane(reverse ? 1 - u : u));
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: -size / 2,
        top: -size * 1.3,
        opacity: t.interpolate({ inputRange: [0, 0.03, 0.97, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateX: t.interpolate({ inputRange: ins, outputRange: pts.map((p) => p.x) }) },
          { translateY: t.interpolate({ inputRange: ins, outputRange: pts.map((p) => p.y) }) },
          // Walkers bob with each step; skaters lean and glide.
          { translateY: step.interpolate({ inputRange: [0, 1], outputRange: skating ? [0, 0] : [0, -2] }) },
          { rotate: step.interpolate({ inputRange: [0, 1], outputRange: skating ? ["-9deg", "9deg"] : ["-4deg", "4deg"] }) },
        ],
      }}
    >
      <WearingGrape color={color} sticker={sticker} size={size} outfit={outfit} />
    </Animated.View>
  );
}

/** A sleigh flying over now and then, and snow drifting down. */
function Sky({ W, H, U }: { W: number; H: number; U: number }) {
  const sleigh = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.delay(3500), Animated.timing(sleigh, { toValue: 1, duration: 7000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }), Animated.timing(sleigh, { toValue: 0, duration: 0, useNativeDriver: true }), Animated.delay(9000)]));
    a.start();
    return () => a.stop();
  }, [sleigh]);
  const flakes = Array.from({ length: 10 }, (_, i) => i);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: W, height: H, overflow: "hidden", borderRadius: U * 0.08 }}>
      {flakes.map((i) => (
        <Flake key={i} x={((i * 41) % 100) / 100 * W} H={H} delay={i * 900} dur={9000 + (i % 3) * 2500} />
      ))}
      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          top: H * 0.02,
          transform: [
            { translateX: sleigh.interpolate({ inputRange: [0, 1], outputRange: [-W * 0.4, W * 1.1] }) },
            { translateY: sleigh.interpolate({ inputRange: [0, 0.5, 1], outputRange: [H * 0.1, 0, H * 0.06] }) },
            { rotate: "-8deg" },
          ],
        }}
      >
        {PARTY_ICON.santa ? <SvgXml xml={PARTY_ICON.santa} width={U * 0.3} height={U * 0.25} /> : null}
      </Animated.View>
    </View>
  );
}

function Flake({ x, H, delay, dur }: { x: number; H: number; delay: number; dur: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true })]));
    a.start();
    return () => a.stop();
  }, [v, delay, dur]);
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: x,
        top: -8,
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: "#fff",
        opacity: 0.8,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, H + 16] }) }, { translateX: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 10, 0] }) }],
      }}
    />
  );
}
