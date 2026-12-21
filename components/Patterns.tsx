import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Card, DIMS, cap, coreOf, one, total, wordOf } from "@/components/Analytics";
import { trackPatternsShown } from "@/lib/analytics";
import type { HistoryEntry } from "@/lib/history";
import type { Scene } from "@/lib/scene";

/**
 * Patterns on History: short lines about the last 60 days. Tap a line or a
 * word to see the check-ins and numbers behind it, and tap the heading to
 * hide the whole section (2026-12-21).
 *
 * The lines are said the way a licensed clinical social worker might say
 * them: warm, plain, noticing, never a verdict, and no scores. The numbers
 * belong in the evidence.
 *
 * Each pattern carries its own evidence, built from the same numbers that
 * made the line, so the two can't disagree.
 */

const INK = "#2E2416";
const SUB = "#6B5B44";
export const WINDOW_DAYS = 60;
const FIRST_ROWS = 5;

export type Bar = { label: string; value: number; max: number; text: string; color: string; faint?: boolean };
type Row = { entry: HistoryEntry; detail?: string; quote?: Quote };
type Evidence = { how: string; bars?: Bar[]; groups: { title: string; rows: Row[] }[] };
/** `text` marks its key words with *stars*, shown in bold. */
export type Fact = { id: string; dot: string; text: string; evidence: Evidence };
type Word = { id: string; label: string; n: number; evidence: Evidence };
type Quote = { text: string; hit: boolean }[];

export const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
export const times = (n: number) => `${n} check-in${n === 1 ? "" : "s"}`;

