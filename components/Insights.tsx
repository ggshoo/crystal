import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { glassSurface } from "@/components/Glass";
import { findPrimary } from "@/lib/emotions";
import type { HistoryEntry } from "@/lib/history";
import type { Scene } from "@/lib/scene";

/**
 * History analytics (2026-12-03).
 *
 * FeelingsBreakdown: every check-in ever, by core feeling (color-coded,
 * sized by count). Tap a feeling to see the specific words underneath it
 * and how often each came up.
 *
 * BodyMindHeart: averages for the period on screen (this week / a month)
 * side by side, the lowest one marked, and the change from the period
 * before (last week / last month).
 */

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Family = { name: string; color: string; n: number; words: Map<string, number> };

function familyOf(e: HistoryEntry): { name: string; color: string } | null {
  if (e.emotion) return { name: cap(e.emotion.primary_name), color: e.emotion.primary_color };
  const p = findPrimary(e.quick_emotion_primary ?? undefined);
  return p ? { name: p.name, color: p.color } : null;
}

// ─── Feelings ───────────────────────────────────────────────────────────────

export function FeelingsBreakdown({ entries, scene }: { entries: HistoryEntry[]; scene: Scene }) {
  const [open, setOpen] = useState<string | null>(null);

  const fams = new Map<string, Family>();
  for (const e of entries) {
    const f = familyOf(e);
    if (!f) continue;
    const fam = fams.get(f.name) ?? { ...f, n: 0, words: new Map() };
    fam.n += 1;
    const word = e.emotion?.specific_name;
    if (word) fam.words.set(cap(word), (fam.words.get(cap(word)) ?? 0) + 1);
    fams.set(f.name, fam);
  }
  const list = [...fams.values()].sort((a, b) => b.n - a.n);
  const total = list.reduce((a, f) => a + f.n, 0);
  if (total === 0) return null;
  const sel = open ? fams.get(open) : undefined;

  return (
    <View className="mb-5 rounded-3xl px-4 py-4" style={glassSurface}>
      <View className="mb-3 flex-row items-baseline justify-between">
        <Text className="font-body text-[11px] font-bold uppercase tracking-widest" style={{ color: scene.subInk }}>
          Your feelings
        </Text>
        <Text className="font-body text-[11px] font-semibold" style={{ color: scene.subInk }}>
          {total} check-in{total === 1 ? "" : "s"}, all time
        </Text>
      </View>

      {/* Tiles sized by how often each feeling came up */}
      <View className="flex-row" style={{ height: 76, gap: 3 }}>
        {list.map((f) => {
          const isOpen = open === f.name;
          const faded = !!open && !isOpen;
          return (
            <Pressable
              key={f.name}
              onPress={() => setOpen(isOpen ? null : f.name)}
              accessibilityRole="button"
              accessibilityLabel={`${f.name}, ${f.n} of ${total}`}
              className="justify-end px-2 pb-2 transition-all duration-200"
              style={{
                flex: f.n,
                minWidth: 34,
                backgroundColor: f.color,
                opacity: faded ? 0.35 : 1,
                borderRadius: 10,
                borderWidth: isOpen ? 2 : 0,
                borderColor: "#2E2416",
              }}
            >
              <Text numberOfLines={1} className="font-body text-xs font-bold" style={{ color: "#2E2416" }}>
                {f.name}
              </Text>
              <Text numberOfLines={1} className="font-body text-[11px] font-semibold" style={{ color: "#2E2416", opacity: 0.75 }}>
                {Math.round((f.n / total) * 100)}% · {f.n}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {!sel ? (
        <Text className="mt-2 font-body text-[11px]" style={{ color: scene.subInk }}>
          Tap a feeling to see the words underneath it.
        </Text>
      ) : (
        <View className="mt-4">
          <Text className="mb-2 font-body text-sm font-bold" style={{ color: scene.ink }}>
            Within {sel.name.toLowerCase()}
          </Text>
          {sel.words.size === 0 ? (
            <Text className="font-body text-xs" style={{ color: scene.subInk }}>
              No specific words picked yet.
            </Text>
          ) : (
            [...sel.words.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([w, n], _i, arr) => (
                <View key={w} className="mb-1.5 flex-row items-center">
                  <Text className="w-28 font-body text-xs font-semibold" style={{ color: scene.ink }} numberOfLines={1}>
                    {w}
                  </Text>
                  <View className="mx-2 h-3 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: "rgba(255,255,255,0.3)" }}>
                    <View style={{ width: `${(n / arr[0][1]) * 100}%`, height: "100%", backgroundColor: sel.color, borderRadius: 99 }} />
                  </View>
                  <Text className="w-6 text-right font-body text-xs font-bold" style={{ color: scene.ink }}>
                    {n}
                  </Text>
                </View>
              ))
          )}
        </View>
      )}
    </View>
  );
}

// ─── Mind / body / heart ────────────────────────────────────────────────────

const DIMS = [
  { key: "mind_score", label: "Mind", color: "#6F95CF" },
  { key: "body_score", label: "Body", color: "#6FA857" },
  { key: "heart_score", label: "Heart", color: "#D9748A" },
] as const;

const avgOf = (es: HistoryEntry[], key: (typeof DIMS)[number]["key"]) => {
  const v = es.map((e) => e[key]).filter((x): x is number => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

export function BodyMindHeart({
  current,
  previous,
  period,
  label,
  scene,
}: {
  /** e.g. "this week", "November". */
  label: string;
  /** Check-ins in the period on screen. */
  current: HistoryEntry[];
  /** Check-ins in the period before it. */
  previous: HistoryEntry[];
  /** "week" or "month" (for the wording). */
  period: "week" | "month";
  scene: Scene;
}) {
  const rows = DIMS.map((d) => ({ ...d, now: avgOf(current, d.key), before: avgOf(previous, d.key) }));
  const known = rows.filter((r) => r.now != null);
  // Only call one out when it really is lower than the rest.
  const min = Math.min(...known.map((r) => r.now!));
  const atMin = known.filter((r) => Math.abs(r.now! - min) < 0.05);
  const lowest = known.length > 1 && atMin.length === 1 ? atMin[0].key : null;
  const prevWord = period === "week" ? "last week" : "last month";

  return (
    <View className="mb-5 rounded-3xl px-4 py-4" style={glassSurface}>
      <Text className="mb-3 font-body text-[11px] font-bold uppercase tracking-widest" style={{ color: scene.subInk }}>
        Mind · Body · Heart · {label}
      </Text>
      {known.length === 0 ? (
        <Text className="font-body text-sm" style={{ color: scene.subInk }}>
          No scores for {label} yet.
        </Text>
      ) : (
        <View className="flex-row gap-3">
          {rows.map((r) => {
            const delta = r.now != null && r.before != null ? Math.round((r.now - r.before) * 10) / 10 : null;
            const isLow = r.key === lowest;
            return (
              <View
                key={r.key}
                className="flex-1 items-center rounded-2xl px-2 py-3"
                style={{
                  backgroundColor: "rgba(255,255,255,0.55)",
                  borderWidth: isLow ? 2 : 1,
                  borderColor: isLow ? "#E8826F" : "rgba(255,255,255,0.8)",
                }}
              >
                <Text className="font-body text-xs font-bold uppercase tracking-widest" style={{ color: "#6B5B44" }}>
                  {r.label}
                </Text>
                <Text className="font-display text-4xl font-medium" style={{ color: "#2E2416" }}>
                  {r.now == null ? "–" : r.now.toFixed(1)}
                </Text>
                {/* bar out of 10 */}
                <View className="my-1.5 h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: "rgba(46,36,22,0.1)" }}>
                  <View style={{ width: `${((r.now ?? 0) / 10) * 100}%`, height: "100%", backgroundColor: r.color, borderRadius: 99 }} />
                </View>
                <Text
                  className="text-center font-body text-[11px] font-semibold"
                  style={{ color: delta == null ? "#9A8B76" : delta > 0 ? "#3E7D3A" : delta < 0 ? "#B4493A" : "#6B5B44" }}
                >
                  {delta == null
                    ? `no ${prevWord} data`
                    : delta === 0
                      ? `same as ${prevWord}`
                      : `${delta > 0 ? "▲ +" : "▼ "}${delta} vs ${prevWord}`}
                </Text>
                {isLow && (
                  <Text className="mt-1 font-body text-[10px] font-bold uppercase tracking-widest" style={{ color: "#B4493A" }}>
                    lowest
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}
