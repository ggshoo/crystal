import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { Card, Heading, coreOf } from "@/components/Analytics";
import { agoLabel } from "@/components/WeekByWeek";
import type { HistoryEntry } from "@/lib/history";
import type { Scene } from "@/lib/scene";

/**
 * Feelings on History: how the period's check-ins split across the core
 * feelings, as a donut (2026-12-21). In Week view the week before sits
 * beside it. Tap a slice or a name for that feeling's page.
 */

type Part = { name: string; color: string; slug: string; n: number };

/** The core feelings picked, most first. */
function partsOf(entries: HistoryEntry[]): Part[] {
  const counts = new Map<string, Part>();
  for (const e of entries) {
    const c = coreOf(e);
    if (c) counts.set(c.slug, { ...c, n: (counts.get(c.slug)?.n ?? 0) + 1 });
  }
  return [...counts.values()].sort((a, b) => b.n - a.n);
}
const sumOf = (parts: Part[]) => parts.reduce((n, p) => n + p.n, 0);

/** One ring slice between two turns (0 to 1, clockwise from the top). */
function arc(from: number, to: number, c: number, r: number) {
  const at = (t: number) => {
    const a = t * 2 * Math.PI - Math.PI / 2;
    return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  };
  return `M${at(from)} A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${at(to)}`;
}

function Donut({ parts, count, size, scene, onOpen }: { parts: Part[]; count: number; size: number; scene: Scene; onOpen: (slug: string) => void }) {
  const ring = size * 0.18;
  const r = (size - ring) / 2;
  const gap = 2 / (2 * Math.PI * r);
  const sum = sumOf(parts);
  let turn = 0;
  const slices = parts.map((p) => {
    const from = turn;
    turn += p.n / sum;
    return { ...p, d: arc(from + gap / 2, turn - gap / 2, size / 2, r) };
  });
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        {slices.length === 1 ? (
          <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={slices[0].color} strokeWidth={ring} onPress={() => onOpen(slices[0].slug)} />
        ) : (
          slices.map((p) => <Path key={p.slug} d={p.d} fill="none" stroke={p.color} strokeWidth={ring} onPress={() => onOpen(p.slug)} />)
        )}
      </Svg>
      <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
        <Text className="font-display text-3xl font-medium" style={{ color: scene.ink, lineHeight: 34 }}>
          {count}
        </Text>
        <Text className="font-body font-semibold" style={{ color: scene.subInk, fontSize: 11 }}>
          check-in{count === 1 ? "" : "s"}
        </Text>
      </View>
    </View>
  );
}

/**
 * What changed, in a sentence. Compares shares, since weeks can have
 * different numbers of check-ins, and says nothing about very short weeks.
 */
function changeLine(now: Part[], before: Part[], isThisWeek: boolean): string | null {
  const [a, b] = [sumOf(now), sumOf(before)];
  if (a < 3) return isThisWeek ? "Your week is just getting started." : null;
  if (b < 3) return null;
  const share = (parts: Part[], sum: number, slug: string) => (parts.find((p) => p.slug === slug)?.n ?? 0) / sum;
  const biggest = [...new Map([...now, ...before].map((p) => [p.slug, p])).values()]
    .map((p) => ({ name: p.name, by: share(now, a, p.slug) - share(before, b, p.slug) }))
    .sort((x, y) => Math.abs(y.by) - Math.abs(x.by))[0];
  if (Math.abs(biggest.by) < 0.2) return "A similar mix to the week before.";
  return `*${biggest.name}* came up ${biggest.by > 0 ? "more" : "less"} than the week before.`;
}

export function Feelings({
  entries,
  scene,
  weekBefore,
}: {
  entries: HistoryEntry[];
  scene: Scene;
  /** Week view only: the week before, and how many weeks ago the shown one is. */
  weekBefore?: { entries: HistoryEntry[]; ago: number };
}) {
  const router = useRouter();
  const open = (slug: string) => router.push(`/feeling/${slug}`);
  const parts = partsOf(entries);
  const sum = sumOf(parts);
  const before = weekBefore ? partsOf(weekBefore.entries) : [];

  if (weekBefore && sum && before.length) {
    // Every feeling from either week, this week's first.
    const all = [...parts, ...before.filter((b) => !parts.some((p) => p.slug === b.slug))];
    const count = (list: Part[], slug: string) => list.find((p) => p.slug === slug)?.n ?? 0;
    const line = changeLine(parts, before, weekBefore.ago === 0);
    // Both donuts go round in the same order, so they're easy to compare.
    const beforeInOrder = all.flatMap((p) => before.filter((b) => b.slug === p.slug));
    const sides = [
      { label: agoLabel(weekBefore.ago + 1), parts: beforeInOrder, count: weekBefore.entries.length },
      { label: agoLabel(weekBefore.ago), parts, count: entries.length },
    ];
    return (
      <Card>
        <Heading scene={scene}>Feelings</Heading>
        {line && (
          <Text className="mb-3 font-body text-sm" style={{ color: scene.ink }}>
            {line.split("*").map((t, i) =>
              i % 2 ? (
                <Text key={i} className="font-bold">
                  {t}
                </Text>
              ) : (
                t
              )
            )}
          </Text>
        )}
        <View className="flex-row justify-around">
          {sides.map((s) => (
            <View key={s.label} className="items-center" style={{ gap: 8 }}>
              <Text className="font-body text-xs font-bold" style={{ color: scene.ink }}>
                {s.label}
              </Text>
              <Donut parts={s.parts} count={s.count} size={112} scene={scene} onOpen={open} />
            </View>
          ))}
        </View>
        <View className="mt-3">
          {all.map((p) => {
            const [then, now] = [count(before, p.slug), count(parts, p.slug)];
            return (
              <Pressable
                key={p.slug}
                accessibilityRole="button"
                accessibilityLabel={`${p.name}: ${then} ${sides[0].label}, ${now} ${sides[1].label}`}
                onPress={() => open(p.slug)}
                className="flex-row items-center hover:opacity-70"
                style={{ paddingVertical: 4 }}
              >
                <Tally n={then} color={p.color} scene={scene} side="left" />
                <Text className="text-center font-body text-sm font-semibold" style={{ color: scene.ink, width: 88 }}>
                  {p.name}
                </Text>
                <Tally n={now} color={p.color} scene={scene} side="right" />
              </Pressable>
            );
          })}
        </View>
      </Card>
    );
  }

  if (!sum) return null;
  const pct = (n: number) => Math.round((n / sum) * 100);
  return (
    <Card>
      <Heading scene={scene}>Feelings</Heading>
      <View className="flex-row items-center" style={{ gap: 20 }}>
        <Donut parts={parts} count={entries.length} size={132} scene={scene} onOpen={open} />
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

/** One dot per check-in, growing out from the feeling's name in the middle. */
function Tally({ n, color, scene, side }: { n: number; color: string; scene: Scene; side: "left" | "right" }) {
  return (
    <View className="flex-1 items-center" style={{ flexDirection: side === "left" ? "row-reverse" : "row", gap: 3 }}>
      {n ? (
        Array.from({ length: n }, (_, i) => <View key={i} style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: color, borderWidth: 1, borderColor: "rgba(255,253,246,0.8)" }} />)
      ) : (
        <Text className="font-body text-xs" style={{ color: scene.subInk }}>
          none
        </Text>
      )}
    </View>
  );
}
