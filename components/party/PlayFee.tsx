/**
 * Crystal: every market game costs 10 points to play (2026-12-19). The cost is
 * on the Play button; your points, and where to get more, sit under it.
 */
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";

import { Body, Btn, INK, RED, SUB } from "@/components/party/ui";
import type { Booth } from "@/lib/party";
import { gameToday, myPoints } from "@/lib/party";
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
export function PlayFee({ points, cost = PARTY_ECONOMY.gameEntry, showCost, game }: { points: number | null; cost?: number; showCost?: boolean; game?: "rink" | "match" | "cheese" | "trivia" | "ski" | "fries" }) {
  const router = useRouter();
  const low = points !== null && points < cost;
  // What this game can still pay today, in one short line (2026-12-26).
  const [today, setToday] = useState<{ plays: number; points: number } | null>(null);
  useEffect(() => {
    if (game) void gameToday().then((t) => setToday(t ? t[game] ?? { plays: 0, points: 0 } : null)).catch(() => {});
  }, [game, points]);
  const left = today ? Math.max(0, PARTY_ECONOMY.gameDailyMax - today.points) : null;
  const fullLeft = today ? Math.max(0, PARTY_ECONOMY.fullPlaysPerDay - today.plays) : 0;
  return (
    <View style={{ marginTop: 14, gap: 14 }}>
      <Body center style={{ color: low ? RED : SUB }}>
        {points === null ? " " : low ? `You need ${cost} points. You have ${points}.` : showCost ? `${cost} points to play. You have ${points}.` : `You have ${points} points`}
      </Body>
      {game && today && left !== null && (
        <Body center style={{ color: left === 0 ? RED : SUB, marginTop: -8 }}>
          {left === 0
            ? "No more points here today. Try another booth!"
            : `Today: ${left} points left here · ${fullLeft ? `full points for ${fullLeft} more ${fullLeft === 1 ? "play" : "plays"}` : "half points now"}`}
        </Body>
      )}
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
  fries: { earn: "2 points for every good cone, up to 30 a shift", more: "" },
  ski: { earn: "Finish green, blue or black for 20, 35 or 50 points, every run, no daily limit", more: "" },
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
    earn: "30 points for each level you pass: Level 1, Level 2, then Level 3 on day 3",
    more: "",
  },
  soup: {
    earn: `Give a sticker: +${E.stickerDonationPoints} points, once a day`,
    more: `Crystal gives $1 of real money to the Varick Warming Center in New Haven, CT for every sticker. You never pay anything. Out of points (under 10)? Once a day you can also give 2 stickers for ${E.stickerDonationPoints} more points. That one adds no money.`,
  },
};
