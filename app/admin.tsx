import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { mailStatusShort } from "@/components/MailTracker";
import { Scene } from "@/components/Scene";
import { adminStats, type AdminStats, fmtDay, loadParty, type PartyState, setFlag, setLaunched, setPretend } from "@/lib/party";
import { adminMail, type AdminMail, adminSetMailStatus, type MailStatus } from "@/lib/challenges";
import { currentScene } from "@/lib/scene";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import { ArtSticker } from "@/components/ArtSticker";
import { stickerById } from "@/lib/book";

/**
 * Crystal — admin (2026-12-16). Only for accounts marked admin in the
 * database. Launch the party, pretend it's another day to test each step,
 * and send yourself the party emails.
 */
export default function AdminScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const scene = currentScene();
  const [st, setSt] = useState<PartyState | null | undefined>(undefined);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [confirm, setConfirm] = useState<null | "launch" | "unlaunch">(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [mail, setMail] = useState<AdminMail[] | null>(null);
  const [showDone, setShowDone] = useState(false);

  const reload = useCallback(async () => {
    const s = await loadParty();
    setSt(s);
    if (s?.admin) {
      setStats(await adminStats());
      setMail(await adminMail());
    }
  }, []);
  useEffect(() => {
    if (user) void reload();
  }, [user, reload]);

  if (!user) return null;
  if (st === undefined)
    return (
      <Scene>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#E97451" />
        </View>
      </Scene>
    );
  if (!st?.admin)
    return (
      <Scene>
        <View className="flex-1 items-center justify-center px-8">
          <Text className="font-body text-base font-semibold" style={{ color: scene.ink }}>
            This page is for admins.
          </Text>
          <Pressable onPress={() => router.replace("/")} className="mt-4 px-3 py-2">
            <Text className="font-body text-sm font-bold underline" style={{ color: scene.subInk }}>
              Home
            </Text>
          </Pressable>
        </View>
      </Scene>
    );

  const p = st.party;
  const launched = !!p.launched_at;
  const days: { label: string; day: string | null; hint: string }[] = [
    { label: "Real date", day: null, hint: "What everyone sees" },
    { label: fmtDay(p.invite_on), day: p.invite_on, hint: "Invitations go out" },
    { label: "Mon, Dec 21", day: "2026-12-21", hint: "Reminder if no RSVP" },
    { label: fmtDay(p.wrap_by), day: p.wrap_by, hint: "Last day to wrap" },
    { label: "Fri, Dec 25", day: "2026-12-25", hint: "Quiet day" },
    { label: fmtDay(p.starts_on), day: p.starts_on, hint: "Party day 1" },
    { label: "Sun, Dec 27", day: "2026-12-27", hint: "Day 2: 2 new booths" },
    { label: fmtDay(p.ends_on), day: p.ends_on, hint: "Last day: 2 more" },
    { label: "Tue, Dec 29", day: "2026-12-29", hint: "Finale and Mayor Vienka" },
  ];

  const pick = async (d: string | null) => {
    await setPretend(d);
    await reload();
    setMsg(d ? `Pretending it's ${fmtDay(d)}. Only you see this.` : "Back to the real date.");
  };

  const doLaunch = async (on: boolean) => {
    setBusy(true);
    const r = await setLaunched(on);
    setBusy(false);
    setConfirm(null);
    setMsg(r === false ? "That didn't work. Try again." : on ? "Launched. Friends will see the invitation from its date." : "Hidden again. Only admins see the party.");
    await reload();
  };

  const testEmails = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("send-reminders", { body: { party_test: true } });
    setBusy(false);
    const sent = (data as { sent?: number } | null)?.sent;
    setMsg(error ? "The test emails didn't send." : `Sent ${sent ?? "the"} party emails to ${user.email}.`);
  };

  // Physical stickers (2026-12-19, migration 039): move each one along.
  const MAIL_STEPS: { key: MailStatus; label: string }[] = [
    { key: "to_send", label: "Ordered" },
    { key: "confirmed", label: "Confirmed" },
    { key: "sent", label: "Mailed" },
    { key: "on_the_way", label: "On the way" },
    { key: "delivered", label: "Delivered" },
  ];
  const moveMail = async (id: string, status: MailStatus) => {
    setBusy(true);
    const ok = await adminSetMailStatus(id, status);
    setBusy(false);
    if (!ok) return setMsg("That didn't save. Try again.");
    setMail(await adminMail());
  };
  const openMail = (mail ?? []).filter((m) => m.status !== "delivered");
  const doneMail = (mail ?? []).filter((m) => m.status === "delivered");

  const card = { backgroundColor: "rgba(255,255,255,0.7)" };
  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 56, width: "100%", maxWidth: 560, alignSelf: "center" }}>
        <Pressable onPress={() => router.replace("/")} className="mb-4 self-start px-2 py-2 hover:opacity-70">
          <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
            ← Home
          </Text>
        </Pressable>
        <Text className="font-display text-4xl font-medium tracking-tight" style={{ color: scene.ink }}>
          Admin
        </Text>

        <View className="mt-5 rounded-3xl px-4 py-4" style={card}>
          <Text className="font-body text-xs font-bold uppercase tracking-widest" style={{ color: "#8A7A66" }}>
            Party
          </Text>
          <Text className="mt-1 font-display text-2xl" style={{ color: "#2E2416" }}>
            {p.name}
          </Text>
          <Text className="mt-1 font-body text-sm font-semibold" style={{ color: "#6B5B44" }}>
            Invites {fmtDay(p.invite_on)} · Wrap by {fmtDay(p.wrap_by)} · Party {fmtDay(p.starts_on)} to {fmtDay(p.ends_on)}
          </Text>
          <View className="mt-3 flex-row items-center" style={{ gap: 8 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: launched ? "#4E7E5C" : "#C9A94E" }} />
            <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
              {launched ? `Launched ${new Date(p.launched_at!).toLocaleString()}` : "Not launched. Only admins can see it."}
            </Text>
          </View>
          {confirm ? (
            <View className="mt-3 rounded-2xl px-3 py-3" style={{ backgroundColor: "#FBF3E6" }}>
              <Text className="font-body text-sm font-semibold" style={{ color: "#2E2416" }}>
                {confirm === "launch"
                  ? "Launch for everyone? People see the invitation from its date, and get the invite email that day if their reminders are on."
                  : "Hide the party again? Only admins will see it."}
              </Text>
              <View className="mt-3 flex-row" style={{ gap: 10 }}>
                <Pressable disabled={busy} onPress={() => void doLaunch(confirm === "launch")} className="flex-1 items-center rounded-full py-3" style={{ backgroundColor: confirm === "launch" ? "#B5443A" : "#6B5B44" }}>
                  <Text className="font-body text-sm font-bold text-white">{busy ? "…" : confirm === "launch" ? "Yes, launch" : "Yes, hide it"}</Text>
                </Pressable>
                <Pressable onPress={() => setConfirm(null)} className="flex-1 items-center rounded-full py-3" style={{ backgroundColor: "#fff" }}>
                  <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                    Cancel
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable onPress={() => setConfirm(launched ? "unlaunch" : "launch")} className="mt-3 items-center rounded-full py-3.5" style={{ backgroundColor: launched ? "#fff" : "#B5443A" }}>
              <Text className="font-body text-base font-bold" style={{ color: launched ? "#6B5B44" : "#fff" }}>
                {launched ? "Hide it again" : "Launch the party"}
              </Text>
            </Pressable>
          )}
        </View>

        <View className="mt-4 rounded-3xl px-4 py-4" style={card}>
          <Text className="font-body text-xs font-bold uppercase tracking-widest" style={{ color: "#8A7A66" }}>
            Pretend it's another day
          </Text>
          <Text className="mt-1 font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
            Only changes what you see on this device. Today for you: {fmtDay(st.today)} ({st.phase === "open" ? `party day ${st.day}` : st.phase}).
          </Text>
          <View className="mt-3 flex-row flex-wrap" style={{ gap: 8 }}>
            {days.map((d) => {
              const on = (st.pretend ?? null) === d.day;
              return (
                <Pressable key={d.label} onPress={() => void pick(d.day)} className="rounded-2xl px-3 py-2" style={{ backgroundColor: on ? "#2B2A5E" : "#fff", borderWidth: 1, borderColor: on ? "#2B2A5E" : "#E2D7C4", minWidth: 140 }}>
                  <Text className="font-body text-sm font-bold" style={{ color: on ? "#fff" : "#2E2416" }}>
                    {d.label}
                  </Text>
                  <Text className="font-body text-[11px] font-semibold" style={{ color: on ? "#D9D0EA" : "#8A7A66" }}>
                    {d.hint}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View className="mt-3 flex-row flex-wrap" style={{ gap: 8 }}>
            <Pressable onPress={() => router.push("/party/invite")} className="rounded-full px-4 py-2.5" style={{ backgroundColor: "#8E5CB8" }}>
              <Text className="font-body text-sm font-bold text-white">Open the invitation</Text>
            </Pressable>
            <Pressable onPress={() => router.push("/party")} className="rounded-full px-4 py-2.5" style={{ backgroundColor: "#2B2A5E" }}>
              <Text className="font-body text-sm font-bold text-white">Walk into the party</Text>
            </Pressable>
            {/* Replay the snow day movie (2026-12-27): forget that this device saw it, then walk in. */}
            <Pressable
              onPress={() => {
                void AsyncStorage.removeItem("crystal.party.snowDay")
                  .catch(() => {})
                  .then(() => router.push("/party"));
              }}
              className="rounded-full px-4 py-2.5"
              style={{ backgroundColor: "#2F66B8" }}
            >
              <Text className="font-body text-sm font-bold text-white">Replay the snow day movie</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                void setFlag(user.id, "fanfare", false);
                setMsg("The doors-open fanfare will show again on party day 1. Pick Sat, Dec 26 and go home.");
              }}
              className="rounded-full px-4 py-2.5"
              style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: "#E2D7C4" }}
            >
              <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                Replay the fanfare
              </Text>
            </Pressable>
            <Pressable onPress={() => router.push("/party/promo")} className="rounded-full px-4 py-2.5" style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: "#E2D7C4" }}>
              <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                Promo
              </Text>
            </Pressable>
          </View>
        </View>

        <View className="mt-4 rounded-3xl px-4 py-4" style={card}>
          <Text className="font-body text-xs font-bold uppercase tracking-widest" style={{ color: "#8A7A66" }}>
            Emails
          </Text>
          <Text className="mt-1 font-body text-sm font-semibold" style={{ color: "#6B5B44" }}>
            Send every party email to {user.email}, so you can read them first.
          </Text>
          <Pressable disabled={busy} onPress={() => void testEmails()} className="mt-3 items-center rounded-full py-3" style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: "#E2D7C4" }}>
            <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
              {busy ? "Sending…" : "Send me test emails"}
            </Text>
          </Pressable>
        </View>

        {mail && (
          <View className="mt-4 rounded-3xl px-4 py-4" style={card}>
            <Text className="font-body text-xs font-bold uppercase tracking-widest" style={{ color: "#8A7A66" }}>
              Physical stickers to mail
            </Text>
            <Text className="mt-1 font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
              You get an email within the hour when someone adds an address. Tap a step to move a sticker there. Mailed sends them the "on its way" email.
            </Text>
            {openMail.length === 0 && (
              <Text className="mt-3 font-body text-sm font-semibold" style={{ color: "#2E2416" }}>
                Nothing waiting.
              </Text>
            )}
            {[...openMail, ...(showDone ? doneMail : [])].map((m) => (
              <View key={m.id} className="mt-3 rounded-2xl px-3 py-3" style={{ backgroundColor: m.status === "not_arrived" ? "#FBEAE4" : "#fff" }}>
                <View className="flex-row justify-between">
                  <Text className="flex-1 font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                    {m.sender_name || m.sender_email || "Someone"}
                    {m.kind === "gift" ? " (gift)" : ""}
                  </Text>
                  <Text className="font-body text-xs font-bold" style={{ color: m.status === "not_arrived" ? "#B4493A" : "#6B5B44" }}>
                    {m.status === "not_arrived" ? "Says it hasn't come" : mailStatusShort(m)}
                  </Text>
                </View>
                <Text selectable className="mt-1 font-body text-sm" style={{ color: "#2E2416" }}>
                  {[m.recipient_name, m.address_line1, m.address_line2, `${[m.city, m.region].filter(Boolean).join(", ")} ${m.postal_code}`, m.country].filter((x) => x && String(x).trim()).join("\n")}
                </Text>
                {stickerById(m.sticker) && (
                  <View className="mt-2 flex-row items-center" style={{ gap: 8 }}>
                    <ArtSticker id={m.sticker} size={56} />
                    <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                      Mail this one: {stickerById(m.sticker)?.name}
                    </Text>
                  </View>
                )}
                <Text className="mt-1 font-body text-xs" style={{ color: "#8A7A66" }}>
                  {m.sticker} · added {new Date(m.created_at).toLocaleDateString()}
                  {m.kind === "gift" && m.note ? ` · note: "${m.note}"` : ""}
                </Text>
                <View className="mt-2 flex-row flex-wrap" style={{ gap: 6 }}>
                  {MAIL_STEPS.map((step) => {
                    const on = m.status === step.key;
                    return (
                      <Pressable key={step.key} disabled={busy || on} onPress={() => void moveMail(m.id, step.key)} className="rounded-full px-3 py-1.5" style={{ backgroundColor: on ? "#2B2A5E" : "#F4EEE4" }}>
                        <Text className="font-body text-xs font-bold" style={{ color: on ? "#fff" : "#2E2416" }}>
                          {step.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
            {doneMail.length > 0 && (
              <Pressable onPress={() => setShowDone(!showDone)} className="mt-3 self-start px-1 py-1">
                <Text className="font-body text-xs font-bold underline" style={{ color: "#6B5B44" }}>
                  {showDone ? "Hide delivered" : `Show ${doneMail.length} delivered`}
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {stats && (
          <View className="mt-4 rounded-3xl px-4 py-4" style={card}>
            <Text className="font-body text-xs font-bold uppercase tracking-widest" style={{ color: "#8A7A66" }}>
              So far
            </Text>
            {[
              ["Said yes", stats.guests],
              ["Invites sent", stats.invites],
              ["Gifts wrapped", stats.wrapped],
              ["Things done at booths", stats.events],
              ["Played a game", stats.players],
              ["Answered Mayor Vienka", stats.answers],
            ].map(([k, v]) => (
              <View key={k as string} className="mt-2 flex-row justify-between">
                <Text className="font-body text-sm font-semibold" style={{ color: "#2E2416" }}>
                  {k}
                </Text>
                <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                  {v}
                </Text>
              </View>
            ))}
          </View>
        )}

        {!!msg && (
          <Text className="mt-4 text-center font-body text-sm font-bold" style={{ color: scene.ink }}>
            {msg}
          </Text>
        )}
      </ScrollView>
    </Scene>
  );
}
