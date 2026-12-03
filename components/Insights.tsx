import { useState } from "react";
import { Text, View } from "react-native";
import { Circle, Line, Polyline, Svg } from "react-native-svg";

import { glassSurface } from "@/components/Glass";
import { findPrimary } from "@/lib/emotions";
import type { HistoryEntry } from "@/lib/history";
import type { Scene } from "@/lib/scene";

/**
 * Insights for the history page (2026-12-02): how mind, body and heart have
 * moved, and which feelings come up most. Shows after 3 check-ins; before
 * that, a quiet countdown.
 */

export const INSIGHTS_AT = 3;

const DIMS = [
  { key: "mind_score", label: "Mind", color: "#6F95CF", up: "clearer", down: "foggier" },
  { key: "body_score", label: "Body", color: "#6FA857", up: "more relaxed", down: "more tense" },
  { key: "heart_score", label: "Heart", color: "#D9748A", up: "more open", down: "more closed" },
] as const;

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

function familyOf(e: HistoryEntry): { name: string; color: string } | null {
  if (e.emotion) return { name: e.emotion.primary_name, color: e.emotion.primary_color };
  const p = findPrimary(e.quick_emotion_primary ?? undefined);
  return p ? { name: p.name, color: p.color } : null;
}

export function Insights({
  entries,
  shown,
  label,
  scene,
}: {
  /** All check-ins (unlocks insights at 3). */
  entries: HistoryEntry[];
  /** The check-ins in the period on screen (this week, or a month). */
  shown: HistoryEntry[];
  /** e.g. "this week" or "December". */
  label: string;
  scene: Scene;
}) {
  const [width, setWidth] = useState(0);
  const total = entries.length;

  if (total < INSIGHTS_AT) {
    const left = INSIGHTS_AT - total;
    return (
      <Text className="mb-6 text-center font-body text-xs font-semibold" style={{ color: scene.subInk }}>
        Insights unlock after {INSIGHTS_AT} check-ins · {left} to go
      </Text>
    );
  }

  // The period on screen, oldest → newest, only check-ins with scores.
  const scored = [...shown]
    .reverse()
    .filter((e) => e.mind_score != null && e.body_score != null && e.heart_score != null);

  const third = Math.max(1, Math.floor(scored.length / 3));
  const change = DIMS.map((d) => {
    const vals = scored.map((e) => e[d.key] as number);
    const early = avg(vals.slice(0, third));
    const late = avg(vals.slice(-third));
    return { ...d, latest: vals[vals.length - 1], delta: Math.round((late - early) * 10) / 10 };
  });

  // Feeling families, most common first.
  const counts = new Map<string, { name: string; color: string; n: number }>();
  for (const e of shown) {
    const f = familyOf(e);
    if (!f) continue;
    const c = counts.get(f.name) ?? { ...f, n: 0 };
    c.n += 1;
    counts.set(f.name, c);
  }
  const families = [...counts.values()].sort((a, b) => b.n - a.n);
  const famTotal = families.reduce((a, f) => a + f.n, 0);

  // Chart geometry
  const H = 120;
  const padX = 8;
  const padY = 10;
  const x = (i: number) =>
    scored.length === 1 ? width / 2 : padX + (i * (width - padX * 2)) / (scored.length - 1);
  const y = (v: number) => padY + ((10 - v) * (H - padY * 2)) / 9;

  const header = (
    <Text className="mb-3 font-body text-[11px] font-bold uppercase tracking-widest" style={{ color: scene.subInk }}>
      Mind, body, heart · {label}
    </Text>
  );

  if (scored.length < 2) {
    return (
      <View className="mb-6 rounded-3xl px-4 py-4" style={glassSurface}>
        {header}
        <Text className="font-body text-sm" style={{ color: scene.subInk }}>
          {scored.length === 0
            ? `No check-ins ${label === "this week" ? "this week" : `in ${label}`} yet.`
            : `One check-in ${label === "this week" ? "this week" : `in ${label}`} so far. A trend shows after two.`}
        </Text>
      </View>
    );
  }

  return (
    <View className="mb-6 rounded-3xl px-4 py-4" style={glassSurface}>
      {/* Feeling mix */}
      {famTotal > 0 && (
        <View className="mb-5">
          <Text className="mb-2 font-body text-[11px] font-bold uppercase tracking-widest" style={{ color: scene.subInk }}>
            Felt most · {label}
          </Text>
          <View className="flex-row overflow-hidden rounded-full" style={{ height: 12 }}>
            {families.map((f) => (
              <View key={f.name} style={{ flex: f.n, backgroundColor: f.color }} />
            ))}
          </View>
          <Text className="mt-2 font-body text-xs" style={{ color: scene.ink }}>
            {families
              .slice(0, 4)
              .map((f) => `${f.name} ${Math.round((f.n / famTotal) * 100)}%`)
              .join("  ·  ")}
          </Text>
        </View>
      )}
      {header}

      {/* Mind / body / heart over time */}
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: H }}>
        {width > 0 && (
          <Svg width={width} height={H}>
            {[1, 5.5, 10].map((v) => (
              <Line key={v} x1={0} x2={width} y1={y(v)} y2={y(v)} stroke="rgba(255,255,255,0.35)" strokeWidth={1} strokeDasharray="3 5" />
            ))}
            {DIMS.map((d) => (
              <Polyline
                key={d.key}
                points={scored.map((e, i) => `${x(i)},${y(e[d.key] as number)}`).join(" ")}
                fill="none"
                stroke={d.color}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
            {DIMS.map((d) =>
              scored.map((e, i) => (
                <Circle key={`${d.key}${i}`} cx={x(i)} cy={y(e[d.key] as number)} r={3} fill={d.color} />
              ))
            )}
          </Svg>
        )}
      </View>
      <View className="mb-1 mt-1 flex-row justify-between">
        <Text className="font-body text-[10px]" style={{ color: scene.subInk }}>
          {scored[0] ? new Date(scored[0].occurred_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""}
        </Text>
        <Text className="font-body text-[10px]" style={{ color: scene.subInk }}>
          latest
        </Text>
      </View>

      {/* Plain takeaways */}
      <View className="mt-2 gap-1.5">
        {change.map((c) => (
          <View key={c.key} className="flex-row items-center">
            <View className="mr-2 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
            <Text className="font-body text-sm" style={{ color: scene.ink }}>
              <Text className="font-bold">{c.label}</Text>{" "}
              {Math.abs(c.delta) < 0.5
                ? "steady"
                : c.delta > 0
                  ? `${c.up} lately`
                  : `${c.down} lately`}
              <Text style={{ color: scene.subInk }}>
                {"  "}
                {c.latest}/10{Math.abs(c.delta) >= 0.5 ? ` (${c.delta > 0 ? "+" : ""}${c.delta})` : ""}
              </Text>
            </Text>
          </View>
        ))}
      </View>

    </View>
  );
}
