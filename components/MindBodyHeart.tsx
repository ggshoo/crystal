import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";

import { Card, DIMS, Heading, coreOf, one } from "@/components/Analytics";
import { DAY, Fact, FactLine, Pick, WINDOW_DAYS, avg, quoteFor, repeatedWords, times } from "@/components/Patterns";
import type { HistoryEntry } from "@/lib/history";
import type { Scene } from "@/lib/scene";

/**
 * A closer look at Mind, Body and Heart (2026-12-21), opened from their card
 * on History. Same voice as Patterns: warm, plain, noticing, no scores in
 * the lines. Tap a line for the numbers and check-ins behind it.
 */

const DAY_MS = 86_400_000;
const GREY = "#C9BBA3";

type Dim = (typeof DIMS)[number];
type Key = Dim["key"];

/** How each one is said when it's up and when it's down. */
const VOICE: Record<Key, { name: string; up: string; down: string }> = {
  mind_score: { name: "mind", up: "clearer", down: "heavier" },
  body_score: { name: "body", up: "more at ease", down: "more worn down" },
  heart_score: { name: "heart", up: "fuller", down: "more tender" },
};
const APART = "The two came up together, which doesn't mean one caused the other.";

const mean = (es: HistoryEntry[], key: Key) => avg(es.map((e) => e[key]!));
const ageDays = (e: HistoryEntry) => (Date.now() - new Date(e.occurred_at).getTime()) / DAY_MS;

function dimFacts(scored: HistoryEntry[], d: Dim): Fact[] {
  const { key, label, color } = d;
  const v = VOICE[key];
  const facts: Fact[] = [];
  const rows = (es: HistoryEntry[]) => es.map((entry) => ({ entry, detail: `${label} ${entry[key]}` }));
  const bar = (name: string, es: HistoryEntry[], c = GREY) => {
    const value = mean(es, key);
    return { label: name, value, max: 10, text: `${one(value)} (${es.length})`, color: c };
  };

  // These 30 days against the 30 before.
  const now = scored.filter((e) => ageDays(e) < 30);
  const before = scored.filter((e) => ageDays(e) >= 30);
  if (now.length >= 4 && before.length >= 4) {
    const diff = mean(now, key) - mean(before, key);
    const moved = Math.abs(diff) >= 0.7;
    facts.push({
      id: `${key}:trend`,
      dot: color,
      text: moved
        ? diff > 0
          ? `Your ${v.name} has been feeling *${v.up}* this past month.`
          : `Your ${v.name} has been feeling *${v.down}* this past month. Go gently.`
        : `Your ${v.name} has been *fairly steady* these two months.`,
      evidence: {
        how: `We compared your average ${label} score, out of 10, for the last 30 days with the 30 days before.`,
        bars: [bar("Last 30 days", now, color), bar("30 before", before)],
        groups: [{ title: "Your last 30 days", rows: rows(now) }],
      },
    });
  }

  // Easiest and hardest weekday.
  const days = DAY.map((name, i) => ({ name, es: scored.filter((e) => new Date(e.occurred_at).getDay() === i) })).filter((x) => x.es.length >= 2);
  if (days.length >= 3) {
    const byMean = [...days].sort((a, b) => mean(b.es, key) - mean(a.es, key));
    const best = byMean[0];
    const worst = byMean[byMean.length - 1];
    if (mean(best.es, key) - mean(worst.es, key) >= 1)
      facts.push({
        id: `${key}:weekday`,
        dot: color,
        text: `*${best.name}* tend to be easiest on your ${v.name}. *${worst.name}* seem to ask more of it.`,
        evidence: {
          how: `This is your average ${label} score for each day of the week with 2 or more check-ins.`,
          bars: days.map((x) => bar(x.name, x.es, x === best || x === worst ? color : GREY)),
          groups: [best, worst].map((x) => ({ title: `Your ${x.name}`, rows: rows(x.es) })),
        },
      });
  }

  // Feelings that go with its high and low days.
  const cores = new Map<string, HistoryEntry[]>();
  for (const e of scored) {
    const c = coreOf(e);
    if (c) cores.set(c.name, [...(cores.get(c.name) ?? []), e]);
  }
  const felt = [...cores.entries()].filter(([, es]) => es.length >= 2).sort((a, b) => mean(b[1], key) - mean(a[1], key));
  if (felt.length >= 2) {
    const [hi, lo] = [felt[0], felt[felt.length - 1]];
    if (mean(hi[1], key) - mean(lo[1], key) >= 1)
      facts.push({
        id: `${key}:feeling`,
        dot: color,
        text: `*${hi[0]}* often goes with your ${v.name}'s better days. *${lo[0]}* tends to come with the harder ones.`,
        evidence: {
          how: `This is your average ${label} score for each feeling you picked 2 or more times. ${APART}`,
          bars: felt.map(([name, es]) => bar(name, es, coreOf(es[0])!.color)),
          groups: [hi, lo].map(([name, es]) => ({ title: `When you picked ${name.toLowerCase()}`, rows: rows(es) })),
        },
      });
  }

  // Journal words that go with better or harder days.
  const word = (pick: Pick, sign: 1 | -1) => {
    const found = repeatedWords(scored, pick)
      .map((w) => ({ w, off: scored.filter((e) => !w.entries.includes(e)) }))
      .filter((x) => x.off.length >= 2)
      .map((x) => ({ ...x, gap: sign * (mean(x.w.entries, key) - mean(x.off, key)) }))
      .sort((a, b) => b.gap - a.gap)[0];
    if (!found || found.gap < 1) return;
    const { w, off } = found;
    facts.push({
      id: `${key}:word${sign}`,
      dot: color,
      text:
        sign > 0
          ? `Your ${v.name} tends to feel ${v.up} when *${w.word}* comes up as something life-giving.`
          : `Your ${v.name} tends to feel ${v.down} when *${w.word}* comes up as something hard.`,
      evidence: {
        how: `We compared your average ${label} score on days you wrote about ${w.word} with the rest. ${APART}`,
        bars: [bar(`With ${w.word}`, w.entries, color), bar("Other days", off)],
        groups: [{ title: "What you wrote", rows: w.entries.map((entry) => ({ entry, detail: `${label} ${entry[key]}`, quote: quoteFor(pick(entry)!, w.key) })) }],
      },
    });
  };
  word((e) => e.journal?.what_is_life_giving, 1);
  word((e) => e.journal?.what_is_hard, -1);
  return facts;
}

