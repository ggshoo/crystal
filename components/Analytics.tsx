import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle, Path, Text as SvgText } from "react-native-svg";

import { glassSurface } from "@/components/Glass";
import { findPrimary } from "@/lib/emotions";
import type { HistoryEntry } from "@/lib/history";
import type { Scene } from "@/lib/scene";

/**
 * History analytics (2026-12-08 redesign). Kept short on purpose:
 * - Summary: a few words about the period, plus feeling chips (tap → that feeling's page).
 * - Day by day: Mind / Body / Heart as small lines, one point per day.
 * - Week by week (month view): how the mix of feelings shifted.
 * - Patterns live in components/Patterns.tsx.
 */

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pad = (n: number) => String(n).padStart(2, "0");
export const dayKeyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const DIMS = [
  { key: "mind_score", label: "Mind", color: "#8FA9D6" },
  { key: "body_score", label: "Body", color: "#93BE80" },
  { key: "heart_score", label: "Heart", color: "#E0A0AE" },
] as const;

/** Core feeling (name, color, slug) of a check-in. */
export function coreOf(e: HistoryEntry): { name: string; color: string; slug: string } | null {
  if (e.emotion) {
    const p = findPrimary(e.emotion.primary_name.toLowerCase());
    return { name: cap(e.emotion.primary_name), color: e.emotion.primary_color, slug: p?.slug ?? e.emotion.primary_name.toLowerCase() };
  }
  const p = findPrimary(e.quick_emotion_primary ?? undefined);
  return p ? { name: p.name, color: p.color, slug: p.slug } : null;
}
/** The specific word, or the core name for a quick check-in. */
export const wordOf = (e: HistoryEntry) => (e.emotion?.specific_name ? cap(e.emotion.specific_name) : (coreOf(e)?.name ?? null));

export const total = (e: HistoryEntry) =>
  e.mind_score != null && e.body_score != null && e.heart_score != null ? e.mind_score + e.body_score + e.heart_score : null;

export function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  return (
    <View className="mb-4 rounded-3xl px-4 py-4" style={[glassSurface, style]}>
      {children}
    </View>
  );
}
export function Heading({ children, scene }: { children: React.ReactNode; scene: Scene }) {
  return (
    <Text className="mb-2 font-body text-[10.5px] font-bold uppercase" style={{ color: scene.subInk, letterSpacing: 1 }}>
      {children}
    </Text>
  );
}

// ─── Summary ────────────────────────────────────────────────────────────────

/** A few words about the period. Never more than one short line. */
/**
 * One short line about the period, said the way a kind therapist might
 * (2026-12-11): plain, warm, noticing without judging. Never a verdict.
 */
