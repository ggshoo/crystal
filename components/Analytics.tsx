import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle, Path, Text as SvgText } from "react-native-svg";

import { glassSurface } from "@/components/Glass";
import { trackPatternsShown } from "@/lib/analytics";
import { findPrimary } from "@/lib/emotions";
import type { HistoryEntry } from "@/lib/history";
import type { Scene } from "@/lib/scene";

/**
 * History analytics (2026-12-08 redesign). Kept short on purpose:
 * - Summary: a few words about the period, plus feeling chips (tap → that feeling's page).
 * - Day by day: Mind / Body / Heart as small lines, one point per day.
 * - Week by week (month view): how the mix of feelings shifted.
 * - Patterns: repeated words from the journal and what goes together,
 *   once there are enough check-ins to say anything.
 */

const INK = "#2E2416";
const SUB = "#6B5B44";
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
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

const total = (e: HistoryEntry) =>
  e.mind_score != null && e.body_score != null && e.heart_score != null ? e.mind_score + e.body_score + e.heart_score : null;

export function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  return (
    <View className="mb-4 rounded-3xl px-4 py-4" style={[glassSurface, style]}>
      {children}
    </View>
  );
}
function Heading({ children, scene }: { children: React.ReactNode; scene: Scene }) {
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

/**
 * Feelings as one 100% bar (2026-12-09): how the period's check-ins split
 * across the core feelings, with the number of check-ins above it.
 */
export function FeelingBar({ entries, scene }: { entries: HistoryEntry[]; scene: Scene }) {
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
  const total = parts.reduce((n, p) => n + p.n, 0);
  if (!total) return null;
  const pct = (n: number) => Math.round((n / total) * 100);
  return (
    <Card>
      <View className="flex-row items-baseline justify-between">
        <Text className="font-body text-xs font-bold uppercase tracking-widest" style={{ color: scene.subInk }}>
          Feelings
        </Text>
        <Text className="font-body text-sm font-bold" style={{ color: scene.ink }}>
          {entries.length} check-in{entries.length === 1 ? "" : "s"}
        </Text>
      </View>
      <View className="mt-3 flex-row overflow-hidden" style={{ height: 22, borderRadius: 11, gap: 2 }}>
        {parts.map((p) => (
          <Pressable
            key={p.slug}
            accessibilityLabel={`${p.name} ${pct(p.n)} percent`}
            onPress={() => router.push(`/feeling/${p.slug}`)}
            style={{ flex: p.n, backgroundColor: p.color }}
          />
        ))}
      </View>
      <View className="mt-3 flex-row flex-wrap" style={{ columnGap: 14, rowGap: 6 }}>
        {parts.map((p) => (
          <Pressable key={p.slug} onPress={() => router.push(`/feeling/${p.slug}`)} className="flex-row items-center hover:opacity-70" style={{ gap: 6 }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: p.color }} />
            <Text className="font-body text-xs font-semibold" style={{ color: scene.ink }}>
              {p.name} {pct(p.n)}%
            </Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

// ─── Mind · Body · Heart, day by day ─────────────────────────────────────────

const avgOf = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const one = (n: number) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, "");

export function DayLines({
  days,
  entries,
  previous,
  period,
  scene,
  onPickDay,
}: {
  days: Date[];
  entries: HistoryEntry[];
  /** The week or month before, for the change shown under each average. */
  previous?: HistoryEntry[];
  period?: "week" | "month";
  scene: Scene;
  onPickDay?: (key: string) => void;
}) {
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
                    onPress={onPickDay ? () => onPickDay(p.k) : undefined}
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

// ─── Patterns ───────────────────────────────────────────────────────────────

const STOP = new Set(
  "a an and the to of in on for with my me i im i'm it its is was be been being am are at by from that this these those so just really very not no yes but or if then than too also more less some any all much many get got go going went do did done doing have has had having feel feeling felt like about out up down into over can could would should will today day days time things thing something nothing anything bit lot little myself him her them they we you your our their what when how why who which there here".split(
    " "
  )
);
/** Plain word stem so walk / walks / walking / walked count as one. */
function stem(w: string) {
  let s = w.toLowerCase().replace(/[^a-z']/g, "").replace(/'s$/, "");
  if (s.length > 5 && s.endsWith("ing")) s = s.slice(0, -3);
  else if (s.length > 4 && s.endsWith("ed")) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith("s") && !s.endsWith("ss")) s = s.slice(0, -1);
  return s;
}
/** Most repeated words in one journal answer across check-ins (once per check-in). */
function repeatedWords(entries: HistoryEntry[], pick: (e: HistoryEntry) => string | null | undefined) {
  const count = new Map<string, { n: number; label: string; ids: Set<string> }>();
  for (const e of entries) {
    const text = pick(e);
    if (!text) continue;
    const seen = new Set<string>();
    for (const raw of text.split(/\s+/)) {
      const w = raw.toLowerCase().replace(/[^a-z']/g, "");
      if (w.length < 3 || STOP.has(w)) continue;
      const k = stem(w);
      if (!k || STOP.has(k) || seen.has(k)) continue;
      seen.add(k);
      const cur = count.get(k) ?? { n: 0, label: cap(k), ids: new Set<string>() };
      cur.n += 1;
      cur.ids.add(e.id);
      count.set(k, cur);
    }
  }
  return [...count.values()].filter((c) => c.n >= 2).sort((a, b) => b.n - a.n).slice(0, 5);
}

export const PATTERN_MIN = 10;

/** Longest and current runs of days in a row with a check-in. */

export function Patterns({ entries, scene }: { entries: HistoryEntry[]; scene: Scene }) {
  const since = Date.now() - 60 * 86_400_000;
  const recent = entries.filter((e) => new Date(e.occurred_at).getTime() >= since);
  // Always shown (2026-12-15); patterns fill in as check-ins add up.
  const helped = repeatedWords(recent, (e) => e.journal?.what_is_life_giving);
  const weighed = repeatedWords(recent, (e) => e.journal?.what_is_hard);

  // Low-body days and the words that came with them.
  const low = recent.filter((e) => e.body_score != null && e.body_score <= 4);
  const lowWords = new Map<string, number>();
  for (const e of low) {
    const w = wordOf(e);
    if (w) lowWords.set(w, (lowWords.get(w) ?? 0) + 1);
  }
  const lowTop = [...lowWords.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([w]) => w);

  // Heart on days a life-giving word came up vs other days.
  let heartLine: { word: string; on: number; off: number } | null = null;
  for (const h of helped) {
    const on = recent.filter((e) => h.ids.has(e.id) && e.heart_score != null).map((e) => e.heart_score!);
    const off = recent.filter((e) => !h.ids.has(e.id) && e.heart_score != null).map((e) => e.heart_score!);
    if (on.length < 2 || off.length < 2) continue;
    const a = on.reduce((x, y) => x + y, 0) / on.length;
    const b = off.reduce((x, y) => x + y, 0) / off.length;
    if (a - b >= 1) {
      heartLine = { word: h.label.toLowerCase(), on: Math.round(a * 10) / 10, off: Math.round(b * 10) / 10 };
      break;
    }
  }

  const chip = (t: string, n: number, bg: string) => (
    <View key={t} className="mb-1.5 mr-1.5 flex-row items-center rounded-full px-3 py-1.5" style={{ backgroundColor: bg, gap: 5 }}>
      <Text className="font-body text-xs font-semibold" style={{ color: INK }}>
        {t}
      </Text>
      <Text className="font-body text-[11px] font-bold" style={{ color: SUB }}>
        ×{n}
      </Text>
    </View>
  );
  // From check-ins alone, no journal needed (2026-12-15), so Patterns always
  // has something once there are a few days to look at.
  const facts: { dot: string; text: string }[] = [];
  const cores = new Map<string, { n: number; color: string }>();
  for (const e of recent) {
    const c = coreOf(e);
    if (c) cores.set(c.name, { n: (cores.get(c.name)?.n ?? 0) + 1, color: c.color });
  }
  const topCore = [...cores.entries()].sort((a, b) => b[1].n - a[1].n)[0];
  if (topCore && topCore[1].n >= 2) facts.push({ dot: topCore[1].color, text: `${topCore[0]} came up most: ${topCore[1].n} of ${recent.length} check-ins.` });
  const DAY = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
  const byDow = new Map<number, number[]>();
  for (const e of recent) {
    const t = total(e);
    if (t == null) continue;
    const d = new Date(e.occurred_at).getDay();
    byDow.set(d, [...(byDow.get(d) ?? []), t]);
  }
  const dowAvg = [...byDow.entries()].filter(([, v]) => v.length >= 2).map(([d, v]) => [d, v.reduce((a, b) => a + b, 0) / v.length] as const);
  if (dowAvg.length >= 3) {
    const best = [...dowAvg].sort((a, b) => b[1] - a[1])[0];
    const worst = [...dowAvg].sort((a, b) => a[1] - b[1])[0];
    if (best[1] - worst[1] >= 1.5) facts.push({ dot: DIMS[2].color, text: `${DAY[best[0]]} tend to feel lightest, ${DAY[worst[0]].toLowerCase()} heaviest.` });
  }
  const dimAvg = DIMS.map((d) => {
    const v = recent.map((e) => e[d.key]).filter((x): x is number => x != null);
    return { d, avg: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null, n: v.length };
  }).filter((x) => x.avg != null && x.n >= 3);
  if (dimAvg.length === 3) {
    const lowD = [...dimAvg].sort((a, b) => a.avg! - b.avg!)[0];
    const highD = [...dimAvg].sort((a, b) => b.avg! - a.avg!)[0];
    if (highD.avg! - lowD.avg! >= 1) facts.push({ dot: lowD.d.color, text: `${lowD.d.label} has been your lowest lately, ${highD.d.label.toLowerCase()} your highest.` });
  }
  const hours = recent.map((e) => new Date(e.occurred_at).getHours());
  if (hours.length >= 5) {
    const eve = hours.filter((h) => h >= 17).length / hours.length;
    const morn = hours.filter((h) => h < 12).length / hours.length;
    if (eve >= 0.6) facts.push({ dot: "#8E5CB8", text: "You mostly check in in the evening." });
    else if (morn >= 0.6) facts.push({ dot: "#E9B949", text: "You mostly check in in the morning." });
  }

  const nothing = !helped.length && !weighed.length && !lowTop.length && !heartLine && !facts.length;
  // How many pattern lines showed, never what they say (2026-12-16).
  const shown = facts.length + (helped.length ? 1 : 0) + (weighed.length ? 1 : 0) + (lowTop.length ? 1 : 0) + (heartLine ? 1 : 0);
  useEffect(() => {
    trackPatternsShown(shown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Card>
      <Heading scene={scene}>Patterns</Heading>
      {nothing && (
        <Text className="font-body text-sm" style={{ color: scene.subInk }}>
          Check in a few more times to see patterns here.
        </Text>
      )}
      {facts.map((f) => (
        <View key={f.text} className="mb-1.5 flex-row items-start" style={{ gap: 8 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: f.dot, marginTop: 5 }} />
          <Text className="flex-1 font-body text-sm" style={{ color: scene.ink }}>
            {f.text}
          </Text>
        </View>
      ))}
      {helped.length > 0 && (
        <View className="mb-2 mt-1">
          <Text className="mb-1.5 font-body text-xs font-bold" style={{ color: scene.ink }}>
            Gave you life
          </Text>
          <View className="flex-row flex-wrap">{helped.map((h) => chip(h.label, h.n, "#E4F0D8"))}</View>
        </View>
      )}
      {weighed.length > 0 && (
        <View className="mb-2">
          <Text className="mb-1.5 font-body text-xs font-bold" style={{ color: scene.ink }}>
            Weighed on you
          </Text>
          <View className="flex-row flex-wrap">{weighed.map((h) => chip(h.label, h.n, "#F6E0D8"))}</View>
        </View>
      )}
      {lowTop.length > 0 && (
        <View className="mt-1 flex-row items-start" style={{ gap: 8 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: DIMS[1].color, marginTop: 5 }} />
          <Text className="flex-1 font-body text-sm" style={{ color: scene.ink }}>
            Low body days: often {lowTop.join(" or ").toLowerCase()}.
          </Text>
        </View>
      )}
      {heartLine && (
        <View className="mt-1.5 flex-row items-start" style={{ gap: 8 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: DIMS[2].color, marginTop: 5 }} />
          <Text className="flex-1 font-body text-sm" style={{ color: scene.ink }}>
            Heart {heartLine.on} on days with {heartLine.word}, {heartLine.off} otherwise.
          </Text>
        </View>
      )}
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
