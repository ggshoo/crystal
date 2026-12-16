import { useRouter } from "expo-router";
import { useState } from "react";
import { Platform, Pressable, Share, Text, View } from "react-native";
import { SvgXml } from "react-native-svg";

import { Body, Btn, Card, GOLD, Host, INK, Kicker, PartyScreen, RED, SUB, Title } from "@/components/party/ui";
import { PARTY_ICON } from "@/lib/partyArt";

const POST = `You're invited to The Christmas Sticker Party on Crystal 🎄
Sat, Dec 26 to Mon, Dec 28.
Games, giggles, gifts, and glühwein. Come and see.
Check in, bring 3 friends, and fill your party card.
crystal.gigihsu.com`;

/**
 * Crystal — promo review for admins (2026-12-16): the invitation, the email,
 * the entry movie, and a post to share outside the app.
 */
export default function PromoScreen() {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const share = async () => {
    if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(POST);
      setCopied(true);
      return;
    }
    await Share.share({ message: POST });
  };
  return (
    <PartyScreen>
      <Title>Promo</Title>
      <Body color="#E8DDF5" style={{ marginTop: 4 }}>
        Everything people see about the party, in one place.
      </Body>

      <Kicker>1. The invitation</Kicker>
      <Card style={{ marginTop: 6, backgroundColor: "#2B2A5E", borderWidth: 2, borderColor: "#4A3F78", alignItems: "center" }}>
        <Text className="font-body text-[11px] font-bold uppercase" style={{ color: GOLD, letterSpacing: 1.8 }}>
          You're invited
        </Text>
        <SvgXml xml={PARTY_ICON.gifts} width={140} height={116} />
        <Text className="text-center font-display text-2xl" style={{ color: "#FFF7EC" }}>
          The Christmas Sticker Party
        </Text>
        <Text className="mt-1 font-body text-sm font-bold" style={{ color: GOLD }}>
          Sat, Dec 26 to Mon, Dec 28
        </Text>
        <Text className="mt-2 text-center font-display text-base" style={{ color: "#E8DDF5" }}>
          Games, giggles, gifts, and glühwein. Come and see.
        </Text>
      </Card>
      <View style={{ marginTop: 8 }}>
        <Btn label="Open the real invitation" color="#fff" text={INK} onPress={() => router.push("/party/invite")} />
      </View>

      <View style={{ marginTop: 18 }}>
        <Kicker>2. The invite email (Sat, Dec 19)</Kicker>
      </View>
      <Card style={{ marginTop: 6 }}>
        <Text className="font-body text-xs font-bold" style={{ color: SUB }}>
          Subject
        </Text>
        <Text className="font-display text-lg" style={{ color: INK }}>
          You're invited to The Christmas Sticker Party
        </Text>
        <Body style={{ marginTop: 6 }}>Sat, Dec 26 to Mon, Dec 28. Games, giggles, gifts, and glühwein. Come and see. Ana and Sam are already going.</Body>
        <Body style={{ marginTop: 6, fontSize: 13, color: SUB }}>Sent at 3 PM in each person's time zone, to people with reminders on. The admin page can send you all 5 party emails.</Body>
      </Card>

      <View style={{ marginTop: 18 }}>
        <Kicker>3. The entry movie</Kicker>
      </View>
      <Card style={{ marginTop: 6 }}>
        <Body>It plays the first time someone walks in: the tree grows in the snow, then "Welcome to The Christmas Sticker Party". Then Mayor Vienka gives them their card and map.</Body>
        <View style={{ marginTop: 10 }}>
          <Btn label="Watch it (pretend it's Dec 26 first)" color={RED} onPress={() => router.push("/party")} />
        </View>
      </Card>

      <View style={{ marginTop: 18 }}>
        <Kicker>4. A post for outside the app</Kicker>
      </View>
      <Card style={{ marginTop: 6, alignItems: "center", backgroundColor: "#FFF3DD" }}>
        <View className="flex-row items-end" style={{ gap: 6 }}>
          <Host booth="gifts" size={80} />
          <Host booth="mayor" size={90} />
          <Host booth="santa" size={80} />
        </View>
        <Text className="mt-2 text-center font-display text-xl" style={{ color: INK }}>
          The Christmas Sticker Party
        </Text>
        <Text className="font-body text-sm font-bold" style={{ color: RED }}>
          Dec 26 to 28 · on Crystal
        </Text>
      </Card>
      <Card style={{ marginTop: 8 }}>
        <Text className="font-body text-[15px]" style={{ color: INK, lineHeight: 22 }}>
          {POST}
        </Text>
        <Pressable onPress={() => void share()} className="mt-3 items-center rounded-full py-3" style={{ backgroundColor: "#2B2A5E" }}>
          <Text className="font-body text-sm font-bold text-white">{Platform.OS === "web" ? (copied ? "Copied ✓" : "Copy the post") : "Share the post"}</Text>
        </Pressable>
        <Body style={{ marginTop: 6, fontSize: 12, color: SUB }}>Tip: screenshot the card above to post with it.</Body>
      </Card>
    </PartyScreen>
  );
}
