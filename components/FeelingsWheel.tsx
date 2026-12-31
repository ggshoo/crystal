import type { CSSProperties, PointerEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { G, Path, Svg, Text as SvgText } from "react-native-svg";

import { tintOnWhite } from "@/lib/color";
import { EMOTIONS } from "@/lib/emotions";
import { currentScene } from "@/lib/scene";

/**
 * Crystal — the feelings wheel journey (Geoffrey Roberts wheel).
 *
 * One wheel, rings at the reference picture's radii. The 7 core feelings
 * get equal slices; each ring splits its parent evenly (see LAYOUT).
 *
 *   1. Only the inner wheel shows, filling the view.
 *   2. Tap a core feeling: its middle ring fans out from that slice only, and
 *      the view zooms in on that part of the wheel.
 *   3. Tap a middle feeling: the outer ring fans out (the rest of that core
 *      feeling's outer ring shows faded), and the view zooms in again on the
 *      chosen branch.
 *   4. Tap an outer feeling to choose it. "← back" steps out one level.
 *
 * Zooming animates the SVG viewBox, so text stays sharp and taps land where
 * they look.
 */

type Selection = { primary?: string; secondary?: string; tertiary?: string };

type Props = Selection & {
  /** Width and height of the wheel view in px. */
  size: number;
  onChange: (sel: Selection) => void;
  /** Mouse only: what's being hovered, so the title can follow along. */
  onPreview?: (sel: Selection) => void;
};

const INK = "#2E2416";
const FADED_INK = "#8A7D6B";
const EDGE = "#FFF8EB";
const visualEdges = { strokeLinejoin: "round", strokeOpacity: 0.8 } as const;
const FONT = "Roboto, system-ui, sans-serif";

/**
 * On phones, SVG text needs the exact loaded face ("Roboto_Bold"). A font
 * list like FONT makes iOS fall back and space letters badly, e.g. the
 * "st" in Disgusted overlapping (2026-12-09).
 */
const wheelFont = (bold?: boolean) =>
  Platform.OS === "web"
    ? { fontFamily: FONT, fontWeight: bold ? "700" : "500" }
    : { fontFamily: bold ? "Roboto_Bold" : "Roboto_Medium" };
const CHAR_W = 0.56; // average Roboto glyph width as a share of font size

// World coordinates: wheel centred at (0, 0), outer radius 100. Ring radii
// follow the reference picture.
const R3 = 100; // outer edge
const R2 = 77; // middle ring outer edge
const R1 = 52; // inner wheel edge (bigger 2026-12-02)

const rad = (d: number) => (d * Math.PI) / 180;

/**
 * Angles for every slice of every ring. The 7 core feelings get equal slices
 * (decided 2026-11-29: sizing by outer-feeling count looked lopsided), and
 * each ring splits its parent slice evenly. Fearful starts at 12 o'clock.
 */
const CORE = 360 / EMOTIONS.length;
const LAYOUT = (() => {
  const start = -90 - EMOTIONS.findIndex((e) => e.slug === "fearful") * CORE;
  return EMOTIONS.map((p, pi) => {
    const p0 = start + pi * CORE;
    const sw = CORE / p.secondaries.length;
    const secondaries = p.secondaries.map((s, si) => {
      const s0 = p0 + si * sw;
      const tw = sw / s.tertiaries.length;
      const tertiaries = s.tertiaries.map((t, ti) => ({
        t,
        a0: s0 + ti * tw,
        a1: s0 + (ti + 1) * tw,
      }));
      return { s, a0: s0, a1: s0 + sw, tertiaries };
    });
    return { p, a0: p0, a1: p0 + CORE, secondaries };
  });
})();

function sector(r0: number, r1: number, a0: number, a1: number) {
  const large = a1 - a0 > 180 ? 1 : 0;
  const pt = (r: number, a: number) =>
    `${r * Math.cos(rad(a))} ${r * Math.sin(rad(a))}`;
  if (r0 === 0) {
    return `M 0 0 L ${pt(r1, a0)} A ${r1} ${r1} 0 ${large} 1 ${pt(r1, a1)} Z`;
  }
  return `M ${pt(r1, a0)} A ${r1} ${r1} 0 ${large} 1 ${pt(r1, a1)} L ${pt(r0, a1)} A ${r0} ${r0} 0 ${large} 0 ${pt(r0, a0)} Z`;
}

type Box = { x: number; y: number; w: number };

/** Square viewBox around the ring band r0..r1 between angles a0..a1. */
function frame(r0: number, r1: number, a0: number, a1: number, pad: number): Box {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = a0 + ((a1 - a0) * i) / 24;
    for (const r of [r0, r1]) {
      xs.push(r * Math.cos(rad(a)));
      ys.push(r * Math.sin(rad(a)));
    }
  }
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const side = Math.max(maxX - minX, maxY - minY) * (1 + pad);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return { x: cx - side / 2, y: cy - side / 2, w: side };
}

