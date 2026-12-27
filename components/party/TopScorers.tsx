import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { Card, GOLD, INK, Kicker, RED, SUB } from "@/components/party/ui";
import { topScorers, type TopScorers as Board } from "@/lib/party";

/**
 * Top 3 (2026-12-26, Gigi): who leads on points won in games, and how far
 * you are from the top 3, who win a real sticker when the market closes.
 * Short words on purpose.
 */
export function TopScorers() {
  const [b, setB] = useState<Board | null | undefined>(undefined);
  useEffect(() => {
    void topScorers().then(setB);
  }, []);
  if (b === undefined || b === null) return null;
  const ord = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;
  const inTop = b.myRank !== null && b.myRank <= 3;
  const gap = b.thirdPts !== null ? Math.max(1, b.thirdPts - b.myPts + 1) : null;
  // Hosts (admins) aren't ranked, so they can't win their own prize (2026-12-26).
  const host = b.myRank === null && b.myPts > 0;
  const you = inTop
    ? "You're in the top 3!"
    : host
      ? `You host the market, so you're not ranked. You've won ${b.myPts} game points.`
      : b.myPts <= 0
      ? "Win a game to get on the board."
      : b.top.length < 3
        ? `You're ${ord(b.myRank ?? b.top.length + 1)}.`
        : `You're ${b.myRank ? ord(b.myRank) : "on the board"}. ${gap} points to the top 3.`;
  return (
    <Card>
      <Kicker color={RED}>Top 3</Kicker>
      <Text className="mt-1 font-body text-[13px]" style={{ color: SUB }}>
        Ranked by points won in games. A real sticker for each when the market closes.
      </Text>
      <View style={{ marginTop: 10, gap: 6 }}>
        {b.top.length === 0 && (
          <Text className="font-body text-[15px]" style={{ color: SUB }}>
            No scores yet. Be the first!
          </Text>
        )}
        {b.top.map((r) => (
          <View key={r.rank} className="flex-row items-center rounded-xl px-3 py-2" style={{ backgroundColor: r.mine ? "#FFF0C2" : "rgba(0,0,0,0.04)", gap: 10 }}>
            <Text style={{ fontSize: 16 }}>{r.rank === 1 ? "👑" : r.rank === 2 ? "🥈" : "🥉"}</Text>
            <Text className="flex-1 font-body text-[16px] font-bold" style={{ color: INK }}>
              {r.mine ? "You" : r.first_name}
            </Text>
            <Text className="font-body text-[15px] font-bold" style={{ color: INK }}>
              {r.pts} pts
            </Text>
          </View>
        ))}
      </View>
      <Text className="mt-3 text-center font-body text-[15px] font-bold" style={{ color: inTop ? "#3F6B4C" : INK }}>
        {you}
      </Text>
      {!inTop && !host && b.myPts > 0 && (
        <View style={{ height: 6, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.08)", marginTop: 8, overflow: "hidden" }}>
          <View style={{ width: `${Math.min(100, Math.round((b.myPts / Math.max(1, b.thirdPts ?? b.myPts)) * 100))}%`, height: 6, backgroundColor: GOLD }} />
        </View>
      )}
    </Card>
  );
}
