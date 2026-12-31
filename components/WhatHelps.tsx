import { useMemo, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";

import { Card } from "@/components/Analytics";
import { Chevron, EvidencePanel, findPatterns } from "@/components/Patterns";
import { trackHelpLineTapped, trackStrategyOpened } from "@/lib/analytics";
import type { HistoryEntry } from "@/lib/history";
import type { Scene } from "@/lib/scene";
import { GENERAL_STRATEGIES } from "@/lib/strategies";

const INK = "#2E2416";
const SUB = "#6B5B44";
const LEAF = "#5C8C48";
const GRAPE = "#733F80";

/**
 * What helps you (2026-12-31, on Patterns, under What I notice).
 * First, up to 2 things from the person's own words about what gave them life,
 * each opening to the check-ins behind it. Then 4 small things anyone can try,
 * each opening to its steps. Last, a line to real help (988).
 */
export function WhatHelps({ entries, scene }: { entries: HistoryEntry[]; scene: Scene }) {
  const { helped } = useMemo(() => findPatterns(entries), [entries]);
  const mine = helped.slice(0, 2);
  const [openId, setOpenId] = useState<string | null>(null);
  const toggle = (id: string, kind: "personal" | "general") => {
    const opening = openId !== id;
    setOpenId(opening ? id : null);
    if (opening) trackStrategyOpened(kind === "personal" ? { kind } : { kind, id });
  };

  return (
    <Card>
      <Text className="mb-2 font-body text-[10.5px] font-bold uppercase" style={{ color: scene.subInk, letterSpacing: 1 }}>
        What helps you
      </Text>

      {mine.map((w) => {
        const open = openId === w.id;
        return (
          <View key={w.id} className="mb-2 rounded-2xl px-3 py-3" style={{ backgroundColor: "rgba(255,253,246,0.85)", borderWidth: 1.5, borderColor: "#C9DDBE" }}>
            <Pressable
              accessibilityRole="button"
              aria-expanded={open}
              onPress={() => toggle(w.id, "personal")}
              className="flex-row items-center hover:opacity-80"
              style={{ gap: 8 }}
            >
              <Text className="flex-1 font-body text-sm leading-snug" style={{ color: INK }}>
                <Text className="font-bold">{w.label}</Text>
                {` gave you life on ${w.n} days. Want to make room for that today?`}
              </Text>
              <Chevron open={open} color={SUB} />
            </Pressable>
            {open && <EvidencePanel evidence={w.evidence} />}
          </View>
        );
      })}

      <Text className="mb-1.5 mt-1 font-body text-xs font-bold" style={{ color: scene.ink }}>
        {mine.length ? "Anytime" : "Small things to try"}
      </Text>
      {GENERAL_STRATEGIES.map((st) => {
        const open = openId === st.id;
        return (
          <View key={st.id} className="mb-1.5 rounded-2xl px-3" style={{ backgroundColor: "rgba(255,253,246,0.7)" }}>
            <Pressable
              accessibilityRole="button"
              aria-expanded={open}
              onPress={() => toggle(st.id, "general")}
              className="flex-row items-center justify-between hover:opacity-80"
              style={{ minHeight: 44 }}
            >
              <Text className="font-body text-sm font-semibold" style={{ color: INK }}>
                {st.title}
              </Text>
              <Chevron open={open} color={SUB} />
            </Pressable>
            {open && (
              <View className="pb-3" style={{ gap: 4 }}>
                {st.steps.map((step, i) => (
                  <Text key={i} className="font-body text-sm leading-snug" style={{ color: INK }}>
                    <Text className="font-bold" style={{ color: LEAF }}>{`${i + 1}  `}</Text>
                    {step}
                  </Text>
                ))}
              </View>
            )}
          </View>
        );
      })}

      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Call 988, the Suicide and Crisis Lifeline"
        onPress={() => {
          trackHelpLineTapped();
          Linking.openURL("tel:988").catch(() => {});
        }}
        className="mt-2 rounded-2xl px-3 py-3 hover:opacity-80"
        style={{ backgroundColor: "rgba(153,93,166,0.12)" }}
      >
        <Text className="font-body text-sm leading-snug" style={{ color: INK }}>
          {"A hard stretch? Talk to someone now: "}
          <Text className="font-bold" style={{ color: GRAPE }}>call or text 988</Text>.
        </Text>
      </Pressable>
    </Card>
  );
}