/** The smallest square box that holds both boxes. */
function union(a: Box, b: Box): Box {
  const minX = Math.min(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxX = Math.max(a.x + a.w, b.x + b.w);
  const maxY = Math.max(a.y + a.w, b.y + b.w);
  const side = Math.max(maxX - minX, maxY - minY);
  return { x: (minX + maxX) / 2 - side / 2, y: (minY + maxY) / 2 - side / 2, w: side };
}

/** Smoothly animate between viewBoxes. */
function useAnimatedBox(target: Box, ms = 650): Box {
  const [box, setBox] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    const start = Date.now();
    let raf = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / ms);
      const e = 1 - Math.pow(1 - t, 3); // ease-out cubic
      const lerp = (a: number, b: number) => a + (b - a) * e;
      const next = {
        x: lerp(from.x, target.x),
        y: lerp(from.y, target.y),
        w: lerp(from.w, target.w),
      };
      current.current = next;
      setBox(next);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.x, target.y, target.w]);
  return box;
}

/**
 * Text running outward along a slice, like the picture, flipped on the left
 * half so it never reads upside down. Sizes are in world units.
 */
function RadialLabel(props: {
  r0: number;
  r1: number;
  angle: number;
  text: string;
  font: number;
  bold?: boolean;
  fill?: string;
}) {
  const { r0, r1, angle, text, font, bold, fill = INK } = props;
  const rm = (r0 + r1) / 2;
  const x = rm * Math.cos(rad(angle));
  const y = rm * Math.sin(rad(angle));
  const norm = ((angle % 360) + 360) % 360;
  const rot = norm > 90 && norm < 270 ? angle + 180 : angle;
  return (
    <SvgText
      x={x}
      y={y}
      dy={font * 0.35}
      fill={fill}
      fontSize={font}
      {...wheelFont(bold)}
      textAnchor="middle"
      transform={`rotate(${rot} ${x} ${y})`}
      pointerEvents="none"
    >
      {text}
    </SvgText>
  );
}

/** Largest world font so `text` fits a band `len` long and a slice `width` wide. */
const fit = (text: string, len: number, width: number) =>
  Math.min(len / (text.length * CHAR_W), width * 0.62);

/** True on devices with a mouse, where the wheel can be explored by hover. */
export function wheelCanHover(): boolean {
  return (
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches
  );
}

export function FeelingsWheel(props: Props) {
  // With a mouse: the whole wheel, explored by hovering (2026-12-02).
  // Touch: tap a slice to zoom in, one ring at a time.
  if (wheelCanHover()) return <HoverWheel {...props} />;
  return <TapWheel {...props} />;
}

