import { Text, View } from "react-native";

import { Host, INK, SUB } from "@/components/party/ui";

/**
 * Crystal — the Varick matching goal (2026-12-27, Gigi). Mayor Vienka tells
 * everyone a generous donor will match the first $15 if the market raises $15
 * together. Uses the same total as the Soup Kitchen (party_community_donations).
 */
export const MATCH_GOAL_CENTS = 1500;
export const MATCH_DONOR = "a generous donor";

const money = (cents: number) => (cents % 100 ? `$${(cents / 100).toFixed(2)}` : `$${cents / 100}`);

/** What Mayor Vienka says about the goal, given the total so far. */
export function matchLine(cents: number): { title: string; sub: string } {
  if (cents >= MATCH_GOAL_CENTS) {
    return {
      title: `We did it! ${money(MATCH_GOAL_CENTS)} raised together.`,
      sub: `Our donor is matching it, so the Varick Warming Center gets ${money(cents + MATCH_GOAL_CENTS)}.`,
    };
  }
  return {
    title: `A generous donor will match us if we raise ${money(MATCH_GOAL_CENTS)}!`,
    sub: `${money(MATCH_GOAL_CENTS - cents)} to go. Give a sticker at Varick: each one is $1.`,
  };
}

/** The goal card with Mayor Vienka and a progress bar, for the Soup Kitchen. */
export function MatchGoal({ cents }: { cents: number }) {
  const done = cents >= MATCH_GOAL_CENTS;
  const pct = Math.min(1, cents / MATCH_GOAL_CENTS);
  const line = matchLine(cents);
  return (
    <View style={{ borderRadius: 18, borderWidth: 2, borderColor: INK, backgroundColor: done ? "#E4F1DF" : "#FFF3D6", padding: 12, gap: 8 }}>
      <View className="flex-row items-center" style={{ gap: 10 }}>
        <Host booth="mayor" size={56} />
        <View style={{ flex: 1 }}>
          <Text className="font-body font-extrabold" style={{ color: INK, fontSize: 17, lineHeight: 22 }}>
            {line.title}
          </Text>
          <Text className="font-body" style={{ color: SUB, fontSize: 14, lineHeight: 19, marginTop: 2 }}>
            {line.sub}
          </Text>
        </View>
      </View>
      <View accessible accessibilityLabel={`${money(Math.min(cents, MATCH_GOAL_CENTS))} of ${money(MATCH_GOAL_CENTS)} raised`} style={{ height: 16, borderRadius: 8, backgroundColor: "rgba(46,36,22,0.12)", overflow: "hidden" }}>
        <View style={{ width: `${pct * 100}%`, height: "100%", borderRadius: 8, backgroundColor: done ? "#4E8E62" : "#E8A33D" }} />
      </View>
      <Text className="font-body font-bold" style={{ color: INK, fontSize: 15 }}>
        {money(Math.min(cents, MATCH_GOAL_CENTS))} of {money(MATCH_GOAL_CENTS)} raised together
      </Text>
    </View>
  );
}
