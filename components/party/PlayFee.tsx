/**
 * Crystal — every market game costs 10 points to play (2026-12-19). This line
 * sits by each game's start button: the cost, your points, and where to get
 * more (the Varwick Soup Kitchen: give a sticker, get 50 points).
 */
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";

import { Body, Btn, GOLD, Info, INK, RED, SUB } from "@/components/party/ui";
import type { Booth } from "@/lib/party";
import { myPoints } from "@/lib/party";
import { PARTY_ECONOMY } from "@/lib/partyEconomy";

/** Your points, refreshed after each payment. */
export function usePoints() {
  const [points, setPoints] = useState<number | null>(null);
  const refresh = useCallback(() => {
    void myPoints().then(setPoints).catch(() => {});
  }, []);
  useEffect(refresh, [refresh]);
  return { points, setPoints, refresh };
}

export function PlayFee({ points, short, cost = PARTY_ECONOMY.gameEntry }: { points: number | null; short?: boolean; cost?: number }) {
  const router = useRouter();
  const low = points !== null && points < cost;
  return (
    <View style={{ marginTop: 8, gap: 8 }}>
      <Body center style={{ color: low ? RED : SUB, fontWeight: "700" }}>
        {low ? `Costs ${cost} points. You have ${points}.` : points === null ? `Costs ${cost} points.` : `Costs ${cost} points. You have ${points}.`}
      </Body>
      {low && !short && <Btn label={`Get ${PARTY_ECONOMY.stickerDonationPoints} points 🍲`} color="#fff" text="#2A1E30" onPress={() => router.push("/party/b/soup")} />}
    </View>
  );
}

/**
 * What each booth pays and how (2026-12-20). Shown at the top of every booth
 * that earns market points, so nobody has to guess. Keep these in step with
 * the game's server rules (migrations 028, 031, 032, 034).
 */
const E = PARTY_ECONOMY;
export const POINTS_RULE: Partial<Record<Booth, { earn: string; more: string }>> = {
  rink: {
    earn: `1 point for every 25 you score, up to ${E.rinkRunCap} a run`,
    more: `Costs ${E.gameEntry} points to play. Grab pretzels and fries for +25 score. Score 300 for the Skate Star sticker.`,
  },
  cheese: {
    earn: `${E.raclettePerOrder} points for every order you serve, up to ${E.racletteRunCap} a run`,
    more: `Costs ${E.gameEntry} points to play. A wrong plate takes one order off. Serve 10 orders in one run for the sticker.`,
  },
  match: {
    earn: `${E.matchFinish} points for finishing, +1 for every 2 seconds left`,
    more: `Costs ${E.gameEntry} points to play. You have ${E.matchSeconds} seconds. A finished match pays ${E.matchFinish} points, plus 1 for every 2 seconds left on the clock. An unfinished match pays nothing.`,
  },
  trivia: {
    earn: `${E.triviaEasyPerAnswer} points a right answer on Easy, ${E.triviaHardPerAnswer} on Hard`,
    more: `Costs ${E.triviaEntry} points to play.`,
  },
  gluhwein: {
    earn: "30 points for each level you pass: Easy, then Advanced",
    more: "Costs 5 points to try. You get 1 minute, then the manager tastes it. Easy: pick the right ingredients. Advanced: pick the right amounts. These points don't count toward the daily game limit.",
  },
  soup: {
    earn: `Give a sticker: +${E.stickerDonationPoints} points, once a day`,
    more: `Crystal gives $1 of real money to the Varwick Warming Center in New Haven, CT for every sticker. You never pay anything. Out of points (under 10)? Once a day you can also give 2 stickers for ${E.stickerDonationPoints} more points. That one adds no money.`,
  },
};

export function PointsRule({ booth }: { booth: Booth }) {
  const r = POINTS_RULE[booth];
  if (!r) return null;
  return (
    <View style={{ backgroundColor: "#FFF3DD", borderRadius: 18, borderWidth: 2, borderColor: GOLD, paddingHorizontal: 14, paddingVertical: 10 }}>
      <Text className="font-body text-sm font-extrabold" style={{ color: INK }}>
        ⭐ {r.earn}
      </Text>
      <Info label="More" style={{ marginTop: 4 }}>
        {booth === "soup" || booth === "gluhwein" ? r.more : `${r.more} Games pay up to ${E.dailyGameCap} points a day in all.`}
      </Info>
    </View>
  );
}
