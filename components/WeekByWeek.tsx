import { useState } from "react";
import { Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { Card, Heading, coreOf, dayKeyOf, total } from "@/components/Analytics";
import { avg, repeatedWords, times } from "@/components/Patterns";
import type { HistoryEntry } from "@/lib/history";
import type { Scene } from "@/lib/scene";

/**
 * Week by week (2026-12-21, was a bar of feelings per week): the shape of
 * the weeks as a line, then a sentence about each one. Same voice as
 * Patterns: warm, plain, noticing, no scores.
 */

const INK = "#2E2416";
const SUB = "#6B5B44";
const PALE = "rgba(107,91,68,0.12)";
/** How far apart, out of 10, two averages must be before we say so. */
const APART = 0.7;

type Week = {
  ago: number;
  days: Date[];
  entries: HistoryEntry[];
  /** Average of Mind, Body and Heart out of 10, or null with no scores. */
  level: number | null;
  color: string;
};

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const sundayOf = (d: Date) => addDays(d, -d.getDay());
const short = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
export const agoLabel = (n: number) => (n === 0 ? "This week" : `${n} week${n === 1 ? "" : "s"} ago`);
const levelOf = (es: HistoryEntry[]) => {
  const scored = es.map(total).filter((t): t is number => t != null);
  return scored.length ? avg(scored) / 3 : null;
};

/** The feeling picked most, if any were. */
function topCore(es: HistoryEntry[]) {
  const found = new Map<string, { core: NonNullable<ReturnType<typeof coreOf>>; n: number }>();
  for (const e of es) {
    const core = coreOf(e);
    if (core) found.set(core.slug, { core, n: (found.get(core.slug)?.n ?? 0) + 1 });
  }
  return [...found.values()].sort((a, b) => b.n - a.n)[0];
}

/** Every week that touches the period on screen, oldest first, up to now. */
function weeksIn(entries: HistoryEntry[], start: Date, end: Date): Week[] {
  const now = new Date();
  const thisSunday = sundayOf(now);
  const out: Week[] = [];
  for (let s = sundayOf(start); s < end && s <= now; s = addDays(s, 7)) {
    const next = addDays(s, 7);
    const es = entries
      .filter((e) => {
        const t = new Date(e.occurred_at);
        return t >= s && t < next;
      })
      .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
    if (!es.length) continue;
    out.push({
      ago: Math.round((thisSunday.getTime() - s.getTime()) / (7 * 86_400_000)),
      days: Array.from({ length: 7 }, (_, i) => addDays(s, i)),
      entries: es,
      level: levelOf(es),
      color: topCore(es)?.core.color ?? "#C9BBA3",
    });
  }
  return out;
}

const FEELING_LINES: Record<string, string> = {
  happy: "*Joy* kept showing up.",
  sad: "*Sadness* stayed close. Go gently.",
  angry: "*Anger* kept coming up. It may be pointing at something.",
  fearful: "*Worry* stayed close. That's a lot to hold.",
  disgusted: "Something *didn't sit right* with you.",
  surprised: "Plenty *caught you off guard*.",
  bad: "You were *carrying a lot*.",
};

/** One sentence about a week. Words between *stars* are bold. */
function weekSentence(w: Week): string {
  const n = w.entries.length;
  if (n < 3) {
    if (w.ago === 0) return n === 1 ? "One check-in so far. *You showed up.*" : "Two check-ins so far. *You keep showing up.*";
    return `You checked in ${n === 1 ? "once" : "twice"}. *That counts.*`;
  }
  const scored = w.entries.filter((e) => total(e) != null);
  if (scored.length >= 4) {
    const half = Math.floor(scored.length / 2);
    const first = levelOf(scored.slice(0, half))!;
    const last = levelOf(scored.slice(half))!;
    if (last - first >= APART) return first <= 5 ? "It started heavy and *eased as it went on*." : "It *got lighter* as it went on.";
    if (first - last >= APART) return "It started lighter and *got heavier* later on.";
  }
  const top = topCore(w.entries);
  if (top && top.n / n > 0.5) return FEELING_LINES[top.core.slug] ?? "*One feeling* kept returning.";
  if (w.level != null && w.level >= 7) return "A *lighter week* overall.";
  if (w.level != null && w.level <= 4.5) return "A *tender week*. It asked a lot of you.";
  return "A *bit of everything*. That's real life.";
}

type Point = { i: number; level: number; color: string };

/** The hardest and lightest weeks, when they're far enough apart to name. */
function ends(points: Point[]) {
  if (points.length < 2) return null;
  const hardest = points.reduce((a, b) => (b.level < a.level ? b : a));
  const lightest = points.reduce((a, b) => (b.level > a.level ? b : a));
  return lightest.level - hardest.level >= APART ? { hardest, lightest } : null;
}

function shapeTitle(points: Point[]): string {
  if (points.length < 2) return "How your weeks have felt";
  const found = ends(points);
  if (!found) return "Your weeks held fairly steady";
  const first = points[0];
  const last = points[points.length - 1];
  const { hardest } = found;
  if (first.level - hardest.level >= APART && last.level - hardest.level >= APART) return "You dipped, then found your footing";
  if (last.level - first.level >= APART) return "It got lighter as the weeks went on";
  if (first.level - last.level >= APART) return "It got heavier as the weeks went on";
  return "Your weeks had ups and downs";
}

function Shape({ weeks, points }: { weeks: Week[]; points: Point[] }) {
  const [W, setW] = useState(0);
  const H = 124;
  const PAD = 34;
  const col = W / weeks.length;
  const x = (p: Point) => (p.i + 0.5) * col;
  // At least 3 points of range, so a small change doesn't look like a big one.
  const levels = points.map((p) => p.level);
  const middle = (Math.max(...levels) + Math.min(...levels)) / 2;
  const range = Math.max(3, Math.max(...levels) - Math.min(...levels));
  const y = (p: Point) => H / 2 - ((p.level - middle) / range) * (H - PAD * 2);
  const path = points
    .map((p, j) => {
      if (!j) return `M${x(p)} ${y(p)}`;
      const q = points[j - 1];
      const mid = (x(p) + x(q)) / 2;
      return `C${mid} ${y(q)} ${mid} ${y(p)} ${x(p)} ${y(p)}`;
    })
    .join(" ");
  const named = ends(points);
  const tag = (p: Point, text: string, top: number) => (
    <Text
      className="absolute font-body text-xs font-bold"
      style={{ color: INK, width: 70, textAlign: "center", left: Math.min(W - 70, Math.max(0, x(p) - 35)), top }}
    >
      {text}
    </Text>
  );
  return (
    <View className="mb-1 rounded-2xl pb-2.5" style={{ backgroundColor: "rgba(255,253,246,0.7)" }}>
      <View
        style={{ height: H }}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        accessible
        accessibilityLabel={
          named ? `Lightest: ${agoLabel(weeks[named.lightest.i].ago)}. Hardest: ${agoLabel(weeks[named.hardest.i].ago)}.` : "The weeks were close to each other."
        }
      >
        {W > 0 && (
          <>
            <Svg width={W} height={H}>
              <Path d={path} stroke="#E0A0AE" strokeWidth={4} fill="none" strokeLinecap="round" />
              {points.map((p) => (
                <Circle key={p.i} cx={x(p)} cy={y(p)} r={8} fill={p.color} stroke="#fff" strokeWidth={2.5} />
              ))}
            </Svg>
            {named && tag(named.lightest, "lightest", y(named.lightest) - 29)}
            {named && tag(named.hardest, "hardest", y(named.hardest) + 12)}
          </>
        )}
      </View>
      <View className="flex-row">
        {weeks.map((w) => (
          <View key={w.ago} className="flex-1 items-center" style={{ paddingHorizontal: 2 }}>
            <Text className="text-center font-body font-bold" style={{ color: INK, fontSize: 11, lineHeight: 14 }}>
              {agoLabel(w.ago)}
            </Text>
            <Text numberOfLines={1} className="text-center font-body" style={{ color: SUB, fontSize: weeks.length > 5 ? 8.5 : 10 }}>
              {short(w.days[0])}-{short(w.days[6])}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function WeekRow({ week, scene, first }: { week: Week; scene: Scene; first: boolean }) {
  const byDay = new Map(week.entries.map((e) => [dayKeyOf(new Date(e.occurred_at)), coreOf(e)?.color ?? "#C9BBA3"] as const));
  const gave = repeatedWords(week.entries, (e) => e.journal?.what_is_life_giving)[0];
  const hard = repeatedWords(week.entries, (e) => e.journal?.what_is_hard)[0];
  const chip = (word: string, rest: string, bg: string) => (
    <View className="rounded-full px-3 py-1" style={{ backgroundColor: bg }}>
      <Text className="font-body text-xs font-semibold" style={{ color: INK }}>
        {word.charAt(0).toUpperCase() + word.slice(1)} {rest}
      </Text>
    </View>
  );
  return (
    <View className="py-3" style={{ borderTopWidth: first ? 0 : 1, borderColor: "rgba(107,91,68,0.15)" }}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-baseline" style={{ gap: 6 }}>
          <Text className="font-body text-sm font-bold" style={{ color: scene.ink }}>
            {agoLabel(week.ago)}
          </Text>
          <Text className="font-body text-[11px]" style={{ color: scene.subInk }}>
            {short(week.days[0])}-{short(week.days[6])}
          </Text>
        </View>
        <View accessible accessibilityLabel={times(week.entries.length)} className="flex-row" style={{ gap: 3 }}>
          {week.days.map((d) => (
            <View key={d.getTime()} style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: byDay.get(dayKeyOf(d)) ?? PALE }} />
          ))}
        </View>
      </View>
      <Text className="mt-1 font-body text-sm" style={{ color: scene.ink }}>
        {weekSentence(week)
          .split("*")
          .map((t, i) =>
            i % 2 ? (
              <Text key={i} className="font-bold">
                {t}
              </Text>
            ) : (
              t
            )
          )}
      </Text>
      {(gave || hard) && (
        <View className="mt-2 flex-row flex-wrap" style={{ gap: 6 }}>
          {gave && chip(gave.word, "gave you life", "#E4F0D8")}
          {hard && chip(hard.word, "weighed on you", "#F6E0D8")}
        </View>
      )}
    </View>
  );
}

export function WeekByWeek({ entries, start, end, scene }: { entries: HistoryEntry[]; start: Date; end: Date; scene: Scene }) {
  const weeks = weeksIn(entries, start, end);
  if (weeks.length < 2) return null;
  const points = weeks.flatMap((w, i): Point[] => (w.level == null ? [] : [{ i, level: w.level, color: w.color }]));
  return (
    <Card>
      <Heading scene={scene}>Week by week</Heading>
      <Text className="mb-3 font-display text-2xl font-medium" style={{ color: scene.ink }}>
        {shapeTitle(points)}
      </Text>
      {points.length > 1 && <Shape weeks={weeks} points={points} />}
      {weeks.map((w, i) => (
        <WeekRow key={w.ago} week={w} scene={scene} first={i === 0} />
      ))}
    </Card>
  );
}
