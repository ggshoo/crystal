import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";

import { ChristmasWish, CocoaCabin, CommunityCenter, Fondue, GiftTree, Gluhwein, SecretSanta, SoupKitchen, StickerBooth } from "@/components/party/Booths";
import { CheeseMelt, OrnamentMatch, RinkRun, TriviaTent } from "@/components/party/Games";
import { Body, Btn, Card, Loading, PartyScreen } from "@/components/party/ui";
import { type Booth, boothDay, boothOpen, loadParty, type PartyState } from "@/lib/party";

const SCREENS: Record<Booth, () => React.ReactElement | null> = {
  gifts: GiftTree,
  santa: SecretSanta,
  soup: SoupKitchen,
  gluhwein: Gluhwein,
  fondue: Fondue,
  cheese: CheeseMelt,
  cabin: CocoaCabin,
  match: OrnamentMatch,
  wish: ChristmasWish,
  center: CommunityCenter,
  booth: StickerBooth,
  trivia: TriviaTent,
  rink: RinkRun,
};

/** Crystal — one party booth (2026-12-16). Checks the booth is open today. */
export default function BoothScreen() {
  const { booth } = useLocalSearchParams<{ booth: string }>();
  const router = useRouter();
  const [st, setSt] = useState<PartyState | null | undefined>(undefined);
  useEffect(() => {
    void loadParty().then(setSt);
  }, [booth]);
  const Screen = SCREENS[booth as Booth];
  if (st === undefined) return <Loading />;
  if (!st || !Screen || st.phase !== "open" || !boothOpen(st.party, booth as Booth, st.day)) {
    return (
      <PartyScreen backLabel="← Party map" back={() => router.replace("/party")}>
        <Card style={{ marginTop: 20 }}>
          <Body>{st?.phase === "open" && booth in SCREENS ? `This booth is a surprise. It opens ${boothDay(st.party, booth as Booth) === 2 ? "Sunday" : "Monday"}.` : "This booth isn't open right now."}</Body>
          <Btn label="Back to the map" onPress={() => router.replace("/party")} />
        </Card>
      </PartyScreen>
    );
  }
  return <Screen />;
}