function togetherFacts(all: HistoryEntry[]): Fact[] {
  const facts: Fact[] = [];
  const detail = (e: HistoryEntry) => `Mind ${e.mind_score} · Body ${e.body_score} · Heart ${e.heart_score}`;

  // When one is low, which other one dips with it most.
  let link: { from: Dim; to: Dim; low: HistoryEntry[]; rest: HistoryEntry[]; gap: number } | null = null;
  for (const from of DIMS) {
    const low = all.filter((e) => e[from.key]! <= 4);
    const rest = all.filter((e) => e[from.key]! > 4);
    if (low.length < 3 || rest.length < 3) continue;
    for (const to of DIMS) {
      if (to === from) continue;
      const gap = mean(rest, to.key) - mean(low, to.key);
      if (gap >= 1 && (!link || gap > link.gap)) link = { from, to, low, rest, gap };
    }
  }
  if (link) {
    const { from, to, low, rest } = link;
    const [a, b] = [VOICE[from.key].name, VOICE[to.key].name];
    facts.push({
      id: "link",
      dot: from.color,
      text: `When your *${a}* is having a hard day, your *${b}* often feels it too.`,
      evidence: {
        how: `We looked at the ${times(low.length)} where ${from.label} was 4 or lower, and compared your average ${to.label} score with the rest. ${APART}`,
        bars: [
          { label: `Low ${a}`, value: mean(low, to.key), max: 10, text: `${one(mean(low, to.key))} (${low.length})`, color: to.color },
          { label: "Other days", value: mean(rest, to.key), max: 10, text: `${one(mean(rest, to.key))} (${rest.length})`, color: GREY },
        ],
        groups: [{ title: `Your low ${a} days`, rows: low.map((entry) => ({ entry, detail: detail(entry) })) }],
      },
    });
  }

  // Which one moves around most: the average distance from its own average.
  if (all.length >= 7) {
    const swing = DIMS.map((d) => {
      const m = mean(all, d.key);
      return { d, by: avg(all.map((e) => Math.abs(e[d.key]! - m))) };
    }).sort((a, b) => b.by - a.by);
    if (swing[0].by - swing[2].by >= 0.4) {
      const { key, label, color } = swing[0].d;
      const sorted = [...all].sort((a, b) => b[key]! - a[key]!);
      const row = (entry: HistoryEntry) => ({ entry, detail: `${label} ${entry[key]}` });
      facts.push({
        id: "swing",
        dot: color,
        text: `Your *${VOICE[key].name}* moves around the most from day to day. Your *${VOICE[swing[2].d.key].name}* holds steadier.`,
        evidence: {
          how: "This is how far each score usually lands from its own average. A longer bar means bigger ups and downs.",
          bars: DIMS.map((d) => {
            const by = swing.find((s) => s.d === d)!.by;
            return { label: d.label, value: by, max: Math.max(3, swing[0].by), text: `±${one(by)}`, color: d.color };
          }),
          groups: [
            { title: `Your highest ${label.toLowerCase()} days`, rows: sorted.slice(0, 3).map(row) },
            { title: `Your lowest ${label.toLowerCase()} days`, rows: sorted.slice(-3).reverse().map(row) },
          ],
        },
      });
    }
  }
  return facts;
}