function TapWheel({
  size,
  primary,
  secondary,
  tertiary,
  onChange,
}: Props) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [pressed, setPressed] = useState<string | null>(null);
  const P = LAYOUT.find((l) => l.p.slug === primary);
  const S = P?.secondaries.find((l) => l.s.slug === secondary);

  // Where to look: whole inner wheel, then the chosen core slice, then the
  // chosen branch (with a little of its neighbours for context).
  const top = R1 * 1.04;
  const target: Box = S
    ? frame(R1 - 4, R3 + 1, S.a0 - (S.a1 - S.a0) * 0.15, S.a1 + (S.a1 - S.a0) * 0.15, 0.06)
    : P
      ? frame(0, R2, P.a0, P.a1, 0.08)
      : { x: -top, y: -top, w: top * 2 };
  const box = useAnimatedBox(target);

  // Screen px → world units at the level we're zooming to, so text lands at
  // a comfortable on-screen size.
  const px = (n: number) => (n * target.w) / size;

  const press = (id: string) => ({
    ...(Platform.OS === "web" && {
      onPointerEnter: (event: PointerEvent<SVGGElement>) => {
        if (event.pointerType === "mouse") setHovered(id);
      },
      onPointerLeave: () => setHovered((current) => (current === id ? null : current)),
    }),
    onPressIn: () => setPressed(id),
    onPressOut: () => setPressed(null),
  });

  // Move the artwork over a stationary hit area so hovering near an edge stays stable.
  const lift = (id: string, angle: number): { style?: CSSProperties } => {
    if (Platform.OS !== "web") return {};
    const distance = hovered === id ? (box.w / size) * 4 : 0;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return {
      style: {
        transform: reduceMotion
          ? undefined
          : `translate(${distance * Math.cos(rad(angle))}px, ${distance * Math.sin(rad(angle))}px)`,
        transition: reduceMotion ? undefined : "transform 360ms ease-out",
      },
    };
  };

  return (
    <View style={{ width: size, alignItems: "center" }}>
      <View
        style={{
          width: size,
          height: size,
          overflow: "hidden",
          borderRadius: P ? 32 : size / 2,
        }}
      >
        <Svg
          width={size}
          height={size}
          viewBox={`${box.x} ${box.y} ${box.w} ${box.w}`}
        >
          {/* Inner wheel: labels run along each slice, one shared size */}
          {(() => {
            const band = R1 * 0.62;
            const font = Math.min(
              px(18),
              ...LAYOUT.map(({ p, a0, a1 }) =>
                fit(p.name, band, R1 * 0.6 * rad(a1 - a0))
              )
            );
            return LAYOUT.map(({ p, a0, a1 }) => {
              const chosen = p.slug === primary;
              const faded = !!P && !chosen;
              const id = `p:${p.slug}`;
              return (
                <G
                  key={p.slug}
                  onPress={() => onChange({ primary: p.slug })}
                  {...press(id)}
                >
                  <G pointerEvents="none" {...lift(id, (a0 + a1) / 2)}>
                    <Path
                      d={sector(0, R1, a0, a1)}
                      fill={faded ? tintOnWhite(p.color, 0.3) : tintOnWhite(p.color, 0.82)}
                      opacity={pressed === id ? 0.8 : 1}
                      stroke={EDGE}
                      {...visualEdges}
                      strokeWidth={0.32}
                    />
                    <RadialLabel
                      r0={R1 * 0.3}
                      r1={R1 * 0.95}
                      angle={(a0 + a1) / 2}
                      text={p.name}
                      font={font}
                      bold
                      fill={faded ? FADED_INK : INK}
                    />
                  </G>
                  <Path d={sector(0, R1, a0, a1)} fill="transparent" />
                </G>
              );
            });
          })()}

          {/* Middle ring: fans out from the chosen core feeling only */}
          {P &&
            (() => {
              const font = Math.min(
                px(20),
                ...P.secondaries.map(({ s, a0, a1 }) =>
                  fit(s.name, (R2 - R1) * 0.86, ((R1 + R2) / 2) * rad(a1 - a0))
                )
              );
              return P.secondaries.map(({ s, a0, a1 }) => {
                const chosen = s.slug === secondary;
                const faded = !!S && !chosen;
                const id = `s:${s.slug}`;
                return (
                  <G
                    key={s.slug}
                    onPress={() =>
                      onChange({ primary: P.p.slug, secondary: s.slug })
                    }
                    {...press(id)}
                  >
                    <G pointerEvents="none" {...lift(id, (a0 + a1) / 2)}>
                      <Path
                        d={sector(R1, R2, a0, a1)}
                        fill={
                          chosen
                            ? tintOnWhite(P.p.color, 0.82)
                            : faded
                              ? tintOnWhite(P.p.color, 0.22)
                              : tintOnWhite(P.p.color, 0.45)
                        }
                        opacity={pressed === id ? 0.8 : 1}
                        stroke={EDGE}
                        {...visualEdges}
                        strokeWidth={0.3}
                      />
                      <RadialLabel
                        r0={R1}
                        r1={R2}
                        angle={(a0 + a1) / 2}
                        text={s.name}
                        font={font}
                        bold={chosen}
                        fill={faded ? FADED_INK : INK}
                      />
                    </G>
                    <Path d={sector(R1, R2, a0, a1)} fill="transparent" />
                  </G>
                );
              });
            })()}

          {/* Outer ring: fans out from the chosen middle feeling */}
          {P &&
            S &&
            (() => {
              // Size to the chosen branch; faded neighbours may be smaller.
              const branch = S.tertiaries;
              const font = Math.min(
                px(20),
                ...branch.map(({ t, a0, a1 }) =>
                  fit(t.name, (R3 - R2) * 0.86, ((R2 + R3) / 2) * rad(a1 - a0))
                )
              );
              return P.secondaries.flatMap(({ s, tertiaries }) =>
                tertiaries.map(({ t, a0, a1 }) => {
                  const inBranch = s.slug === secondary;
                  const chosen = inBranch && t.slug === tertiary;
                  const id = `t:${s.slug}:${t.slug}`;
                  return (
                    <G
                      key={id}
                      onPress={() =>
                        onChange({
                          primary: P.p.slug,
                          secondary: s.slug,
                          tertiary: t.slug,
                        })
                      }
                      {...press(id)}
                    >
                      <G pointerEvents="none" {...lift(id, (a0 + a1) / 2)}>
                        <Path
                          d={sector(R2, R3, a0, a1)}
                          fill={
                            chosen
                              ? tintOnWhite(P.p.color, 0.82)
                              : inBranch
                                ? tintOnWhite(P.p.color, 0.8)
                                : tintOnWhite(P.p.color, 0.22)
                          }
                          opacity={pressed === id ? 0.8 : 1}
                          stroke={chosen ? INK : EDGE}
                          {...visualEdges}
                          strokeWidth={chosen ? 0.65 : 0.3}
                        />
                        <RadialLabel
                          r0={R2}
                          r1={R3}
                          angle={(a0 + a1) / 2}
                          text={t.name}
                          font={font}
                          bold={chosen}
                          fill={inBranch ? INK : FADED_INK}
                        />
                      </G>
                      <Path d={sector(R2, R3, a0, a1)} fill="transparent" />
                    </G>
                  );
                })
              );
            })()}

          {/* The chosen slices' outlines go on top (2026-12-11): drawn with
              their slice, the next slice covered half of each shared edge,
              so the outline looked broken. */}
          {S && (
            <Path
              d={sector(R1, R2, S.a0, S.a1)}
              fill="none"
              stroke={INK}
              {...visualEdges}
              strokeWidth={0.65}
              pointerEvents="none"
            />
          )}
          {S &&
            S.tertiaries
              .filter(({ t }) => t.slug === tertiary)
              .map(({ t, a0, a1 }) => (
                <Path
                  key={`o-${t.slug}`}
                  d={sector(R2, R3, a0, a1)}
                  fill="none"
                  stroke={INK}
                  {...visualEdges}
                  strokeWidth={0.65}
                  pointerEvents="none"
                />
              ))}
        </Svg>
      </View>

      <View style={{ height: 40, justifyContent: "center" }}>
        {P && (
          <Pressable
            onPress={() => onChange(S ? { primary } : {})}
            hitSlop={10}
          >
            <Text
              className="font-body text-sm font-bold"
              style={{ color: currentScene().subInk }}
            >
              {S
                ? `← back to ${P.p.name.toLowerCase()}`
                : "← back to the whole wheel"}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

// One text size per ring for the hover wheel (2026-12-02): the size that
// fits the longest word in that ring. A fan widens when it's showing if its
// slices would otherwise be too thin for that size.
const MID_FONT = Math.min(
  ...LAYOUT.flatMap((l) => l.secondaries.map(({ s }) => ((R2 - R1) * 0.94) / (s.name.length * CHAR_W)))
);
const OUT_FONT = Math.min(
  ...LAYOUT.flatMap((l) =>
    l.secondaries.flatMap(({ tertiaries }) =>
      tertiaries.map(({ t }) => ((R3 - R2) * 0.94) / (t.name.length * CHAR_W))
    )
  )
);
/** Degrees one slice needs at radius r for text of size f (world units). */
const sliceDeg = (f: number, r: number) => ((f / 0.62) / r) * (180 / Math.PI) * 1.15;

/** Spread n slices over at least `minSpan` degrees, centred on `mid`. */
function fan(mid: number, minSpan: number, n: number, need: number) {
  const span = Math.min(330, Math.max(minSpan, n * need));
  const a0 = mid - span / 2;
  const w = span / n;
  return Array.from({ length: n }, (_, i) => ({ a0: a0 + i * w, a1: a0 + (i + 1) * w }));
}

// Web-only style for hover slices (react-native-svg's types don't list it).
const pointerStyle = {
  style: { cursor: "pointer", transition: "fill 200ms" },
} as object;

// ─── Hover wheel (mouse) ────────────────────────────────────────────────────
//
// The whole wheel stays in view. Hover a core feeling and its middle ring
// fans out; slide out onto a middle feeling and its outer ring fans out.
// Click an outer feeling to lock in the whole path at once.
//
// Clicking a core (or middle) feeling locks that ring, so you can wander the
// next ring freely; clicking the same feeling again unlocks it and starts
// over from there.
function HoverWheel({
  size,
  primary,
  secondary,
  tertiary,
  onChange,
  onPreview,
}: Props) {
  const [hoverP, setHoverP] = useState<string | null>(null);
  const [hoverS, setHoverS] = useState<string | null>(null);
  // Outer feeling under the mouse, shown big in the title (2026-12-11).
  const [hoverT, setHoverT] = useState<string | null>(null);
  // When the viewBox changes, the same stationary pointer can briefly pass
  // over a different SVG slice. Ignore those synthetic hover transitions so
  // opening the page cannot cascade through both zoom levels.
  const lastViewChange = useRef(Date.now());

  // "See the whole wheel" (2026-12-19): zoom all the way out, keeping the choice.
  const [zoomOut, setZoomOut] = useState(false);
  useEffect(() => setZoomOut(false), [primary, secondary]);
  // Zoom by hand on a computer (2026-12-31, Gigi: the outer words were too
  // small). The + and − buttons, a trackpad pinch or the scroll wheel zoom the
  // view up to 4 times closer; scrolling zooms toward the mouse. Any new
  // choice goes back to the automatic view.
  const [userBox, setUserBox] = useState<Box | null>(null);
  useEffect(() => setUserBox(null), [primary, secondary, zoomOut]);

  const shownPSlug = primary ?? hoverP;
  const P = LAYOUT.find((l) => l.p.slug === shownPSlug);
  const shownSSlug = primary && secondary ? secondary : hoverS;
  const S = P?.secondaries.find((l) => l.s.slug === shownSSlug);

  useEffect(() => {
    const t = S && hoverT && S.tertiaries.some((x) => x.t.slug === hoverT) ? hoverT : undefined;
    onPreview?.({ primary: P?.p.slug, secondary: S?.s.slug, tertiary: t });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [P?.p.slug, S?.s.slug, hoverT]);

  // Fanned angles for the rings on show (wider than the core slice if needed).
  const midFan = P
    ? fan((P.a0 + P.a1) / 2, P.a1 - P.a0, P.secondaries.length, sliceDeg(MID_FONT, (R1 + R2) / 2)).map(
        (a, i) => ({ ...P.secondaries[i], ...a })
      )
    : null;
  const shownMid = S ? midFan?.find((m) => m.s.slug === S.s.slug) : undefined;
  const outFan =
    S && shownMid
      ? fan((shownMid.a0 + shownMid.a1) / 2, shownMid.a1 - shownMid.a0, S.tertiaries.length, sliceDeg(OUT_FONT, (R2 + R3) / 2)).map(
          (a, i) => ({ ...S.tertiaries[i], ...a })
        )
      : null;

  const W = R3 * 2.04;
  // Text sizes are set for the whole wheel, so they grow as the wheel zooms in.
  const px = (n: number) => (n * W) / size;

  // Zoom (2026-12-08): the whole wheel at first; click a core feeling and the
  // view moves in on its branch (room for its outer rings too); click a middle
  // feeling and it moves in again on that outer ring. Zooming follows clicks,
  // not hovers, so slices don't slide out from under the mouse. (On 2026-12-17
  // hovering also zoomed; that pulled the view in wherever the mouse rested
  // and left no way back to the other feelings, so it was undone 2026-12-18.)
  const outFanFor = (m: { s: (typeof LAYOUT)[number]["secondaries"][number]["s"]; a0: number; a1: number }) => {
    const n = m.s.tertiaries.length;
    return fan((m.a0 + m.a1) / 2, m.a1 - m.a0, n, sliceDeg(OUT_FONT, (R2 + R3) / 2));
  };
  const whole: Box = { x: -W / 2, y: -W / 2, w: W };
  let target: Box = whole;
  if (primary && P && midFan) {
    // Zooms in at both steps (2026-12-15). After a core feeling: its middle
    // ring fills the view, with the start of the outer ring showing. After a
    // middle feeling: that branch's outer ring fills it. Only clicked choices
    // count here, never hovers.
    const focusedMid = secondary ? midFan.find((m) => m.s.slug === secondary) : undefined;
    let zoomed: Box;
    if (focusedMid) {
      const f = outFanFor(focusedMid);
      const a0 = Math.min(f[0].a0, focusedMid.a0);
      const a1 = Math.max(f[f.length - 1].a1, focusedMid.a1);
      const pad = Math.min(6, (a1 - a0) * 0.05);
      // Zoom close on the outer ring so its words are big enough to read
      // (2026-12-27). The edge of the core ring stays in view for context;
      // "← back" and "See the whole wheel" lead out again.
      zoomed = frame(R1 * 0.7, R3 + 1, a0 - pad, a1 + pad, 0.06);
    } else {
      const a0 = Math.min(P.a0, midFan[0].a0);
      const a1 = Math.max(P.a1, midFan[midFan.length - 1].a1);
      const pad = Math.min(6, (a1 - a0) * 0.05);
      zoomed = frame(0, R2 + (R3 - R2) * 0.45, a0 - pad, a1 + pad, 0.03);
    }
    // Always keep every core feeling in view (2026-12-19), so the mouse can
    // still reach and hover any of them: the zoom covers the whole inner ring
    // plus the chosen branch, never just the branch.
    // That holds for the first zoom only: at the outer ring, reading the
    // words matters more (2026-12-27).
    const core: Box = { x: -R1 * 1.04, y: -R1 * 1.04, w: R1 * 2.08 };
    if (!focusedMid) zoomed = union(zoomed, core);
    target = zoomOut || zoomed.w >= whole.w ? whole : zoomed;
  }
  const shown = userBox ?? target;
  useEffect(() => {
    lastViewChange.current = Date.now();
  }, [shown.x, shown.y, shown.w]);
  const box = useAnimatedBox(shown, userBox ? 220 : 650);
  const boxRef = useRef(box);
  boxRef.current = box;

  /** Zoom by `factor` (< 1 is closer), keeping the point at (fx, fy) of the view still. */
  const zoomBy = (factor: number, fx = 0.5, fy = 0.5) => {
    const now = boxRef.current;
    const base = userBox ?? target;
    const w = Math.min(whole.w, Math.max(target.w / 4, base.w * factor));
    if (w >= target.w * 0.999) {
      setUserBox(null);
      return;
    }
    const wx = now.x + fx * now.w;
    const wy = now.y + fy * now.w;
    const clamp = (v: number) => Math.min(whole.x + whole.w - w, Math.max(whole.x, v));
    setUserBox({ x: clamp(wx - fx * w), y: clamp(wy - fy * w), w });
  };
  const zoomRef = useRef(zoomBy);
  zoomRef.current = zoomBy;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const wheelArea = useRef<any>(null);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const el = wheelArea.current as unknown as HTMLElement | null;
    if (!el?.addEventListener) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const step = Math.max(-0.5, Math.min(0.5, e.deltaY * (e.ctrlKey ? 0.01 : 0.002)));
      zoomRef.current(Math.exp(step), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const hover = (fn: () => void) => ({
    onPointerEnter: (event: PointerEvent<SVGGElement>) => {
      if (event.pointerType === "mouse" && Date.now() - lastViewChange.current > 650) fn();
    },
  });

  const coreFont = Math.min(
    px(19),
    ...LAYOUT.map(({ p, a0, a1 }) => fit(p.name, R1 * 0.62, R1 * 0.6 * rad(a1 - a0)))
  );

  return (
    <View style={{ width: size, alignItems: "center" }}>
      <View
        ref={wheelArea}
        style={{ width: size, height: size, overflow: "hidden", borderRadius: primary || userBox ? 32 : size / 2 }}
      >
      <Svg
        width={size}
        height={size}
        viewBox={`${box.x} ${box.y} ${box.w} ${box.w}`}
        {...({
          onPointerLeave: () => {
            if (!primary) {
              setHoverP(null);
              setHoverS(null);
              setHoverT(null);
            }
          },
        } as object)}
      >
        {/* Outer ring: the hovered (or locked) middle feeling's branch */}
        {P &&
          S &&
          (() => {
            const font = Math.min(px(17), OUT_FONT);
            return outFan!.map(({ t, a0, a1 }) => {
              const locked = !!tertiary && t.slug === tertiary && secondary === S.s.slug;
              return (
                <G
                  key={`t-${t.slug}`}
                  {...hover(() => setHoverT(t.slug))}
                  {...({ onPointerLeave: () => setHoverT((c) => (c === t.slug ? null : c)) } as object)}
                  onPress={() =>
                    onChange(
                      locked
                        ? { primary: P.p.slug, secondary: S.s.slug }
                        : { primary: P.p.slug, secondary: S.s.slug, tertiary: t.slug }
                    )
                  }
                >
                  <Path
                    d={sector(R2, R3, a0, a1)}
                    fill={tintOnWhite(P.p.color, locked ? 0.85 : 0.5)}
                    stroke={locked ? INK : EDGE}
                    {...visualEdges}
                    strokeWidth={locked ? 0.8 : 0.4}
                    {...pointerStyle}
                  />
                  <RadialLabel r0={R2} r1={R3} angle={(a0 + a1) / 2} text={t.name} font={font} bold={locked} />
                </G>
              );
            });
          })()}

        {/* Middle ring: the hovered (or locked) core feeling's ring */}
        {P &&
          (() => {
            const font = Math.min(px(16), MID_FONT);
            return midFan!.map(({ s, a0, a1 }) => {
              const isShown = s.slug === S?.s.slug;
              const locked = !!primary && s.slug === secondary;
              return (
                <G
                  key={`s-${s.slug}`}
                  {...hover(() => {
                    if (!(primary && secondary)) setHoverS(s.slug);
                  })}
                  onPress={() =>
                    onChange(
                      locked
                        ? { primary: P.p.slug }
                        : { primary: P.p.slug, secondary: s.slug }
                    )
                  }
                >
                  <Path
                    d={sector(R1, R2, a0, a1)}
                    fill={tintOnWhite(P.p.color, isShown ? 0.82 : S ? 0.4 : 0.55)}
                    stroke={locked ? INK : EDGE}
                    {...visualEdges}
                    strokeWidth={locked ? 0.8 : 0.4}
                    {...pointerStyle}
                  />
                  <RadialLabel
                    r0={R1}
                    r1={R2}
                    angle={(a0 + a1) / 2}
                    text={s.name}
                    font={font}
                    bold={isShown}
                    fill={S && !isShown ? FADED_INK : INK}
                  />
                </G>
              );
            });
          })()}

        {/* Inner wheel: always all seven */}
        {LAYOUT.map(({ p, a0, a1 }) => {
          const isShown = p.slug === P?.p.slug;
          const locked = p.slug === primary;
          const faded = !!P && !isShown;
          return (
            <G
              key={`p-${p.slug}`}
              {...hover(() => {
                if (!primary && hoverP !== p.slug) {
                  setHoverP(p.slug);
                  setHoverS(null);
                }
              })}
              onPress={() => {
                setHoverS(null);
                if (locked) {
                  setHoverP(null);
                  onChange({});
                } else {
                  setHoverP(p.slug);
                  onChange({ primary: p.slug });
                }
              }}
            >
              <Path
                d={sector(0, R1, a0, a1)}
                fill={tintOnWhite(p.color, faded ? 0.35 : 0.85)}
                stroke={locked ? INK : EDGE}
                {...visualEdges}
                strokeWidth={locked ? 0.9 : 0.4}
                {...pointerStyle}
              />
              <RadialLabel
                r0={R1 * 0.3}
                r1={R1 * 0.95}
                angle={(a0 + a1) / 2}
                text={p.name}
                font={coreFont}
                bold
                fill={faded ? FADED_INK : INK}
              />
            </G>
          );
        })}
        {/* Chosen slices' outlines on top (2026-12-15): drawn with their slice,
            the next slice covered one side, so the box looked open. */}
        {primary && P && (
          <Path d={sector(0, R1, P.a0, P.a1)} fill="none" stroke={INK} {...visualEdges} strokeWidth={0.9} pointerEvents="none" />
        )}
        {primary && secondary && midFan?.filter((m) => m.s.slug === secondary).map((m) => (
          <Path key="o-mid" d={sector(R1, R2, m.a0, m.a1)} fill="none" stroke={INK} {...visualEdges} strokeWidth={0.8} pointerEvents="none" />
        ))}
        {tertiary && S && S.s.slug === secondary && outFan?.filter((o) => o.t.slug === tertiary).map((o) => (
          <Path key="o-out" d={sector(R2, R3, o.a0, o.a1)} fill="none" stroke={INK} {...visualEdges} strokeWidth={0.8} pointerEvents="none" />
        ))}
      </Svg>
      </View>

      {/* Zoom buttons, top right, outside the wheel's circle */}
      <View style={{ position: "absolute", top: 0, right: 0, gap: 8 }}>
        {[
          { label: "+", name: "Zoom in", factor: 1 / 1.5 },
          { label: "−", name: "Zoom out", factor: 1.5 },
        ].map((b) => (
          <Pressable
            key={b.name}
            onPress={() => zoomBy(b.factor)}
            accessibilityRole="button"
            accessibilityLabel={b.name}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(255,255,255,0.75)",
              borderWidth: 1,
              borderColor: "rgba(46,36,22,0.12)",
            }}
          >
            <Text className="font-body text-xl font-bold" style={{ color: INK, lineHeight: 24 }}>
              {b.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={{ height: 32, justifyContent: "center" }}>
        {primary && (
          <View className="flex-row items-center" style={{ gap: 18 }}>
            {secondary && (
              <Pressable
                onPress={() => {
                  setHoverS(null);
                  setHoverT(null);
                  onChange({ primary });
                }}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text className="font-body text-sm font-bold" style={{ color: currentScene().subInk }}>
                  ← back
                </Text>
              </Pressable>
            )}
            <Pressable onPress={() => setZoomOut((v) => !v)} hitSlop={10} accessibilityRole="button">
              <Text className="font-body text-sm font-bold" style={{ color: currentScene().subInk }}>
                {zoomOut ? "🔍 Zoom in" : "🔍 See the whole wheel"}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setHoverP(null);
                setHoverS(null);
                setHoverT(null);
                onChange({});
              }}
              hitSlop={10}
              accessibilityRole="button"
            >
              <Text className="font-body text-sm font-bold" style={{ color: currentScene().subInk }}>
                ← start over
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}
