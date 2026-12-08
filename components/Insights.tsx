import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { glassSurface } from "@/components/Glass";
import { findPrimary } from "@/lib/emotions";
import type { HistoryEntry } from "@/lib/history";
import type { Scene } from "@/lib/scene";

/**
 * History analytics, quiet version (2026-12-07): one glass card, thin bars,
 * soft colors and small type. Both parts follow the Week / Month view.
 *
 * Feelings: a slim bar of core feelings for the period with a small legend;
 * tap one to see the specific words under it.
 * Mind · Body · Heart: stacked rows (label, bar, average) so the numbers line
 * up for comparing, with a quiet change from the period before.
 */

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Family = { name: string; color: string; n: number; words: Map<string, number> };

function familyOf(e: HistoryEntry): { name: string; color: string } | null {
  if (e.emotion) return { name: cap(e.emotion.primary_name), color: e.emotion.primary_color };
  const p = findPrimary(e.quick_emotion_primary ?? undefined);
  return p ? { name: p.name, color: p.color } : null;
}

const DIMS = [
  { key: "mind_score", label: "Mind", color: "#8FA9D6" },
  { key: "body_score", label: "Body", color: "#93BE80" },
  { key: "heart_score", label: "Heart", color: "#E0A0AE" },
] as const;

const avgOf = (es: HistoryEntry[], key: (typeof DIMS)[number]["key"]) => {
  const v = es.map((e) => e[key]).filter((x): x is number => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

export function Insights({
  current,
  previous,
  period,
  label,
  scene,
}: {
  current: HistoryEntry[];
  previous: HistoryEntry[];
  period: "week" | "month";
  /** e.g. "this week", "November". */
  label: string;
  scene: Scene;
}) {
  const [open, setOpen] = useState<string | null>(null);

  const fams = new Map<string, Family>();
  for (const e of current) {
    const f = familyOf(e);
    if (!f) continue;
    const fam = fams.get(f.name) ?? { ...f, n: 0, words: new Map() };
    fam.n += 1;
    const w = e.emotion?.specific_name;
    if (w) fam.words.set(cap(w), (fam.words.get(cap(w)) ?? 0) + 1);
    fams.set(f.name, fam);
  }
  const list = [...fams.values()].sort((a, b) => b.n - a.n);
  const total = list.reduce((a, f) => a + f.n, 0);
  const sel = open ? fams.get(open) : undefined;

  const rows = DIMS.map((d) => ({ ...d, now: avgOf(current, d.key), before: avgOf(previous, d.key) }));
  const known = rows.filter((r) => r.now != null);
  const min = known.length ? Math.min(...known.map((r) => r.now!)) : 0;
  const atMin = known.filter((r) => Math.abs(r.now! - min) < 0.05);
  const lowest = known.length > 1 && atMin.length === 1 ? atMin[0].key : null;
  const prevWord = period === "week" ? "last week" : "last month";
  const inLabel = label.startsWith("this ") ? label : `in ${label}`;

  const heading = (t: string) => (
    <Text className="mb-2 font-body text-[11px] font-semibold" style={{ color: scene.subInk, letterSpacing: 0.4 }}>
      {t}
    </Text>
  );

  if (current.length === 0) {
    return (
      <View className="mb-5 rounded-3xl px-4 py-4" style={glassSurface}>
        <Text className="font-body text-sm" style={{ color: scene.subInk }}>
          No check-ins {inLabel} yet.
        </Text>
      </View>
    );
  }

  return (
    <View className="mb-5 rounded-3xl px-4 py-4" style={glassSurface}>
      {heading(`Feelings ${inLabel} · ${total} check-in${total === 1 ? "" : "s"}`)}
      <View className="flex-row overflow-hidden rounded-full" style={{ height: 10, gap: 2 }}>
        {list.map((f) => (
          <Pressable
            key={f.name}
            onPress={() => setOpen(open === f.name ? null : f.name)}
            style={{ flex: f.n, backgroundColor: f.color, opacity: open && open !== f.name ? 0.3 : 0.85 }}
          />
        ))}
      </View>
      <View className="mt-2 flex-row flex-wrap" style={{ gap: 12 }}>
        {list.map((f) => (
          <Pressable
            key={f.name}
            onPress={() => setOpen(open === f.name ? null : f.name)}
            accessibilityRole="button"
            accessibilityLabel={`${f.name}, ${f.n} of ${total}`}
            className="flex-row items-center hover:opacity-70"
            style={{ opacity: open && open !== f.name ? 0.45 : 1 }}
          >
            <View className="mr-1.5 h-2 w-2 rounded-full" style={{ backgroundColor: f.color }} />
            <Text className="font-body text-xs" style={{ color: scene.ink, fontWeight: open === f.name ? "700" : "500" }}>
              {f.name} {Math.round((f.n / total) * 100)}%
            </Text>
          </Pressable>
        ))}
      </View>
      {sel && sel.words.size > 0 && (
        <View className="mt-3">
          {[...sel.words.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([w, n]) => (
              <View key={w} className="mb-1 flex-row items-center">
                <Text className="w-24 font-body text-xs" style={{ color: scene.ink }} numberOfLines={1}>
                  {w}
                </Text>
                <View className="mx-2 h-1.5 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: "rgba(255,255,255,0.35)" }}>
                  <View style={{ width: `${(n / sel.n) * 100}%`, height: "100%", backgroundColor: sel.color, opacity: 0.85 }} />
                </View>
                <Text className="w-5 text-right font-body text-xs" style={{ color: scene.subInk }}>
                  {n}
                </Text>
              </View>
            ))}
        </View>
      )}

      <View className="my-4" style={{ height: 1, backgroundColor: "rgba(255,255,255,0.45)" }} />

      {heading(`Averages ${inLabel}`)}
      {rows.map((r) => {
        const delta = r.now != null && r.before != null ? Math.round((r.now - r.before) * 10) / 10 : null;
        return (
          <View key={r.key} className="mb-2 flex-row items-center">
            <Text className="w-14 font-body text-xs font-semibold" style={{ color: scene.ink }}>
              {r.label}
            </Text>
            <View className="mr-3 h-1.5 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: "rgba(255,255,255,0.35)" }}>
              <View style={{ width: `${((r.now ?? 0) / 10) * 100}%`, height: "100%", backgroundColor: r.color }} />
            </View>
            <Text className="w-8 text-right font-body text-sm font-semibold" style={{ color: scene.ink }}>
              {r.now == null ? "–" : r.now.toFixed(1)}
            </Text>
            <Text className="w-28 text-right font-body text-[11px]" style={{ color: scene.subInk }}>
              {delta == null ? "" : delta === 0 ? `same as ${prevWord}` : `${delta > 0 ? "+" : ""}${delta} vs ${prevWord}`}
            </Text>
          </View>
        );
      })}
      {lowest && (
        <Text className="mt-1 font-body text-[11px]" style={{ color: scene.subInk }}>
          {rows.find((r) => r.key === lowest)!.label} was your lowest {label}.
        </Text>
      )}
    </View>
  );
}
