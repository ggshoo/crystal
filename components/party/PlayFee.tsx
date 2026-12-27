/**
 * Crystal: every market game costs 10 points to play (2026-12-19). The cost is
 * on the Play button; your points, and where to get more, sit under it.
 */
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";

import { Body, Btn, INK, RED, SUB } from "@/components/party/ui";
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

/** Under a game's Play button: your points, or where to get more. showCost is
 *  for a booth whose buttons don't say the price. */
export function PlayFee({ points, cost = PARTY_ECONOMY.gameEntry, showCost }: { points: number | null; cost?: number; showCost?: boolean }) {
  const router = useRouter();
  const low = points !== null && points < cost;
  return (
    <View style={{ marginTop: 14, gap: 14 }}>
      <Body center style={{ color: low ? RED : SUB }}>
        {points === null ? " " : low ? `You need ${cost} points. You have ${points}.` : showCost ? `${cost} points to play. You have ${points}.` : `You have ${points} points`}
      </Body>
      {low && <Btn label={`Get ${PARTY_ECONOMY.stickerDonationPoints} points`} color="#fff" text={INK} onPress={() => router.push("/party/b/soup")} />}
    </View>
  );
}

/** What a Play button says: the cost is on it. */
export const playLabel = (again = false, cost: number = PARTY_ECONOMY.gameEntry) => `Play ${again ? "again " : ""}for ${cost} points`;

/**
 * What each booth pays and how (2026-12-20). It's behind each booth's (i). Keep these in step with
 * the game's server rules (migrations 028, 031, 032, 034).
 */
const E = PARTY_ECONOMY;
export const POINTS_RULE: Partial<Record<Booth, { earn: string; more: string }>> = {
  rink: {
    earn: `1 point for every 25 you score, up to ${E.rinkRunCap} a run`,
    more: "",
  },
  cheese: {
    earn: `${E.raclettePerOrder} points for every order you serve, up to ${E.racletteRunCap} a run`,
    more: "A wrong plate takes one order off.",
  },
  match: {
    earn: `${E.matchFinish} points for finishing, +1 for every 2 seconds left`,
    more: "An unfinished match pays nothing.",
  },
  trivia: {
    earn: `${E.triviaEasyPerAnswer} points each correct answer on Easy, ${E.triviaHardPerAnswer} on Hard`,
    more: "",
  },
  gluhwein: {
    earn: "30 points for each level you pass: Easy, then Advanced",
    more: "These points don't count toward the daily game limit.",
  },
  soup: {
    earn: `Give a sticker: +${E.stickerDonationPoints} points, once a day`,
    more: `Crystal gives $1 of real money to the Varick Warming Center in New Haven, CT for every sticker. You never pay anything. Out of points (under 10)? Once a day you can also give 2 stickers for ${E.stickerDonationPoints} more points. That one adds no money.`,
  },
};
