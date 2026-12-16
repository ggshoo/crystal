import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Text, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { Body, Bubble, Btn, Card, Host, INK, Kicker, Loading, PartyScreen, RED } from "@/components/party/ui";
import { myCard, PRIZE_NAME } from "@/lib/party";
import { PARTY_STICKER } from "@/lib/partyArt";

/** Crystal — the prize sticker, once the party card is full (2026-12-16). */
export default function PrizeScreen() {
  const router = useRouter();
  const [has, setHas] = useState<boolean | null>(null);
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    void myCard().then((c) => setHas(c.has("prize")));
    Animated.loop(Animated.sequence([Animated.timing(bob, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(bob, { toValue: 0, duration: 1500, easing: Easing.inOut(Easing.sin), useNativeDriver: true })])).start();
  }, [bob]);
  if (has === null) return <Loading />;
  const ty = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  return (
    <PartyScreen>
      <View className="flex-row items-end" style={{ gap: 8 }}>
        <Host booth="mayor" size={110} />
        <View style={{ flex: 1, marginBottom: 26 }}>
          <Bubble>{has ? "You did it! All 9 booths. This one is for your sticker book." : "Fill all 9 spots on your party card and I'll pin this on you myself."}</Bubble>
        </View>
      </View>
      <Animated.View style={{ alignItems: "center", marginTop: 8, transform: [{ translateY: ty }], opacity: has ? 1 : 0.55 }}>
        <SvgXml xml={PARTY_STICKER.prize.svg} width={160} height={192} />
      </Animated.View>
      <Card style={{ marginTop: 12, alignItems: "center" }}>
        <Kicker color={RED}>{has ? "New sticker" : "The prize"}</Kicker>
        <Text className="mt-1 text-center font-display text-2xl" style={{ color: INK }}>
          {PRIZE_NAME}
        </Text>
        <Body center style={{ marginTop: 6 }}>
          {has ? "Like every party sticker, it's yours to place anywhere in your sticker book." : "Only guests who fill the card get it."}
        </Body>
        <View style={{ marginTop: 14, alignSelf: "stretch" }}>
          {has ? <Btn label="Put it in my book" onPress={() => router.push("/stickers")} /> : <Btn label="Back to my card" onPress={() => router.replace("/party/card")} />}
        </View>
      </Card>
    </PartyScreen>
  );
}
