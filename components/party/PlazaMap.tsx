import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { CREAM, INK } from "@/components/party/ui";
import { CraftTableArt } from "@/components/party/CraftTableArt";
import { ElfBand } from "@/components/party/ElfBand";
import { type Outfit, WearingGrape } from "@/components/WearingGrape";
import { BOOTH_NAME, BOOTH_SHORT, type Booth, boothDay, boothOpen, type PartyState, PLAZAS } from "@/lib/party";
import { PARTY_HOST, PARTY_ICON, PARTY_ICON_GREY } from "@/lib/partyArt";
import { GROUND, pathAt, sceneFor, sceneSvg, SKIER_WALKING, spotFor, stageFor } from "@/lib/partyScene";

export const dayName = (n: number) => (n === 2 ? "Sunday" : n === 3 ? "Monday" : `day ${n}`);

type Look = { color: string | null; sticker: string | null; x?: number; y?: number; marketOutfit?: string[]; marketExpressionPrimary?: string; marketPlutchikEmotion?: string } | null;

/**
 * The two party squares (redrawn 2026-12-21). The picture fills the box it is
 * given, edge to edge; `top` is the phone's status bar, so the houses stay
 * clear of the back arrow. The art and where the booths stand are in
 * lib/partyScene.ts. `still` is the small map in the Mayor's guide.
 */
export function PlazaMap({
  plaza,
  party,
  onBooth,
  still,
  reveal,
  me,
  tips,
  startHere,
  width,
  height,
  top = 0,
}: {
  plaza: number;
  party?: PartyState | null;
  onBooth?: (b: Booth) => void;
  still?: boolean;
  reveal?: boolean;
  me?: Look;
  tips?: string[];
  /** A booth to mark with a bouncing "Start here" sign (the Soup Kitchen for newcomers). */
  startHere?: Booth;
  width: number;
  height: number;
  top?: number;
}) {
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
  const P = PLAZAS[plaza];

  // One drawing unit is k points. A 390 wide phone is 1 to 1. Short phones and
  // wide screens draw a little smaller and get more square on the sides.
  const k = Math.min(width / 390, height / 700);
  const s = useMemo(() => sceneFor(width / k, height / k, still ? 104 : top / k + 143), [width, height, k, still, top]);
  // After the big storm the mountain shows up behind the Village Green (2026-12-26).
  const snow = !!party && boothOpen(party.party, "ski", party.day);
  const bg = useMemo(() => sceneSvg(s, plaza, snow), [s, plaza, snow]);
  const U = 390 * k;
  const lane = (t: number) => {
    const q = pathAt(s, t);
    return { x: q.x * k, y: q.y * k };
  };
  const spots = [P.center, ...P.ring].map((b) => ({ b, ...spotFor(s, plaza, b) }));
  const stage = stageFor(s, plaza);
  const elf = 37;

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

  return (
    <View style={{ width, height, alignSelf: "center", overflow: "hidden" }} pointerEvents={still ? "none" : "auto"}>
      <SvgXml xml={bg} width={width} height={height} style={{ position: "absolute" }} />
      {!still && <Walkers lane={lane} W={U} />}
      {!still && plaza === 1 && <Skiers W={width} y={(s.G - 6) * k} size={30 * k} />}
      {!still && (
        // The band plays on its stage in the top left corner of the square:
        // one elf on Saturday, two on Sunday, all three on Monday.
        <View style={{ position: "absolute", left: stage.x * k, top: (stage.feet - elf * 1.375) * k }}>
          <ElfBand count={party?.day ?? 1} size={elf * k} />
        </View>
      )}
      {spots.map(({ b, x, y, size: full }, i) => {
        const open = party ? boothOpen(party.party, b, party.day) : true;
        const pop = pops[i] ?? pops[0];
        const size = full * k * (open ? 1 : 0.86);
        const art = size * (150 / 180);
        const day = party ? dayName(boothDay(party.party, b)) : "";
        // Room for the longest name on one line, whatever the booth's size.
        const box = Math.max(size, 172 * k);
        return (
          <Pressable
            key={b}
            onPress={() => (open && !still && onBooth ? walkTo(b, x * k, y * k + art / 2) : onBooth?.(b))}
            disabled={still}
            accessibilityRole="button"
            accessibilityLabel={open || !party ? BOOTH_NAME[b] : `A surprise booth. Opens ${day}.`}
            style={{ position: "absolute", left: x * k - box / 2, top: y * k, width: box, alignItems: "center" }}
          >
            {startHere === b && !still && <StartHereSign k={k} />}
            <Animated.View style={{ opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] }}>
              {open ? (
                <BoothLife booth={b} size={size}>
                  {b === "craft" ? <CraftTableArt width={size} height={art} /> : <SvgXml xml={PARTY_ICON[b]} width={size} height={art} />}
                </BoothLife>
              ) : (
                <View style={{ opacity: 0.7 }}>{b === "craft" ? <CraftTableArt width={size} height={art} /> : <SvgXml xml={PARTY_ICON_GREY[b]} width={size} height={art} />}</View>
              )}
            </Animated.View>
            <Animated.Text
              style={{
                opacity: pop,
                fontFamily: "Roboto",
                textAlign: "center",
                maxWidth: 122 * k,
                minWidth: b === "center" ? undefined : box,
                fontSize: 19 * k,
                lineHeight: 23 * k,
                fontWeight: open ? "700" : "500",
                color: open ? INK : "#54474A",
                textShadowColor: GROUND[plaza],
                textShadowOffset: { width: 0, height: 0 },
                textShadowRadius: 6 * k,
              }}
            >
              {open || !party ? BOOTH_SHORT[b] : day}
            </Animated.Text>
          </Pressable>
        );
      })}
      {!still && <MayorStroll lane={lane} W={width} U={U} tips={tips} />}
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
      {!still && <Sky W={width} H={height} U={U} />}
    </View>
  );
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
          left: long ? size / 2 - Math.min(W * 0.32, 170) : size * 0.55,
          bottom: long ? h * 0.95 : undefined,
          top: long ? undefined : -size * 0.3,
          width: long ? Math.min(W * 0.64, 340) : undefined,
          opacity: say,
          backgroundColor: CREAM,
          borderRadius: 12,
          paddingHorizontal: 8,
          paddingVertical: 4,
          borderWidth: 1.5,
          borderColor: INK,
        }}
      >
        <Text className={`font-body font-extrabold ${long ? "text-center text-[16px]" : "text-[15px]"}`} style={{ color: INK }}>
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
  fries: ["steam"],
  ski: ["glide"],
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

