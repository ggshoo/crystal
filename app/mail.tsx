import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { Easing, FadeIn, ZoomIn } from "react-native-reanimated";

import { Envelope } from "@/components/Envelope";
import { Scene } from "@/components/Scene";
import { Sticker } from "@/components/Sticker";
import { type Challenge, challengeTitle, fetchChallenges, fetchEntries, myMail } from "@/lib/challenges";
import { currentScene } from "@/lib/scene";
import { stickerName, type StickerKind } from "@/lib/stickers";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * Claim a physical sticker earned in a challenge (2026-12-03).
 * Yellow ★ (reward "physical"): mailed to you; asks for your address.
 * Pink ★ (reward "shareable"): mailed to someone else, with a note
 * (default "Thinking of you"). Gigi posts these by hand from mail_requests.
 * Since 2026-12-19 this page is the "you earned it" moment; the address and
 * the tracker live in the challenge box in the sticker book.
 */
export default function Mail() {
  const router = useRouter();
  const { c: challengeId } = useLocalSearchParams<{ c?: string }>();
  const user = useAuthStore((s) => s.user);
  const scene = currentScene();

  const [challenge, setChallenge] = useState<Challenge | null | undefined>(undefined);
  const [state, setState] = useState<"envelope" | "open" | "sent" | "already">("envelope");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([fetchChallenges(), fetchEntries(user.id), myMail(user.id)]).then(([cs, es, mail]) => {
      if (cancelled) return;
      const done = new Set(es.filter((e) => e.completed_at).map((e) => e.challenge_id));
      const claimed = new Set(mail.map((m) => m.challenge_id));
      const c = cs.find((x) => x.id === challengeId) ?? cs.find((x) => done.has(x.id) && !claimed.has(x.id) && x.reward !== "digital");
      if (!c || !done.has(c.id)) return setChallenge(null);
      setChallenge(c);
      if (claimed.has(c.id)) setState("already");
    });
    return () => {
      cancelled = true;
    };
  }, [user, challengeId]);

  const gift = challenge?.reward === "shareable";
  const kind = (challenge?.sticker ?? "mail-rocket") as StickerKind;

  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, alignItems: "center", justifyContent: "center" }}>
        <Pressable onPress={() => router.replace("/stickers")} className="absolute left-6 top-6 px-2 py-2 hover:opacity-70">
          <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
            ← Sticker book
          </Text>
        </Pressable>

        {challenge === undefined && <ActivityIndicator color="#E97451" />}

        {challenge === null && (
          <Text className="text-center font-body text-base font-semibold" style={{ color: scene.subInk }}>
            Nothing to claim right now. Physical stickers come from challenges in your sticker book.
          </Text>
        )}

        {challenge && state === "envelope" && (
          <Animated.View entering={FadeIn.duration(600)} style={{ alignItems: "center" }}>
            <Text className="text-center font-display text-4xl font-medium" style={{ color: scene.ink }}>
              {gift ? "You earned a real sticker to share!" : "You earned a real sticker!"}
            </Text>
            <Text className="mb-8 mt-2 text-center font-body text-base font-semibold" style={{ color: scene.subInk }}>
              Physical Sticker Challenge complete{"\n"}
              {challengeTitle(challenge)}
            </Text>
            <Pressable onPress={() => setState("open")} accessibilityRole="button" accessibilityLabel="Open the letter" className="hover:scale-105">
              <Envelope size={180} />
            </Pressable>
            <Text className="mt-6 font-body text-sm font-semibold" style={{ color: scene.subInk }}>
              Tap to open
            </Text>
          </Animated.View>
        )}

        {challenge && state === "open" && (
          <View className="items-center">
            <Animated.View entering={FadeIn.duration(300)}>
              <Envelope size={180} open />
            </Animated.View>
            <Animated.View entering={ZoomIn.delay(250).duration(420).easing(Easing.out(Easing.cubic))} style={{ marginTop: -120 }}>
              <View style={{ transform: [{ rotate: "-6deg" }] }}>
                <Sticker kind={kind} size={180} />
              </View>
            </Animated.View>
            {/* Plain Text inside: className sizes are ignored on Animated.Text,
                which left these lines tiny (2026-12-21). */}
            <Animated.View entering={FadeIn.delay(900)}>
              <Text className="mt-6 text-center font-display text-4xl font-medium" style={{ color: scene.ink }}>
                {gift ? "You earned a real sticker to share!" : "You earned a real sticker!"}
              </Text>
            </Animated.View>
            <Animated.View entering={FadeIn.delay(1100)}>
              <Text className="mb-8 mt-2 text-center font-body text-base font-semibold" style={{ color: scene.subInk }}>
                {challengeTitle(challenge)}: {stickerName(kind)}{"\n"}
                {gift ? "We'll mail it to someone you choose." : "We'll mail it to you."}
              </Text>
            </Animated.View>
            <Animated.View entering={FadeIn.delay(1300)}>
              <Pressable onPress={() => router.replace(`/stickers?challenge=${challenge.id}`)} className="rounded-full px-7 py-3 hover:scale-105" style={{ backgroundColor: "#8E5CB8" }}>
                <Text className="font-body text-base font-bold text-white">{gift ? "Choose who to send it to" : "Add my address"}</Text>
              </Pressable>
            </Animated.View>
          </View>
        )}

        {challenge && (state === "sent" || state === "already") && (
          <Animated.View entering={FadeIn} style={{ alignItems: "center" }}>
            <Sticker kind={kind} size={120} />
            <Text className="mt-5 font-display text-3xl font-medium" style={{ color: scene.ink }}>
              {state === "sent" ? "On its way" : "Already on its way"}
            </Text>
            <Text className="mt-2 max-w-xs text-center font-body text-sm" style={{ color: scene.subInk }}>
              {gift ? "We'll mail it with your note." : "We'll mail it to you soon."} It's in your sticker book now too.
            </Text>
            <Pressable onPress={() => router.replace(`/stickers?challenge=${challenge.id}`)} className="mt-6 rounded-full px-6 py-3" style={{ backgroundColor: "rgba(255,255,255,0.75)" }}>
              <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                Track it
              </Text>
            </Pressable>
          </Animated.View>
        )}
      </ScrollView>
    </Scene>
  );
}
