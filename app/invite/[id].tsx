import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { GlassCard } from "@/components/Glass";
import { Scene } from "@/components/Scene";
import { Sticker } from "@/components/Sticker";
import { currentScene } from "@/lib/scene";
import { loadParty } from "@/lib/party";
import { inviteName, sendFriendRequest } from "@/lib/social";
import { useAuthStore } from "@/store/useAuthStore";

/** Opened from someone's invite link: become friends with them. */
export default function Invite() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const scene = currentScene();
  const [name, setName] = useState<string | null | undefined>(undefined);
  const [result, setResult] = useState<string | null>(null);
  const [party, setParty] = useState(false);

  useEffect(() => {
    if (!id) return;
    inviteName(id).then(setName);
  }, [id]);
  // A party is on: after becoming friends, point them to the invitation (2026-12-20).
  useEffect(() => {
    if (!user || !user.email) return;
    void loadParty().then((s) => setParty(!!s && (s.phase === "invite" || s.phase === "open")));
  }, [user]);

  const self = user?.id === id;
  const isGuest = !!user && !user.email;
  const add = async () => {
    if (!id) return;
    setResult(await sendFriendRequest(id));
  };

  return (
    <Scene edges={["top", "bottom"]}>
      <View className="flex-1 items-center justify-center px-6">
        <GlassCard style={{ width: "100%", maxWidth: 400, alignItems: "center" }}>
          <Sticker kind="first" size={90} />
          {name === undefined ? (
            <ActivityIndicator color="#E97451" style={{ marginTop: 16 }} />
          ) : self ? (
            <Text className="mt-4 text-center font-body text-base font-semibold" style={{ color: scene.ink }}>
              This is your own invite link. Send it to a friend!
            </Text>
          ) : (
            <>
              <Text className="mt-4 text-center font-display text-3xl font-medium" style={{ color: scene.ink }}>
                {name ? `${name} invited you` : "You're invited"}
              </Text>
              <Text className="mb-6 mt-2 text-center font-body text-sm" style={{ color: scene.subInk }}>
                Be friends on Crystal to see each other's sticker books and cheer each other on.
              </Text>
              {isGuest ? (
                <>
                  <Text className="mb-4 text-center font-body text-base font-bold" style={{ color: scene.ink }}>
                    Sign in to be friends.
                  </Text>
                  <Pressable onPress={() => router.push("/sign-in")} className="rounded-full px-7 py-3 hover:scale-105" style={{ backgroundColor: "#8E5CB8" }}>
                    <Text className="font-body text-base font-bold text-white">Sign in</Text>
                  </Pressable>
                </>
              ) : result ? (
                <>
                  <Text className="mb-4 text-center font-body text-base font-bold" style={{ color: scene.ink }}>
                    {result === "accepted" || result === "already_friends"
                      ? "You're friends now!"
                      : result === "requested"
                        ? "Friend request sent!"
                        : "That didn't work. Please try again."}
                  </Text>
                  {party && result !== "error" && (
                    <Pressable onPress={() => router.replace("/party/invite")} className="mb-2 rounded-full px-7 py-3 hover:scale-105" style={{ backgroundColor: "#B5443A" }}>
                      <Text className="font-body text-base font-bold text-white">See the party invitation 🎄</Text>
                    </Pressable>
                  )}
                </>
              ) : (
                <Pressable onPress={add} className="rounded-full px-7 py-3 hover:scale-105" style={{ backgroundColor: "#8E5CB8" }}>
                  <Text className="font-body text-base font-bold text-white">Add as friend</Text>
                </Pressable>
              )}
            </>
          )}
          <Pressable onPress={() => router.replace(result ? "/friends" : "/")} className="mt-4 px-4 py-2 hover:opacity-70">
            <Text className="font-body text-sm font-semibold underline" style={{ color: scene.subInk }}>
              {result ? "See friends" : "Go home"}
            </Text>
          </Pressable>
        </GlassCard>
      </View>
    </Scene>
  );
}
