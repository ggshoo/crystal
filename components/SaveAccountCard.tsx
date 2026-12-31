import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";

import { GrapeCompanion } from "@/components/GrapeCompanion";
import { fmtShort, loadParty } from "@/lib/party";
import { trackGuestNudge } from "@/lib/analytics";

/**
 * Crystal: "Save your check-ins" card for guests (2026-12-21).
 *
 * A guest's entries live on one anonymous account that only this browser or
 * phone can open. Saving an account (Apple, Google, or email) adds a sign-in
 * to that same account, so nothing moves and everything comes along. Then the
 * person can sign in on the phone app and see the same check-ins, streak,
 * stickers and party progress.
 *
 *   - "done": right after a check-in saves. No close button.
 *   - "home": top of home. Closing it hides it for 3 days on this device.
 *
 * Shown only to guests (no email on the account). See docs/5-learning/RETENTION.md.
 */
const CLOSED_KEY = "crystal.saveAccount.closedAt";
const HIDE_MS = 3 * 24 * 60 * 60 * 1000;

export function SaveAccountCard({ where, isGuest }: { where: "home" | "done"; isGuest: boolean }) {
  const router = useRouter();
  // Home waits for the close check; done shows at once.
  const [hidden, setHidden] = useState<boolean | null>(where === "done" ? false : null);
  useEffect(() => {
    if (where !== "home") return;
    AsyncStorage.getItem(CLOSED_KEY)
      .then((v) => setHidden(!!v && Date.now() - Number(v) < HIDE_MS))
      .catch(() => setHidden(false));
  }, [where]);

  // While a party is on, say why an account matters now: guests can't go
  // (2026-12-21). Not on Dec 24 or 25, like the party card.
  const [party, setParty] = useState<string | null>(null);
  useEffect(() => {
    if (!isGuest || where !== "home") return;
    void loadParty()
      .then((s) => {
        if (!s || (s.phase !== "invite" && s.phase !== "open") || /-12-2[45]$/.test(s.today)) return;
        setParty(`${s.party.name} is ${fmtShort(s.party.starts_on)} to ${fmtShort(s.party.ends_on)}.`);
      })
      .catch(() => undefined);
  }, [isGuest, where]);

  const visible = isGuest && hidden === false;
  useEffect(() => {
    if (visible) trackGuestNudge({ where, action: "shown" });
  }, [visible, where]);
  if (!visible) return null;

  const here = Platform.OS === "web" ? "this browser" : "this phone";
  const open = () => {
    trackGuestNudge({ where, action: "tapped" });
    router.push("/sign-in");
  };
  const close = () => {
    trackGuestNudge({ where, action: "closed" });
    setHidden(true);
    void AsyncStorage.setItem(CLOSED_KEY, String(Date.now())).catch(() => {});
  };

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`Save your check-ins. Right now they're only on ${here}. Save an account to keep them.`}
      className={`${where === "done" ? "mb-6" : "mb-4"} w-full max-w-md flex-row items-center rounded-3xl px-4 py-3 hover:opacity-90`}
      style={{ backgroundColor: "#FFF6E3", gap: 12, borderWidth: 1.5, borderColor: "#EBCB8B" }}
    >
      <GrapeCompanion size={40} still />
      <View style={{ flex: 1 }}>
        <Text className="font-display text-[17px]" style={{ color: "#2E2416", lineHeight: 21 }}>
          {party ? "Save an account to come to the party" : where === "done" ? "Keep today's check-in" : "Save your check-ins"}
        </Text>
        <Text className="mt-0.5 font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
          {party ? `${party} Your check-ins, streak and stickers come with you.` : `Right now they're only on ${here}. Save an account and your streak and stickers come with you, on the website and the Crystal phone app.`}
        </Text>
        <Text className="mt-1.5 font-body text-xs font-bold underline" style={{ color: "#B9502E" }}>
          Save my account
        </Text>
      </View>
      {where === "home" && (
        <Pressable onPress={close} accessibilityLabel="Not now" hitSlop={10} className="self-start px-1 py-1">
          <Text className="font-body text-base font-bold" style={{ color: "#8A7A66" }}>
            ✕
          </Text>
        </Pressable>
      )}
    </Pressable>
  );
}
