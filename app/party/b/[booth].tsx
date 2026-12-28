import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";

import { ChristmasWish, CollectorsCabin, CommunityCenter, Fondue, GiftTree, Gluhwein, SecretSanta, SoupKitchen, StickerBooth, StickerCraft } from "@/components/party/Booths";
import { OrnamentMatch, RinkRun, TriviaTent } from "@/components/party/Games";
import { Raclette } from "@/components/party/Raclette";
import { SkiSlopes } from "@/components/party/Ski";
import { Body, Btn, Card, Loading, PartyScreen } from "@/components/party/ui";
import { fetchAllEntries } from "@/lib/history";
import { type Booth, boothDay, boothOpen, loadParty, type PartyState } from "@/lib/party";
import { useAuthStore } from "@/store/useAuthStore";

// Frites is off the market (2026-12-26), so it has no page. The Slopes came back (2026-12-27).
const SCREENS: Partial<Record<Booth, () => React.ReactElement | null>> = {
  gifts: GiftTree,
  santa: SecretSanta,
  soup: SoupKitchen,
  gluhwein: Gluhwein,
  fondue: Fondue,
  cheese: Raclette,
  cabin: CollectorsCabin,
  match: OrnamentMatch,
  wish: ChristmasWish,
  center: CommunityCenter,
  booth: StickerBooth,
  craft: StickerCraft,
  trivia: TriviaTent,
  rink: RinkRun,
  ski: SkiSlopes,
};

/** Crystal — one party booth (2026-12-16). Checks the booth is open today, and
 * that you checked in today: no check-in, no market, even by a direct link. */
export default function BoothScreen() {
  const { booth } = useLocalSearchParams<{ booth: string }>();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [st, setSt] = useState<PartyState | null | undefined>(undefined);
  const [checkedIn, setCheckedIn] = useState<boolean | null>(null);
  useEffect(() => {
    void loadParty().then(setSt);
  }, [booth]);
  useEffect(() => {
    if (!user) return;
    const t = new Date().toDateString();
    void fetchAllEntries(user.id)
      .then((es) => setCheckedIn(es.some((e) => new Date(e.occurred_at).toDateString() === t)))
      .catch(() => setCheckedIn(false));
  }, [user]);
  // The market door (party home) shows "check in first", so send them there.
  const admin = !!st?.admin;
  useEffect(() => {
    if (st !== undefined && checkedIn === false && !admin) router.replace("/party");
  }, [st, checkedIn, admin, router]);
  const Screen = SCREENS[booth as Booth];
  if (st === undefined || checkedIn === null || (!checkedIn && !admin)) return <Loading />;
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