// ─── Journal words ──────────────────────────────────────────────────────────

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
/** The stem a word is counted under, or null for words that are skipped. */
function countedStem(raw: string): string | null {
  const w = raw.toLowerCase().replace(/[^a-z']/g, "");
  if (w.length < 3 || STOP.has(w)) return null;
  const k = stem(w);
  return !k || STOP.has(k) ? null : k;
}
/** The plain word if it was ever written, or else the form written most, so "dancing" never shows as "danc". */
function usualForm(texts: string[], key: string): string {
  const forms = new Map<string, number>();
  for (const t of texts)
    for (const raw of t.split(/\s+/)) {
      if (countedStem(raw) !== key) continue;
      const w = raw.toLowerCase().replace(/[^a-z']/g, "").replace(/^'+|'+$|'s$/g, "");
      forms.set(w, (forms.get(w) ?? 0) + 1);
    }
  if (forms.has(key)) return key;
  return [...forms.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? key;
}
/** The sentences of an answer that hold the word, with the word marked. */
export function quoteFor(text: string, key: string): Quote {
  const holds = (s: string) => s.split(/\s+/).some((w) => countedStem(w) === key);
  const kept = text.split(/(?<=[.!?])\s+|\n+/).filter(holds).join(" … ");
  return kept.split(/(\s+)/).map((t) => ({ text: t, hit: countedStem(t) === key }));
}

export type Pick = (e: HistoryEntry) => string | null | undefined;
/** Most repeated words in one journal answer across check-ins (once per check-in). */
export function repeatedWords(entries: HistoryEntry[], pick: Pick) {
  const found = new Map<string, HistoryEntry[]>();
  for (const e of entries) {
    const keys = new Set((pick(e) ?? "").split(/\s+/).map(countedStem));
    for (const k of keys) if (k) found.set(k, [...(found.get(k) ?? []), e]);
  }
  return [...found.entries()]
    .filter(([, es]) => es.length >= 2)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 5)
    .map(([key, es]) => ({ key, entries: es, word: usualForm(es.map((e) => pick(e)!), key) }));
}

// ─── Working out the patterns ───────────────────────────────────────────────

export const DAY = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
const MBH = (e: HistoryEntry) => `Mind ${e.mind_score} · Body ${e.body_score} · Heart ${e.heart_score}`;

function findPatterns(entries: HistoryEntry[]) {
  const since = Date.now() - WINDOW_DAYS * 86_400_000;
  const recent = entries.filter((e) => new Date(e.occurred_at).getTime() >= since);
  const facts: Fact[] = [];

  // The feeling that came up most.
  const cores = new Map<string, { color: string; es: HistoryEntry[] }>();
  for (const e of recent) {
    const c = coreOf(e);
    if (c) cores.set(c.name, { color: c.color, es: [...(cores.get(c.name)?.es ?? []), e] });
  }
  const ranked = [...cores.entries()].sort((a, b) => b[1].es.length - a[1].es.length);
  const top = ranked[0];
  if (top && top[1].es.length >= 2) {
    const [name, { color, es }] = top;
    const unnamed = recent.length - ranked.reduce((n, [, v]) => n + v.es.length, 0);
    const bars: Bar[] = ranked.map(([label, v]) => ({ label, value: v.es.length, max: es.length, text: `${v.es.length}`, color: v.color }));
    if (unnamed) bars.push({ label: "None picked", value: unnamed, max: Math.max(es.length, unnamed), text: `${unnamed}`, color: SUB, faint: true });
    facts.push({
      id: "feeling",
      dot: color,
      text: `*${name}* is the feeling you've named most lately.`,
      evidence: {
        how: `You picked ${name.toLowerCase()} in ${es.length} of ${times(recent.length)}. Here is how all your feelings split.`,
        bars,
        groups: [{ title: `When you picked ${name.toLowerCase()}`, rows: es.map((entry) => ({ entry })) }],
      },
    });
  }

  // Lightest and heaviest weekday, by Mind + Body + Heart.
  const byDow = new Map<number, HistoryEntry[]>();
  for (const e of recent) {
    if (total(e) == null) continue;
    const d = new Date(e.occurred_at).getDay();
    byDow.set(d, [...(byDow.get(d) ?? []), e]);
  }
  const dow = [...byDow.entries()].map(([d, es]) => ({ d, es, avg: avg(es.map((e) => total(e)!)) }));
  const compared = dow.filter((x) => x.es.length >= 2);
  if (compared.length >= 3) {
    const best = compared.reduce((a, b) => (b.avg > a.avg ? b : a));
    const worst = compared.reduce((a, b) => (b.avg < a.avg ? b : a));
    if (best.avg - worst.avg >= 1.5) {
      const skipped = dow.some((x) => x.es.length < 2);
      facts.push({
        id: "weekday",
        dot: DIMS[2].color,
        text: `*${DAY[best.d]}* tend to feel lightest. *${DAY[worst.d]}* seem to carry more weight.`,
        evidence: {
          how:
            "For each day of the week, we averaged your Mind, Body and Heart scores into one number out of 10. Higher is lighter." +
            (skipped ? " Faded days have only one check-in, so they weren't compared." : ""),
          bars: [...dow]
            .sort((a, b) => a.d - b.d)
            .map((x) => ({
              label: DAY[x.d],
              value: x.avg / 3,
              max: 10,
              text: `${one(x.avg / 3)} (${x.es.length})`,
              color: x === best ? "#93BE80" : x === worst ? "#D98A7A" : "#C9BBA3",
              faint: x.es.length < 2,
            })),
          groups: [best, worst].map((x) => ({
            title: `Your ${DAY[x.d]}`,
            rows: x.es.map((entry) => ({ entry, detail: MBH(entry) })),
          })),
        },
      });
    }
  }

  // Lowest and highest of Mind / Body / Heart.
  const dims = DIMS.map((d) => {
    const es = recent.filter((e) => e[d.key] != null);
    return { d, es, avg: es.length ? avg(es.map((e) => e[d.key]!)) : 0 };
  }).filter((x) => x.es.length >= 3);
  if (dims.length === 3) {
    const low = dims.reduce((a, b) => (b.avg < a.avg ? b : a));
    const high = dims.reduce((a, b) => (b.avg > a.avg ? b : a));
    if (high.avg - low.avg >= 1) {
      const { key, label, color } = low.d;
      const lowest = [...low.es].sort((a, b) => a[key]! - b[key]!).slice(0, FIRST_ROWS);
      facts.push({
        id: "dims",
        dot: color,
        text: `Your *${high.d.label.toLowerCase()}* has been doing best lately. Your *${label.toLowerCase()}* may need a little more care.`,
        evidence: {
          how: `We averaged each score, out of 10, across ${times(low.es.length)}.`,
          bars: dims.map((x) => ({ label: x.d.label, value: x.avg, max: 10, text: one(x.avg), color: x.d.color })),
          groups: [{ title: `Your lowest ${label.toLowerCase()} scores`, rows: lowest.map((entry) => ({ entry, detail: MBH(entry) })) }],
        },
      });
    }
  }

  // Time of day.
  if (recent.length >= 5) {
    const hour = (e: HistoryEntry) => new Date(e.occurred_at).getHours();
    const parts = [
      { name: "morning", label: "Before noon", color: "#E9B949", es: recent.filter((e) => hour(e) < 12) },
      { name: "afternoon", label: "Noon to 5", color: "#E59A6A", es: recent.filter((e) => hour(e) >= 12 && hour(e) < 17) },
      { name: "evening", label: "After 5", color: "#8E5CB8", es: recent.filter((e) => hour(e) >= 17) },
    ];
    const most = parts.find((p) => p.name !== "afternoon" && p.es.length / recent.length >= 0.6);
    if (most)
      facts.push({
        id: "hours",
        dot: most.color,
        text: `*${cap(most.name)}s* seem to be when you make time for yourself.`,
        evidence: {
          how: `We looked at the time of each check-in. ${most.es.length} of ${recent.length} were in the ${most.name}.`,
          bars: parts.map((p) => ({ label: p.label, value: p.es.length, max: recent.length, text: `${p.es.length}`, color: p.color })),
          groups: [
            {
              title: `Your ${most.name} check-ins`,
              rows: most.es.map((entry) => ({
                entry,
                detail: new Date(entry.occurred_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
              })),
            },
          ],
        },
      });
  }

  // Repeated journal words.
  const gave: Pick = (e) => e.journal?.what_is_life_giving;
  const hard: Pick = (e) => e.journal?.what_is_hard;
  const words = (pick: Pick, kind: string, question: string) =>
    repeatedWords(recent, pick).map(
      (w): Word & { key: string; word: string; entries: HistoryEntry[] } => ({
        ...w,
        id: `${kind}:${w.key}`,
        label: cap(w.word),
        n: w.entries.length,
        evidence: {
          how: `This word was in ${w.entries.length} of your journal answers about ${question}. Close forms, like walk and walking, count as one word.`,
          groups: [{ title: "What you wrote", rows: w.entries.map((entry) => ({ entry, quote: quoteFor(pick(entry)!, w.key) })) }],
        },
      })
    );
  const helped = words(gave, "gave", "what gave you life");
  const weighed = words(hard, "hard", "what was hard");

  // Low body days and the feelings that came with them.
  const more: Fact[] = [];
  const low = recent.filter((e) => e.body_score != null && e.body_score <= 4);
  const lowWords = new Map<string, HistoryEntry[]>();
  for (const e of low) {
    const w = wordOf(e);
    if (w) lowWords.set(w, [...(lowWords.get(w) ?? []), e]);
  }
  const lowRanked = [...lowWords.entries()].sort((a, b) => b[1].length - a[1].length);
  const lowTop = lowRanked.filter(([, es]) => es.length >= 2).slice(0, 2);
  if (lowTop.length)
    more.push({
      id: "lowbody",
      dot: DIMS[1].color,
      text: `When your *body* feels low, ${lowTop.map(([w]) => `*${w.toLowerCase()}*`).join(" and ")} often ${lowTop.length === 1 ? "comes" : "come"} with it.`,
      evidence: {
        how: `You scored Body 4 or lower in ${times(low.length)}. We counted the feelings you picked in those.`,
        bars: lowRanked
          .slice(0, FIRST_ROWS)
          .map(([label, es]) => ({ label, value: es.length, max: low.length, text: `${es.length}`, color: coreOf(es[0])?.color ?? DIMS[1].color })),
        groups: [{ title: "Your low body days", rows: low.map((entry) => ({ entry, detail: `Body ${entry.body_score}` })) }],
      },
    });

  // Heart on days a life-giving word came up vs other days.
  for (const h of helped) {
    const scored = recent.filter((e) => e.heart_score != null);
    const on = scored.filter((e) => h.entries.includes(e));
    const off = scored.filter((e) => !h.entries.includes(e));
    if (on.length < 2 || off.length < 2) continue;
    const a = avg(on.map((e) => e.heart_score!));
    const b = avg(off.map((e) => e.heart_score!));
    if (a - b < 1) continue;
    more.push({
      id: "heart",
      dot: DIMS[2].color,
      text: `Your *heart* tends to feel fuller on days you mention *${h.word}*.`,
      evidence: {
        how: `When you wrote about ${h.word}, your Heart score averaged ${one(a)} out of 10. The rest of the time it averaged ${one(b)}. The two came up together, which doesn't mean one caused the other.`,
        bars: [
          { label: `With ${h.word}`, value: a, max: 10, text: `${one(a)} (${on.length})`, color: DIMS[2].color },
          { label: "Other days", value: b, max: 10, text: `${one(b)} (${off.length})`, color: "#C9BBA3" },
        ],
        groups: [
          { title: `Days with ${h.word}`, rows: on.map((entry) => ({ entry, detail: `Heart ${entry.heart_score}`, quote: quoteFor(gave(entry)!, h.key) })) },
        ],
      },
    });
    break;
  }

  return { facts, helped, weighed, more };
}

// ─── Showing them ───────────────────────────────────────────────────────────

// Kept while the app is open, so the section stays hidden when a day is
// opened and closed or History is left and reopened.
let hiddenNow = false;

export function Patterns({ entries, scene }: { entries: HistoryEntry[]; scene: Scene }) {
  const { facts, helped, weighed, more } = useMemo(() => findPatterns(entries), [entries]);
  const [hidden, setHidden] = useState(hiddenNow);
  const [openId, setOpenId] = useState<string | null>(null);
  const toggle = (id: string) => setOpenId((cur) => (cur === id ? null : id));

  // How many pattern lines showed, never what they say (2026-12-16).
  const shown = facts.length + more.length + (helped.length ? 1 : 0) + (weighed.length ? 1 : 0);
  useEffect(() => {
    trackPatternsShown(shown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const line = (f: Fact) => <FactLine key={f.id} fact={f} open={openId === f.id} onPress={() => toggle(f.id)} scene={scene} />;

  const wordGroup = (title: string, words: Word[], bg: string) => {
    const open = words.find((w) => w.id === openId);
    return (
      words.length > 0 && (
        <View className="mb-1 mt-2">
          <Text className="mb-1.5 font-body text-xs font-bold" style={{ color: scene.ink }}>
            {title}
          </Text>
          <View className="flex-row flex-wrap">
            {words.map((w) => (
              <Pressable
                key={w.id}
                accessibilityRole="button"
                aria-expanded={open === w}
                accessibilityLabel={`${w.label}, ${times(w.n)}`}
                onPress={() => toggle(w.id)}
                hitSlop={4}
                className="mb-1.5 mr-1.5 flex-row items-center rounded-full px-3 py-1.5 hover:opacity-80"
                style={{ backgroundColor: bg, gap: 5, borderWidth: 1.5, borderColor: open === w ? INK : bg }}
              >
                <Text className="font-body text-xs font-semibold" style={{ color: INK }}>
                  {w.label}
                </Text>
                <Text className="font-body text-[11px] font-bold" style={{ color: SUB }}>
                  ×{w.n}
                </Text>
              </Pressable>
            ))}
          </View>
          {open && <EvidencePanel key={open.id} evidence={open.evidence} />}
        </View>
      )
    );
  };

  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        aria-expanded={!hidden}
        accessibilityLabel={hidden ? "Show patterns" : "Hide patterns"}
        onPress={() => {
          hiddenNow = !hidden;
          setHidden(!hidden);
        }}
        hitSlop={14}
        className="flex-row items-center justify-between hover:opacity-70"
      >
        <Text className="font-body text-[10.5px] font-bold uppercase" style={{ color: scene.subInk, letterSpacing: 1 }}>
          Patterns
        </Text>
        <Chevron open={!hidden} color={scene.subInk} />
      </Pressable>
      {!hidden && (
        <View className="mt-1">
          <Text className="mb-1 font-body text-xs" style={{ color: scene.subInk }}>
            {shown ? `From your last ${WINDOW_DAYS} days. Tap one to see where it comes from.` : "Check in a few more times to see patterns here."}
          </Text>
          {facts.map(line)}
          {wordGroup("Gave you life", helped, "#E4F0D8")}
          {wordGroup("Weighed on you", weighed, "#F6E0D8")}
          {more.map(line)}
        </View>
      )}
    </Card>
  );
}

/** One pattern: a line to tap, with its evidence under it when open. */
export function FactLine({ fact, open, onPress, scene }: { fact: Fact; open: boolean; onPress: () => void; scene: Scene }) {
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityHint="Shows the check-ins behind this"
        onPress={onPress}
        className="flex-row items-start hover:opacity-70"
        style={{ gap: 8, paddingVertical: 7 }}
      >
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: fact.dot, marginTop: 5 }} />
        <Text className="flex-1 font-body text-sm" style={{ color: scene.ink }}>
          {fact.text.split("*").map((t, i) =>
            i % 2 ? (
              <Text key={i} className="font-bold">
                {t}
              </Text>
            ) : (
              t
            )
          )}
        </Text>
        <Chevron open={open} color={scene.subInk} />
      </Pressable>
      {open && <EvidencePanel evidence={fact.evidence} />}
    </View>
  );
}

export function Chevron({ open, color }: { open: boolean; color: string }) {
  return (
    <Text className="font-body text-base font-bold" style={{ color, lineHeight: 20, width: 14, textAlign: "center", transform: [{ rotate: open ? "90deg" : "0deg" }] }}>
      ›
    </Text>
  );
}

/** How a pattern was worked out, then the check-ins it came from. */
function EvidencePanel({ evidence }: { evidence: Evidence }) {
  return (
    <View className="mb-2 mt-1 rounded-2xl px-3.5 py-3" style={{ backgroundColor: "rgba(255,253,246,0.88)" }}>
      <Text className="font-body text-xs leading-relaxed" style={{ color: SUB }}>
        {evidence.how}
      </Text>
      {evidence.bars && (
        <View className="mt-3" style={{ gap: 6 }}>
          {evidence.bars.map((b) => (
            <View key={b.label} className="flex-row items-center" style={{ gap: 8, opacity: b.faint ? 0.45 : 1 }}>
              <Text numberOfLines={1} className="font-body text-xs font-semibold" style={{ color: INK, width: 84 }}>
                {b.label}
              </Text>
              <View className="flex-1 overflow-hidden rounded-full" style={{ height: 9, backgroundColor: "rgba(107,91,68,0.1)" }}>
                <View className="rounded-full" style={{ height: 9, width: `${(b.value / b.max) * 100}%`, backgroundColor: b.color }} />
              </View>
              <Text className="text-right font-body text-xs font-bold" style={{ color: INK, width: 50 }}>
                {b.text}
              </Text>
            </View>
          ))}
        </View>
      )}
      {evidence.bars?.some((b) => b.text.includes("(")) && (
        <Text className="mt-1.5 text-right font-body text-[10.5px]" style={{ color: SUB }}>
          (number of check-ins)
        </Text>
      )}
      {evidence.groups.map((g) => (
        <RowGroup key={g.title} {...g} />
      ))}
    </View>
  );
}

function RowGroup({ title, rows }: { title: string; rows: Row[] }) {
  const [all, setAll] = useState(false);
  return (
    <View className="mt-3">
      <Text className="mb-0.5 font-body text-xs font-bold" style={{ color: INK }}>
        {title}
      </Text>
      {(all ? rows : rows.slice(0, FIRST_ROWS)).map(({ entry, detail, quote }) => (
        <View key={entry.id} className="py-1.5" style={{ borderTopWidth: 1, borderColor: "rgba(107,91,68,0.12)" }}>
          <View className="flex-row flex-wrap items-center" style={{ columnGap: 7 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: coreOf(entry)?.color ?? "rgba(107,91,68,0.25)" }} />
            <Text className="font-body text-xs font-semibold" style={{ color: INK }}>
              {new Date(entry.occurred_at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
            </Text>
            <Text className="font-body text-xs" style={{ color: INK }}>
              {wordOf(entry) ?? "Checked in"}
            </Text>
            {detail && (
              <Text className="ml-auto font-body text-[11px]" style={{ color: SUB }}>
                {detail}
              </Text>
            )}
          </View>
          {quote && (
            <Text className="mt-0.5 font-body text-xs leading-relaxed" style={{ color: SUB, marginLeft: 15 }}>
              “
              {quote.map((q, i) =>
                q.hit ? (
                  <Text key={i} className="font-bold" style={{ color: INK }}>
                    {q.text}
                  </Text>
                ) : (
                  q.text
                )
              )}
              ”
            </Text>
          )}
        </View>
      ))}
      {rows.length > FIRST_ROWS && (
        <Pressable accessibilityRole="button" onPress={() => setAll((v) => !v)} hitSlop={8} className="self-start py-1.5 hover:opacity-70">
          <Text className="font-body text-xs font-bold underline" style={{ color: INK }}>
            {all ? "Show fewer" : `Show all ${rows.length}`}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
