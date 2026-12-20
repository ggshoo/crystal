/**
 * Crystal — every market game costs 10 points to play (2026-12-19). This line
 * sits by each game's start button: the cost, your points, and where to get
 * more (the Varwick Soup Kitchen: give a sticker, get 50 points).
 */
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";

import { Body, Btn, RED, SUB } from "@/components/party/ui";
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

export function PlayFee({ points, short }: { points: number | null; short?: boolean }) {
  const router = useRouter();
  const low = points !== null && points < PARTY_ECONOMY.gameEntry;
  return (
    <View style={{ marginTop: 8, gap: 8 }}>
      <Body center style={{ color: low ? RED : SUB, fontWeight: "700" }}>
        {low
          ? `You need ${PARTY_ECONOMY.gameEntry} points to play. You have ${points}.`
          : `Each play costs ${PARTY_ECONOMY.gameEntry} points.${points === null ? "" : ` You have ${points}.`}`}
      </Body>
      {low && !short && (
        <>
          <Body center style={{ color: SUB }}>
            Give a sticker at the Varwick Soup Kitchen to get {PARTY_ECONOMY.stickerDonationPoints} points. Crystal gives $1 of real money to the Varwick Warming Center in New Haven, CT too. You can give one every day.
          </Body>
          <Btn label="Go to the Soup Kitchen 🍲" color="#fff" text="#2A1E30" onPress={() => router.push("/party/b/soup")} />
        </>
      )}
    </View>
  );
}