const GLOW = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#FFD86B" stop-opacity=".6"/><stop offset="1" stop-color="#FFD86B" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="50" fill="url(#glow)"/></svg>`;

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
        // Soft edges, so it reads as light and not as a yellow disc.
        <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: -size * 0.08, opacity: fast.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.35, 0.8, 0.35] }) }}>
          <SvgXml xml={GLOW} width={size} height={size} />
        </Animated.View>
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

/** Two little grapes strolling round the path. */
function Walkers({ lane, W }: { lane: (t: number) => { x: number; y: number }; W: number }) {
  const walkers: { color: string; dur: number; delay: number; sticker: string | null; outfit: Outfit[] }[] = [
    { color: "#F2A7BD", dur: 22000, delay: 0, sticker: "party:christmas-2026:gingerbread", outfit: ["santa", "skates"] },
    { color: "#B5D68E", dur: 30000, delay: 6000, sticker: null, outfit: ["scarf", "gift"] },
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

/** A skier walking across the far hill on the Village Green, skis on their shoulders (2026-12-26). */
function Skiers({ W, y, size }: { W: number; y: number; size: number }) {
  return (
    <>
      {/* One walker; the other skier stands at the side (max two on the page). */}
      <Skier W={W} y={y} size={size} dur={26000} delay={2000} />
    </>
  );
}

function Skier({ W, y, size, dur, delay, reverse }: { W: number; y: number; size: number; dur: number; delay: number; reverse?: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  const step = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(t, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true }), Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: true })]));
    const b = Animated.loop(Animated.sequence([Animated.timing(step, { toValue: 1, duration: 380, useNativeDriver: true }), Animated.timing(step, { toValue: 0, duration: 380, useNativeDriver: true })]));
    a.start();
    b.start();
    return () => {
      a.stop();
      b.stop();
    };
  }, [t, step, dur, delay]);
  const from = reverse ? W + size : -size;
  const to = reverse ? -size : W + size;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 0,
        top: y - size * 1.2,
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) },
          { translateY: step.interpolate({ inputRange: [0, 1], outputRange: [0, -1.5] }) },
          { scaleX: reverse ? -1 : 1 },
        ],
      }}
    >
      <SvgXml xml={SKIER_WALKING} width={size} height={size * 1.2} />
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
  const flakes = Array.from({ length: 6 }, (_, i) => i);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: W, height: H, overflow: "hidden" }}>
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

/** A gold sign that bobs over the booth where newcomers start (2026-12-26). */
function StartHereSign({ k }: { k: number }) {
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 600, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [bob]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: -46 * k,
        zIndex: 5,
        alignItems: "center",
        transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -7 * k] }) }],
      }}
    >
      <View style={{ backgroundColor: "#FFD86B", borderRadius: 999, paddingHorizontal: 14 * k, paddingVertical: 6 * k, borderWidth: 2, borderColor: "#2E2416" }}>
        <Text style={{ fontFamily: "Roboto", fontWeight: "800", fontSize: 16 * k, color: "#2E2416" }}>START HERE</Text>
      </View>
      <Text style={{ fontSize: 20 * k, lineHeight: 22 * k, color: "#FFD86B", textShadowColor: "#2E2416", textShadowRadius: 3 }}>▼</Text>
    </Animated.View>
  );
}