/** A dot for each check-in and a line through the weekly averages. */
function DimChart({ scored, d, scene }: { scored: HistoryEntry[]; d: Dim; scene: Scene }) {
  const [W, setW] = useState(0);
  const H = 92;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (WINDOW_DAYS - 1));
  const day = (e: HistoryEntry) => Math.max(0, (new Date(e.occurred_at).getTime() - start.getTime()) / DAY_MS);
  const x = (n: number) => 6 + (n / WINDOW_DAYS) * (W - 12);
  const y = (v: number) => H - 8 - ((v - 1) / 9) * (H - 16);
  const weeks = new Map<number, HistoryEntry[]>();
  for (const e of scored) {
    const w = Math.floor(day(e) / 7);
    weeks.set(w, [...(weeks.get(w) ?? []), e]);
  }
  const line = [...weeks.values()]
    .map((es) => ({ x: x(avg(es.map(day))), y: y(mean(es, d.key)) }))
    .sort((a, b) => a.x - b.x);
  const label = (t: string) => (
    <Text className="font-body text-[10.5px]" style={{ color: scene.subInk }}>
      {t}
    </Text>
  );
  const typical = mean(scored, d.key);
  return (
    <View
      accessible
      accessibilityLabel={`${d.label} over the last ${WINDOW_DAYS} days, ${times(scored.length)}, average ${one(typical)} out of 10`}
      className="mb-1"
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
    >
      {W > 0 && (
        <Svg width={W} height={H} style={{ backgroundColor: "rgba(255,253,246,0.7)", borderRadius: 12, marginBottom: 4 }}>
          {[1, 5.5, 10].map((v) => (
            <Line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} stroke="rgba(107,91,68,0.16)" strokeWidth={1} />
          ))}
          {scored.map((e) => (
            <Circle key={e.id} cx={x(day(e))} cy={y(e[d.key]!)} r={3} fill={d.color} opacity={0.55} />
          ))}
          {line.length > 1 && (
            <Path d={line.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ")} stroke={d.color} strokeWidth={2.6} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          )}
        </Svg>
      )}
      <View className="flex-row justify-between">
        {label(start.toLocaleDateString("en-US", { month: "short", day: "numeric" }))}
        {label("dots: check-ins · line: weekly average")}
        {label("Today")}
      </View>
    </View>
  );
}

export function MindBodyHeart({ entries, scene }: { entries: HistoryEntry[]; scene: Scene }) {
  const { sections, together } = useMemo(() => {
    const recent = entries.filter((e) => ageDays(e) < WINDOW_DAYS);
    return {
      sections: DIMS.map((d) => {
        const scored = recent.filter((e) => e[d.key] != null);
        return { d, scored, facts: dimFacts(scored, d) };
      }).filter((s) => s.scored.length > 0),
      together: togetherFacts(recent.filter((e) => DIMS.every((d) => e[d.key] != null))),
    };
  }, [entries]);
  const [openId, setOpenId] = useState<string | null>(null);
  const line = (f: Fact) => (
    <FactLine key={f.id} fact={f} open={openId === f.id} onPress={() => setOpenId((cur) => (cur === f.id ? null : f.id))} scene={scene} />
  );
  const note = (t: string) => (
    <Text className="font-body text-sm" style={{ color: scene.subInk }}>
      {t}
    </Text>
  );
  if (!sections.length) return <Card>{note("Your mind, body and heart will show here once you check in.")}</Card>;
  return (
    <>
      {together.length > 0 && (
        <Card>
          <Heading scene={scene}>How they go together</Heading>
          {together.map(line)}
        </Card>
      )}
      {sections.map(({ d, scored, facts }) => (
        <Card key={d.key}>
          <Heading scene={scene}>{d.label}</Heading>
          <DimChart scored={scored} d={d} scene={scene} />
          {facts.length ? facts.map(line) : <View className="mt-2">{note("Check in a few more times to see patterns here.")}</View>}
        </Card>
      ))}
    </>
  );
}
