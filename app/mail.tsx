import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut, ZoomIn } from "react-native-reanimated";

import { Envelope } from "@/components/Envelope";
import { GlassButton } from "@/components/Glass";
import { Scene } from "@/components/Scene";
import { Sticker } from "@/components/Sticker";
import { fetchAllEntries } from "@/lib/history";
import { getMailOpened, setMailOpened } from "@/lib/mail";
import { currentScene } from "@/lib/scene";
import { MAIL_NAME, mailSticker, stickerStats } from "@/lib/stickers";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * Mail (2026-12-02): a letter arrives for every 7 days in a row. Tap the
 * envelope to open it; inside is a one-of-a-kind sticker with a yellow star.
 */
export default function Mail() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const scene = currentScene();
  const [earned, setEarned] = useState<number | null>(null);
  const [opened, setOpened] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([fetchAllEntries(user.id), getMailOpened(user.id)]).then(([all, o]) => {
      if (cancelled) return;
      setEarned(stickerStats(all).mail);
      setOpened(o);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const waiting = earned === null ? 0 : earned - opened;
  const kind = mailSticker(opened);

  const keep = async () => {
    if (!user) return;
    const next = opened + 1;
    await setMailOpened(user.id, next);
    setOpened(next);
    setIsOpen(false);
    if (earned !== null && next >= earned) router.replace("/stickers");
  };

  return (
    <Scene edges={["top", "bottom"]}>
      <View className="flex-1 items-center justify-center px-6">
        {earned !== null && waiting <= 0 && (
          <Text className="text-center font-body text-base font-semibold" style={{ color: scene.subInk }}>
            No new mail. A letter comes every 7 days in a row.
          </Text>
        )}

        {waiting > 0 && !isOpen && (
          <Animated.View entering={FadeIn.duration(600)} exiting={FadeOut.duration(250)} className="items-center">
            <Text className="mb-8 font-display text-4xl font-medium" style={{ color: scene.ink }}>
              You've got mail
            </Text>
            <Pressable
              onPress={() => setIsOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Open the letter"
              className="transition-all duration-300 hover:scale-105"
            >
              <Envelope size={180} />
            </Pressable>
            <Text className="mt-6 font-body text-sm font-semibold" style={{ color: scene.subInk }}>
              Tap to open
            </Text>
          </Animated.View>
        )}

        {waiting > 0 && isOpen && (
          <View className="items-center">
            <Animated.View entering={FadeIn.duration(300)}>
              <Envelope size={180} open />
            </Animated.View>
            <Animated.View entering={ZoomIn.delay(250).springify().damping(9)} style={{ marginTop: -120 }}>
              <View style={{ transform: [{ rotate: "-6deg" }] }}>
                <Sticker kind={kind} size={180} />
              </View>
            </Animated.View>
            <Animated.Text
              entering={FadeIn.delay(900)}
              className="mt-6 font-display text-3xl font-medium"
              style={{ color: scene.ink }}
            >
              {MAIL_NAME[kind]}
            </Animated.Text>
            <Animated.Text
              entering={FadeIn.delay(1100)}
              className="mb-8 mt-1 font-body text-sm font-semibold"
              style={{ color: scene.subInk }}
            >
              For {7 * (opened + 1)} days of showing up
            </Animated.Text>
            <Animated.View entering={FadeIn.delay(1300)}>
              <GlassButton label="Add to sticker book" onPress={keep} />
            </Animated.View>
          </View>
        )}

        <Pressable onPress={() => router.replace("/")} className="absolute left-6 top-6 px-2 py-2 hover:opacity-70">
          <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
            ← Home
          </Text>
        </Pressable>
      </View>
    </Scene>
  );
}
