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
};

const INK = "#2E2416";
const FADED_INK = "#8A7D6B";
const EDGE = "#FFF8EB";
const visualEdges = { strokeLinejoin: "round", strokeOpacity: 0.8 } as const;
const FONT = "Roboto, system-ui, sans-serif";
const CHAR_W = 0.56; // average Roboto glyph width as a share of font size

// World coordinates: wheel centred at (0, 0), outer radius 100. Ring radii
// follow the reference picture.
const R3 = 100; // outer edge
const R2 = 64; // middle ring outer edge
const R1 = 34; // inner wheel edge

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
      fontWeight={bold ? "700" : "500"}
      fontFamily={FONT}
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

export function FeelingsWheel({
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

  // With a mouse, hovering a slice previews the ring it fans out into, so
  // leave room for that ring in the view. Touch screens keep the tight view.
  const canHover =
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // Where to look: whole inner wheel, then the chosen core slice, then the
  // chosen branch (with a little of its neighbours for context).
  const top = canHover ? R2 * 1.03 : R1 * 1.04;
  const target: Box = S
    ? frame(R1 - 4, R3, S.a0 - (S.a1 - S.a0) * 0.35, S.a1 + (S.a1 - S.a0) * 0.35, 0.08)
    : P
      ? frame(0, canHover ? R3 : R2, P.a0, P.a1, 0.08)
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
          {/* Hover preview: a faint peek at the next ring for the hovered slice */}
          {canHover &&
            !P &&
            LAYOUT.map(({ p, secondaries }) => {
              const font = Math.min(
                px(14),
                ...secondaries.map(({ s, a0, a1 }) =>
                  fit(s.name, (R2 - R1) * 0.86, ((R1 + R2) / 2) * rad(a1 - a0))
                )
              );
              return (
                <G
                  key={`peek-${p.slug}`}
                  pointerEvents="none"
                  style={{
                    opacity: hovered === `p:${p.slug}` ? 1 : 0,
                    transition: "opacity 280ms ease-out",
                  } as CSSProperties}
                >
                  {secondaries.map(({ s, a0, a1 }) => (
                    <G key={s.slug}>
                      <Path
                        d={sector(R1, R2, a0, a1)}
                        fill={tintOnWhite(p.color, 0.4)}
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
                        fill={INK}
                      />
                    </G>
                  ))}
                </G>
              );
            })}
          {canHover &&
            P &&
            !S &&
            P.secondaries.map(({ s, tertiaries }) => {
              const font = Math.min(
                px(14),
                ...tertiaries.map(({ t, a0, a1 }) =>
                  fit(t.name, (R3 - R2) * 0.86, ((R2 + R3) / 2) * rad(a1 - a0))
                )
              );
              return (
                <G
                  key={`peek-${s.slug}`}
                  pointerEvents="none"
                  style={{
                    opacity: hovered === `s:${s.slug}` ? 1 : 0,
                    transition: "opacity 280ms ease-out",
                  } as CSSProperties}
                >
                  {tertiaries.map(({ t, a0, a1 }) => (
                    <G key={t.slug}>
                      <Path
                        d={sector(R2, R3, a0, a1)}
                        fill={tintOnWhite(P.p.color, 0.3)}
                        stroke={EDGE}
                        {...visualEdges}
                        strokeWidth={0.3}
                      />
                      <RadialLabel
                        r0={R2}
                        r1={R3}
                        angle={(a0 + a1) / 2}
                        text={t.name}
                        font={font}
                        fill={INK}
                      />
                    </G>
                  ))}
                </G>
              );
            })}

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
                px(17),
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
                px(17),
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
