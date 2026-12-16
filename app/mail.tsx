import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Animated, { Easing, FadeIn, ZoomIn } from "react-native-reanimated";

import { Envelope } from "@/components/Envelope";
import { glassSurface } from "@/components/Glass";
import { Scene } from "@/components/Scene";
import { Sticker } from "@/components/Sticker";
import { type Address, type Challenge, challengeTitle, fetchChallenges, fetchEntries, myMail, requestMail } from "@/lib/challenges";
import { currentScene } from "@/lib/scene";
import { stickerName, type StickerKind } from "@/lib/stickers";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * Claim a physical sticker earned in a challenge (2026-12-03).
 * Yellow ★ (reward "physical"): mailed to you; asks for your address.
 * Pink ★ (reward "shareable"): mailed to someone else, with a note
 * (default "Thinking of you"). Gigi posts these by hand from mail_requests.
 */
export default function Mail() {
  const router = useRouter();
  const { c: challengeId } = useLocalSearchParams<{ c?: string }>();
  const user = useAuthStore((s) => s.user);
  const scene = currentScene();

  const [challenge, setChallenge] = useState<Challenge | null | undefined>(undefined);
  const [state, setState] = useState<"envelope" | "open" | "form" | "sent" | "already">("envelope");
  const [addr, setAddr] = useState<Address>({ recipient_name: "", address_line1: "", city: "", postal_code: "", country: "US" });
  const [note, setNote] = useState("Thinking of you");
  const [theirEmail, setTheirEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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

  const submit = async () => {
    if (!user || !challenge) return;
    const missing = !addr.recipient_name.trim() || !addr.address_line1.trim() || !addr.city.trim() || !addr.postal_code.trim();
    if (missing) return setError("Please fill in the name, street, city and postal code.");
    const em = theirEmail.trim();
    if (gift && em && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) {
      return setError("That email doesn't look right. You can also leave it blank.");
    }
    setSaving(true);
    setError(null);
    const err = await requestMail(user.id, challenge, gift ? "gift" : "self", addr, note, em);
    setSaving(false);
    if (err) return setError("That didn't send. Please try again.");
    setState("sent");
  };

  const field = (key: keyof Address, label: string, opts?: { half?: boolean; placeholder?: string }) => (
    <View style={{ width: opts?.half ? "48%" : "100%" }} className="mb-3">
      <Text className="mb-1 font-body text-xs font-bold" style={{ color: scene.subInk }}>
        {label}
      </Text>
      <TextInput
        value={(addr[key] as string) ?? ""}
        onChangeText={(v) => setAddr({ ...addr, [key]: v })}
        placeholder={opts?.placeholder}
        placeholderTextColor="#9A8B76"
        className="rounded-xl px-3 py-2 font-body text-base"
        style={{ backgroundColor: "rgba(255,255,255,0.8)", color: "#2E2416" }}
      />
    </View>
  );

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
          <Animated.View entering={FadeIn.duration(600)} className="items-center">
            <Text className="mb-8 font-display text-4xl font-medium" style={{ color: scene.ink }}>
              {gift ? "A sticker to share" : "You've got mail"}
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
            <Animated.Text entering={FadeIn.delay(900)} className="mt-6 font-display text-3xl font-medium" style={{ color: scene.ink }}>
              {stickerName(kind)}
            </Animated.Text>
            <Animated.Text entering={FadeIn.delay(1100)} className="mb-8 mt-1 text-center font-body text-sm font-semibold" style={{ color: scene.subInk }}>
              {challengeTitle(challenge)} · {gift ? "a real sticker to send to someone" : "a real sticker, mailed to you"}
            </Animated.Text>
            <Animated.View entering={FadeIn.delay(1300)}>
              <Pressable onPress={() => setState("form")} className="rounded-full px-7 py-3 hover:scale-105" style={{ backgroundColor: "#8E5CB8" }}>
                <Text className="font-body text-base font-bold text-white">{gift ? "Choose who to send it to" : "Add my address"}</Text>
              </Pressable>
            </Animated.View>
          </View>
        )}

        {challenge && state === "form" && (
          <View className="w-full rounded-3xl px-5 py-5" style={[glassSurface, { maxWidth: 460 }]}>
            <View className="mb-4 flex-row items-center gap-3">
              <Sticker kind={kind} size={56} />
              <Text className="flex-1 font-display text-2xl font-medium" style={{ color: scene.ink }}>
                {gift ? "Who should get it?" : "Where should we mail it?"}
              </Text>
            </View>
            <View className="flex-row flex-wrap justify-between">
              {field("recipient_name", gift ? "Their name" : "Your name")}
              {field("address_line1", "Street address")}
              {field("address_line2", "Apt, suite (optional)")}
              {field("city", "City", { half: true })}
              {field("region", "State", { half: true })}
              {field("postal_code", "ZIP / postal code", { half: true })}
              {field("country", "Country", { half: true })}
            </View>
            {gift && (
              <View className="mb-3">
                <Text className="mb-1 font-body text-xs font-bold" style={{ color: scene.subInk }}>
                  Note to include
                </Text>
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  multiline
                  maxLength={200}
                  className="rounded-xl px-3 py-2 font-body text-base"
                  style={{ backgroundColor: "rgba(255,255,255,0.8)", color: "#2E2416", minHeight: 64 }}
                />
              </View>
            )}
            {gift && (
              <View className="mb-3">
                <Text className="mb-1 font-body text-xs font-bold" style={{ color: scene.subInk }}>
                  Their email (optional)
                </Text>
                <TextInput
                  value={theirEmail}
                  onChangeText={setTheirEmail}
                  placeholder="We'll let them know it's on its way"
                  placeholderTextColor="#9A8B76"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  className="rounded-xl px-3 py-2 font-body text-base"
                  style={{ backgroundColor: "rgba(255,255,255,0.8)", color: "#2E2416" }}
                />
              </View>
            )}
            <Text className="mb-3 font-body text-[11px]" style={{ color: scene.subInk }}>
              {gift ? "This address and email are used only for this sticker." : "This address is used only to mail this sticker."}
            </Text>
            {error && (
              <Text className="mb-3 font-body text-sm font-semibold" style={{ color: "#B4493A" }}>
                {error}
              </Text>
            )}
            <Pressable onPress={submit} disabled={saving} className="items-center rounded-full py-3 hover:opacity-90" style={{ backgroundColor: "#8E5CB8", opacity: saving ? 0.6 : 1 }}>
              <Text className="font-body text-base font-bold text-white">{saving ? "Sending…" : gift ? "Send it" : "Mail it to me"}</Text>
            </Pressable>
          </View>
        )}

        {challenge && (state === "sent" || state === "already") && (
          <Animated.View entering={FadeIn} className="items-center">
            <Sticker kind={kind} size={120} />
            <Text className="mt-5 font-display text-3xl font-medium" style={{ color: scene.ink }}>
              {state === "sent" ? "On its way" : "Already on its way"}
            </Text>
            <Text className="mt-2 max-w-xs text-center font-body text-sm" style={{ color: scene.subInk }}>
              {gift ? "We'll mail it with your note." : "We'll mail it to you soon."} It's in your sticker book now too.
            </Text>
            <Pressable onPress={() => router.replace("/stickers")} className="mt-6 rounded-full px-6 py-3" style={{ backgroundColor: "rgba(255,255,255,0.75)" }}>
              <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                Back to my sticker book
              </Text>
            </Pressable>
          </Animated.View>
        )}
      </ScrollView>
    </Scene>
  );
}