const CORE_LINES: Record<string, string> = {
  happy: "There was a lot of joy here.",
  sad: "Sadness kept coming up. Go gently.",
  angry: "Anger kept showing up. It may be pointing at something.",
  fearful: "Worry stayed close. That's a lot to hold.",
  disgusted: "Something hasn't sat right with you.",
  surprised: "Plenty caught you off guard.",
  bad: "You've been carrying a lot.",
};
export function summaryLine(entries: HistoryEntry[], period: "week" | "month"): string {
  if (!entries.length) return "";
  const byTime = [...entries].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
  const scored = byTime.map(total).filter((x): x is number => x != null);
  if (scored.length >= 4) {
    const half = Math.floor(scored.length / 2);
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const first = avg(scored.slice(0, half));
    const last = avg(scored.slice(half));
    if (last - first >= 2.5) return "You found your footing as it went on.";
    if (first - last >= 2.5) return "It got heavier toward the end.";
  }
  const counts = new Map<string, number>();
  for (const e of entries) {
    const c = coreOf(e);
    if (c) counts.set(c.slug, (counts.get(c.slug) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (entries.length < 3) return entries.length === 1 ? "You showed up. That counts." : "You keep showing up.";
  if (top && top[1] / entries.length > 0.5) return CORE_LINES[top[0]] ?? "One feeling kept returning.";
  return period === "week" ? "A bit of everything. That's real life." : "A full month, with ups and downs.";
}

export function Summary({ entries, period, scene }: { entries: HistoryEntry[]; period: "week" | "month"; scene: Scene }) {
  // Just the one line; the counts live in the feelings bar below (2026-12-09).
  return (
    <Card>
      <Text className="font-display text-2xl font-medium" style={{ color: scene.ink }}>
        {summaryLine(entries, period)}
      </Text>
    </Card>
  );
}

/** One ring slice between two turns (0 to 1, clockwise from the top). */
function arc(from: number, to: number, c: number, r: number) {
  const at = (t: number) => {
    const a = t * 2 * Math.PI - Math.PI / 2;
    return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  };
  return `M${at(from)} A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${at(to)}`;
}

/**
 * Feelings as a donut (2026-12-21, was one long bar): how the period's
 * check-ins split across the core feelings, with the number of check-ins in
 * the middle. Tap a slice or its name for that feeling's page.
 */
export function FeelingDonut({ entries, scene }: { entries: HistoryEntry[]; scene: Scene }) {
  const router = useRouter();
  const counts = new Map<string, { name: string; color: string; slug: string; n: number }>();
  for (const e of entries) {
    const c = coreOf(e);
    if (!c) continue;
    const cur = counts.get(c.slug) ?? { ...c, n: 0 };
    cur.n += 1;
    counts.set(c.slug, cur);
  }
  const parts = [...counts.values()].sort((a, b) => b.n - a.n);
  const sum = parts.reduce((n, p) => n + p.n, 0);
  if (!sum) return null;
  const pct = (n: number) => Math.round((n / sum) * 100);
  const open = (slug: string) => router.push(`/feeling/${slug}`);
  const SIZE = 132;
  const RING = 24;
  const r = (SIZE - RING) / 2;
  const gap = 2 / (2 * Math.PI * r);
  let turn = 0;
  const slices = parts.map((p) => {
    const from = turn;
    turn += p.n / sum;
    return { ...p, d: arc(from + gap / 2, turn - gap / 2, SIZE / 2, r) };
  });
  return (
    <Card>
      <Heading scene={scene}>Feelings</Heading>
      <View className="flex-row items-center" style={{ gap: 20 }}>
        <View style={{ width: SIZE, height: SIZE }}>
          <Svg width={SIZE} height={SIZE}>
            {slices.length === 1 ? (
              <Circle cx={SIZE / 2} cy={SIZE / 2} r={r} fill="none" stroke={slices[0].color} strokeWidth={RING} onPress={() => open(slices[0].slug)} />
            ) : (
              slices.map((p) => <Path key={p.slug} d={p.d} fill="none" stroke={p.color} strokeWidth={RING} onPress={() => open(p.slug)} />)
            )}
          </Svg>
          <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
            <Text className="font-display text-3xl font-medium" style={{ color: scene.ink, lineHeight: 34 }}>
              {entries.length}
            </Text>
            <Text className="font-body font-semibold" style={{ color: scene.subInk, fontSize: 11 }}>
              check-in{entries.length === 1 ? "" : "s"}
            </Text>
          </View>
        </View>
        <View className="flex-1">
          {parts.map((p) => (
            <Pressable
              key={p.slug}
              accessibilityRole="button"
              accessibilityLabel={`${p.name} ${pct(p.n)} percent`}
              onPress={() => open(p.slug)}
              className="flex-row items-center hover:opacity-70"
              style={{ gap: 8, paddingVertical: 4 }}
            >
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: p.color }} />
              <Text className="flex-1 font-body text-sm font-semibold" style={{ color: scene.ink }}>
                {p.name}
              </Text>
              <Text className="font-body text-sm font-bold" style={{ color: scene.ink }}>
                {pct(p.n)}%
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Card>
  );
}

// ─── Mind · Body · Heart, day by day ─────────────────────────────────────────

const avgOf = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const one = (n: number) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, "");

export function DayLines({
  days,
  entries,
  previous,
  period,
  scene,
}: {
  days: Date[];
  entries: HistoryEntry[];
  /** The week or month before, for the change shown under each average. */
  previous?: HistoryEntry[];
  period?: "week" | "month";
  scene: Scene;
}) {
  const router = useRouter();
  const byDay = new Map<string, HistoryEntry>();
  for (const e of entries) byDay.set(dayKeyOf(new Date(e.occurred_at)), e);
  const anyScores = entries.some((e) => total(e) != null);
  if (!anyScores) return null;
  const W = 300;
  const H = 38;
  const x = (i: number) => 8 + (i * (W - 16)) / Math.max(1, days.length - 1);
  const y = (v: number) => H - 6 - ((v - 1) / 9) * (H - 14);
  return (
    <Card>
      {/* The whole card opens the closer look (2026-12-21). */}
      <Pressable accessibilityRole="button" accessibilityLabel="A closer look at mind, body and heart" onPress={() => router.push("/mind-body-heart")} className="hover:opacity-80">
      <View className="flex-row items-baseline justify-between">
        <Heading scene={scene}>Mind · Body · Heart</Heading>
        <Text className="mb-2 font-body font-semibold" style={{ color: scene.subInk, fontSize: 10 }}>
          avg · vs last {period ?? "week"}
        </Text>
      </View>
      {DIMS.map((d) => {
        const pts = days
          .map((day, i) => {
            const e = byDay.get(dayKeyOf(day));
            const v = e?.[d.key];
            return v != null ? { i, v, k: dayKeyOf(day) } : null;
          })
          .filter((p): p is { i: number; v: number; k: string } => !!p);
        if (!pts.length) return null;
        const path = pts.map((p, j) => `${j ? "L" : "M"}${x(p.i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(" ");
        const low = pts.reduce((a, b) => (b.v < a.v ? b : a));
        // Right side (2026-12-11): the period's average, and how it moved
        // from the week or month before.
        const avg = avgOf(pts.map((p) => p.v))!;
        const avgText = one(avg);
        const prevAvg = avgOf((previous ?? []).map((e) => e[d.key]).filter((v): v is number => v != null));
        const diff = prevAvg == null ? null : Math.round((avg - prevAvg) * 10) / 10;
        return (
          <View key={d.key} className="flex-row items-center" style={{ gap: 8 }}>
            <Text className="w-12 font-body text-xs font-bold" style={{ color: scene.ink }}>
              {d.label}
            </Text>
            <View style={{ flex: 1 }}>
              <Svg width="100%" height={H + 6} viewBox={`0 0 ${W} ${H + 6}`} preserveAspectRatio="none">
                <Path d={`M8 ${H - 6} H${W - 8}`} stroke="rgba(107,91,68,0.15)" strokeWidth={1} />
                <Path d={path} stroke={d.color} strokeWidth={2.6} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                {pts.map((p) => (
                  <Circle
                    key={p.k}
                    cx={x(p.i)}
                    cy={y(p.v)}
                    r={days.length > 10 ? 2.4 : 3.4}
                    fill={d.color}
                    stroke="#fff"
                    strokeWidth={1.2}
                  />
                ))}
              </Svg>
            </View>
            <View className="items-end" style={{ width: 44 }}>
              <Text className="font-body text-base font-bold" style={{ color: scene.ink }}>
                {avgText}
              </Text>
              <Text
                accessibilityLabel={diff == null ? "no earlier check-ins" : diff === 0 ? "same as before" : `${diff > 0 ? "up" : "down"} ${Math.abs(diff)}`}
                className="font-body font-bold"
                style={{
                  fontSize: 10,
                  marginTop: -2,
                  color: diff == null || diff === 0 ? scene.subInk : diff > 0 ? "#3F7D45" : "#B0503F",
                }}
              >
                {diff == null ? "–" : diff === 0 ? "same" : `${diff > 0 ? "▲" : "▼"} ${one(Math.abs(diff))}`}
              </Text>
            </View>
          </View>
        );
      })}
        <Text className="mt-2 font-body text-xs font-bold" style={{ color: scene.ink }}>
          Take a closer look ›
        </Text>
      </Pressable>
    </Card>
  );
}

// ─── Month: feelings week by week ───────────────────────────────────────────

export function WeekMix({ first, entries, scene }: { first: Date; entries: HistoryEntry[]; scene: Scene }) {
  const weeks: Map<string, { color: string; n: number }>[] = [];
  for (const e of entries) {
    const d = new Date(e.occurred_at);
    const w = Math.floor((d.getDate() - 1 + first.getDay()) / 7);
    const c = coreOf(e);
    if (!c) continue;
    weeks[w] = weeks[w] ?? new Map();
    const cur = weeks[w].get(c.name) ?? { color: c.color, n: 0 };
    cur.n += 1;
    weeks[w].set(c.name, cur);
  }
  const rows = weeks.map((m, i) => ({ i, m })).filter((r) => r.m && r.m.size);
  if (rows.length < 2) return null;
  return (
    <Card>
      <Heading scene={scene}>Week by week</Heading>
      {rows.map(({ i, m }) => (
        <View key={i} className="mb-2 flex-row items-center" style={{ gap: 10 }}>
          <Text className="w-14 font-body text-xs font-semibold" style={{ color: scene.ink }}>
            Week {i + 1}
          </Text>
          <View className="flex-1 flex-row overflow-hidden rounded-full" style={{ height: 12, gap: 2 }}>
            {[...m.entries()]
              .sort((a, b) => b[1].n - a[1].n)
              .map(([name, v]) => (
                <View key={name} style={{ flex: v.n, backgroundColor: v.color }} />
              ))}
          </View>
        </View>
      ))}
    </Card>
  );
}

/**
 * Season in color (2026-12-15): the last 12 weeks, one square a day, in the
 * color of that day's core feeling. Blank days stay pale.
 */
export function SeasonGrid({ entries, scene }: { entries: HistoryEntry[]; scene: Scene }) {
  const byDay = new Map<string, { color: string; name: string }>();
  const entryByDay = new Map<string, HistoryEntry>();
  for (const e of [...entries].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))) {
    const c = coreOf(e);
    const key = dayKeyOf(new Date(e.occurred_at));
    entryByDay.set(key, e);
    if (c) byDay.set(key, { color: c.color, name: c.name });
  }
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - start.getDay() - 7 * 11);
  const weeks = Array.from({ length: 12 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = new Date(start);
      day.setDate(start.getDate() + w * 7 + d);
      return day;
    })
  );
  const legend = [...new Map([...byDay.values()].map((v) => [v.name, v.color])).entries()];
  return (
    <Card>
      <Heading scene={scene}>Your season in color</Heading>
      <Text className="mb-3 font-body text-xs" style={{ color: scene.subInk }}>
        Click any day to see what was there.
      </Text>
      <View className="flex-row" style={{ gap: 4 }}>
        {weeks.map((wk, w) => (
          <View key={w} style={{ gap: 4, flex: 1 }}>
            {wk.map((day) => {
              const key = dayKeyOf(day);
              const v = byDay.get(key);
              const future = day > today;
              const selected = selectedKey === key;
              return (
                <Pressable
                  key={day.toISOString()}
                  onPress={() => setSelectedKey(key)}
                  accessibilityRole="button"
                  accessibilityLabel={`${day.toDateString()}${v ? `: ${v.name}` : ": no check-in"}`}
                  className="web:transition-all web:duration-200 hover:scale-125"
                  style={{
                    aspectRatio: 1,
                    borderRadius: 4,
                    backgroundColor: future ? "transparent" : v ? v.color : "rgba(107,91,68,0.08)",
                    borderWidth: selected ? 2 : 1,
                    borderColor: selected ? scene.ink : future ? "rgba(107,91,68,0.08)" : "rgba(107,91,68,0.12)",
                    opacity: future ? 0.48 : 1,
                  }}
                />
              );
            })}
          </View>
        ))}
      </View>
      {selectedKey && (() => {
        const selectedDate = new Date(`${selectedKey}T00:00:00`);
        const entry = entryByDay.get(selectedKey);
        const feeling = entry ? wordOf(entry) : null;
        const scores = entry && entry.mind_score != null && entry.body_score != null && entry.heart_score != null
          ? `Mind ${entry.mind_score} · Body ${entry.body_score} · Heart ${entry.heart_score}`
          : null;
        const note = entry?.quick_note || entry?.journal?.reflection || null;
        return (
          <View className="mt-3 rounded-2xl px-3 py-3" style={{ backgroundColor: "rgba(255,255,255,0.58)", borderWidth: 1, borderColor: "rgba(255,255,255,0.78)" }}>
            <Text className="font-body text-[10px] font-bold uppercase tracking-widest" style={{ color: scene.subInk }}>
              {selectedDate.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
            </Text>
            {entry ? (
              <>
                <View className="mt-1 flex-row items-center" style={{ gap: 7 }}>
                  {coreOf(entry) && <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: coreOf(entry)!.color }} />}
                  <Text className="font-body text-sm font-bold" style={{ color: scene.ink }}>{feeling ?? "Checked in"}</Text>
                </View>
                {scores && <Text className="mt-1 font-body text-xs font-semibold" style={{ color: scene.subInk }}>{scores}</Text>}
                {note ? <Text numberOfLines={3} className="mt-1 font-body text-xs leading-relaxed" style={{ color: scene.ink }}>{note}</Text> : <Text className="mt-1 font-body text-xs italic" style={{ color: scene.subInk }}>No note saved for this day.</Text>}
              </>
            ) : (
              <Text className="mt-1 font-body text-sm" style={{ color: scene.subInk }}>No check-in recorded for this day.</Text>
            )}
          </View>
        );
      })()}
      {legend.length > 0 && (
        <View className="mt-3 flex-row flex-wrap" style={{ gap: 10 }}>
          {legend.map(([name, color]) => (
            <View key={name} className="flex-row items-center" style={{ gap: 4 }}>
              <View style={{ width: 9, height: 9, borderRadius: 2, backgroundColor: color }} />
              <Text className="font-body font-semibold" style={{ fontSize: 11, color: scene.subInk }}>
                {name}
              </Text>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}
