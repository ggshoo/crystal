import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { ArtSticker } from "@/components/ArtSticker";
import { Scene } from "@/components/Scene";
import { WearingGrape } from "@/components/WearingGrape";
import { earnedDaily, earnedMilestones, stickerById, stickerDayOf } from "@/lib/book";
import { donatedStickerDays, isAdmin, myActivityShown, setMyActivityShown } from "@/lib/party";
import { isDecor } from "@/lib/decor";
import { DEFAULT_SPOT, GRAPE_COLORS, myGrape, saveGrape } from "@/lib/grape";
import { fetchAllEntries } from "@/lib/history";
import { currentScene } from "@/lib/scene";
import { fetchBook } from "@/lib/social";
import { loadPage, loadSettings } from "@/lib/stickerBook";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * Crystal — your grape (2026-12-16). Pick a name, a grape color, and one
 * sticker from your book to wear. Drag (or tap) on the grape to place it.
 */
export default function ProfileScreen() {
  const router = useRouter();
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    void isAdmin().then(setAdmin).catch(() => setAdmin(false));
  }, []);
  const user = useAuthStore((s) => s.user);
  const scene = currentScene();
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [color, setColor] = useState<string | null>(null);
  const [sticker, setSticker] = useState<string | null>(null);
  const [spot, setSpot] = useState(DEFAULT_SPOT);
  const [owned, setOwned] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<null | boolean>(null);
  // Names can change once a month (migration 055): the date it can change again.
  const [nameLimit, setNameLimit] = useState<string | null>(null);
  // Show my activity on the party's market board (2026-12-26, migration 053).
  const [activity, setActivity] = useState(true);
  useEffect(() => {
    if (user && !user.is_anonymous) void myActivityShown().then(setActivity).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let off = false;
    (async () => {
      const [g, entries, settings, local, remote] = await Promise.all([
        myGrape(user.id),
        fetchAllEntries(user.id).catch(() => []),
        loadSettings(user.id),
        loadPage(user.id),
        fetchBook(user.id).catch(() => null),
      ]);
      if (off) return;
      if (g) {
        setName(g.name === "A friend" ? "" : g.name);
        setColor(g.color);
        setSticker(g.sticker);
        setSpot({ x: g.x, y: g.y });
      }
      // Stickers you have: those on your pages, plus daily stickers and milestones.
      const ids = new Set<string>();
      // Donated stickers (2026-12-17) aren't yours to wear any more.
      const donated = await donatedStickerDays();
      for (const p of [...(remote?.placed ?? []), ...local]) if (!donated.has(stickerDayOf(p.id) ?? "")) ids.add(p.id);
      for (const a of earnedDaily(entries, settings?.picks)) if (!donated.has(stickerDayOf(a.id) ?? "")) ids.add(a.id);
      for (const a of earnedMilestones(entries)) ids.add(a.id);
      setOwned([...ids].filter((id) => !id.startsWith("note:") && !isDecor(id) && !!stickerById(id)).reverse());
      setLoading(false);
    })();
    return () => {
      off = true;
    };
  }, [user]);

  const SIZE = 200;
  const H = SIZE * 1.3;
  // Keep stickers off the face: anywhere on the body except the eyes, cheeks and mouth.
  const place = (lx: number, ly: number) => {
    let x = Math.min(0.9, Math.max(0.1, lx / SIZE));
    // Up to the very top of the grape, like a hat (2026-12-28, Gigi; was 30% down).
    let y = Math.min(0.93, Math.max(0.06, ly / H));
    if (y > 0.58 && y < 0.82 && x > 0.18 && x < 0.82) y = y < 0.7 ? 0.56 : 0.84;
    setSpot({ x, y });
  };

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const ok = await saveGrape(user.id, { name, color, sticker, x: spot.x, y: spot.y });
    setSaving(false);
    if (typeof ok === "string") {
      const d = ok.slice(6);
      setNameLimit(d ? new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: "long", day: "numeric" }) : "next month");
      setSaved(false);
      return;
    }
    setNameLimit(null);
    setSaved(ok);
  };

  const stickerName = useMemo(() => (sticker ? stickerById(sticker)?.name ?? "A sticker" : null), [sticker]);

  if (!user) return null;
  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 56, width: "100%", maxWidth: 560, alignSelf: "center" }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} className="mb-4 self-start px-2 py-2 hover:opacity-70">
          <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
            ← Back
          </Text>
        </Pressable>
        <Text className="mb-5 font-display text-4xl font-medium tracking-tight" style={{ color: scene.ink }}>
          Your grape
        </Text>

        {loading ? (
          <ActivityIndicator color="#E97451" />
        ) : (
          <>
            <View className="items-center">
              <View
                style={{ width: SIZE, height: H }}
                onStartShouldSetResponder={() => !!sticker}
                onMoveShouldSetResponder={() => !!sticker}
                onResponderGrant={(e) => place(e.nativeEvent.locationX, e.nativeEvent.locationY)}
                onResponderMove={(e) => place(e.nativeEvent.locationX, e.nativeEvent.locationY)}
                accessibilityLabel="Your grape. Drag to move your sticker."
              >
                <WearingGrape color={color} sticker={sticker} x={spot.x} y={spot.y} size={SIZE} still />
              </View>
              {!!sticker && (
                <Text className="mt-1 font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                  Drag on your grape to move the sticker.
                </Text>
              )}
            </View>

            <View className="mt-5 rounded-3xl px-4 py-4" style={{ backgroundColor: "rgba(255,255,255,0.7)" }}>
              <Text className="font-body text-xs font-bold uppercase tracking-widest" style={{ color: "#8A7A66" }}>
                Name
              </Text>
              <TextInput
                value={name}
                onChangeText={(t) => {
                  setName(t);
                  setSaved(null);
                }}
                maxLength={40}
                placeholder="Your name"
                className="mt-2 rounded-2xl px-3 py-2.5 font-body text-base font-semibold"
                style={{ backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#E2D7C4", color: "#2E2416" }}
              />
              <Text className="mt-1.5 font-body text-[11px]" style={{ color: "#8A7A66" }}>
                You can change your name once a month. Your friends will see your old name next to the new one for two weeks.
              </Text>

              <Text className="mt-4 font-body text-xs font-bold uppercase tracking-widest" style={{ color: "#8A7A66" }}>
                Grape color
              </Text>
              <View className="mt-3 flex-row flex-wrap" style={{ gap: 12 }}>
                {GRAPE_COLORS.map((c) => {
                  const on = (color ?? GRAPE_COLORS[0].hex).toLowerCase() === c.hex.toLowerCase();
                  return (
                    <Pressable
                      key={c.hex}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={c.name}
                      onPress={() => {
                        setColor(c.hex);
                        setSaved(null);
                      }}
                      className="items-center"
                      style={{ width: 58 }}
                    >
                      <View
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          backgroundColor: c.hex,
                          borderWidth: on ? 3 : 1.5,
                          borderColor: on ? "#2E2416" : "rgba(46,36,22,0.15)",
                        }}
                      />
                      <Text className="mt-1 font-body text-[10px] font-bold" style={{ color: "#6B5B44" }}>
                        {c.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text className="mt-4 font-body text-xs font-bold uppercase tracking-widest" style={{ color: "#8A7A66" }}>
                Your sticker
              </Text>
              <Pressable
                onPress={() => setPicking((v) => !v)}
                className="mt-2 flex-row items-center rounded-2xl px-3 py-2"
                style={{ backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#E2D7C4", gap: 12 }}
              >
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: "#F7F1E7", alignItems: "center", justifyContent: "center" }}>
                  {sticker ? <ArtSticker id={sticker} size={36} bare plain /> : <Text style={{ fontSize: 18, color: "#B8A98F" }}>+</Text>}
                </View>
                <View className="flex-1">
                  <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                    {stickerName ?? "No sticker yet"}
                  </Text>
                  <Text className="font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
                    Pick one to wear
                  </Text>
                </View>
                <Text className="font-body text-sm font-extrabold" style={{ color: "#8E5CB8" }}>
                  {picking ? "Done" : sticker ? "Change" : "Pick"}
                </Text>
              </Pressable>

              {picking && (
                <View className="mt-3">
                  {owned.length === 0 ? (
                    <Text className="font-body text-sm" style={{ color: "#6B5B44" }}>
                      Check in to earn your first sticker.
                    </Text>
                  ) : (
                    <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                      {sticker && (
                        <Pressable
                          onPress={() => {
                            setSticker(null);
                            setSaved(null);
                          }}
                          style={{ width: 64, height: 64, borderRadius: 16, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "#E2D7C4" }}
                        >
                          <Text className="font-body text-xs font-bold" style={{ color: "#6B5B44" }}>
                            None
                          </Text>
                        </Pressable>
                      )}
                      {owned.slice(0, 60).map((id) => (
                        <Pressable
                          key={id}
                          accessibilityLabel={stickerById(id)?.name ?? "Sticker"}
                          onPress={() => {
                            setSticker(id);
                            setSaved(null);
                            if (!sticker) setSpot(DEFAULT_SPOT);
                          }}
                          style={{
                            width: 64,
                            height: 64,
                            borderRadius: 16,
                            backgroundColor: "#fff",
                            alignItems: "center",
                            justifyContent: "center",
                            borderWidth: sticker === id ? 3 : 1,
                            borderColor: sticker === id ? "#8E5CB8" : "#EFE6D6",
                          }}
                        >
                          <ArtSticker id={id} size={48} bare plain />
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>
              )}

              <Pressable
                onPress={() => void save()}
                disabled={saving}
                className="mt-5 items-center rounded-full py-3.5"
                style={{ backgroundColor: "#8E5CB8", opacity: saving ? 0.6 : 1 }}
              >
                <Text className="font-body text-base font-bold text-white">{saving ? "Saving…" : saved ? "Saved ✓" : "Save"}</Text>
              </Pressable>
              {saved === false && (
                <Text className="mt-2 text-center font-body text-xs font-semibold" style={{ color: "#B5443A" }}>
                  {nameLimit ? `You changed your name in the last month. You can change it again on ${nameLimit}.` : "That didn't save. Please try again."}
                </Text>
              )}
            </View>

            {/* The home account button opens this page, so the account page
                (sign out, settings) and the admin page link from here
                (2026-12-18). */}
            <View className="mt-4" style={{ gap: 10 }}>
              {admin && (
                <Pressable
                  onPress={() => router.push("/admin")}
                  accessibilityRole="button"
                  className="flex-row items-center rounded-2xl px-4 py-3"
                  style={{ backgroundColor: "#2B2A5E", gap: 12 }}
                >
                  <Text className="flex-1 font-body text-sm font-bold" style={{ color: "#FFF7EC" }}>
                    Admin: Sticker Party
                  </Text>
                  <Text className="font-body text-sm font-extrabold" style={{ color: "#F4C542" }}>
                    Open →
                  </Text>
                </Pressable>
              )}
              {!user?.is_anonymous && (
                <Pressable
                  onPress={() => {
                    const next = !activity;
                    setActivity(next);
                    void setMyActivityShown(next).then((ok) => !ok && setActivity(!next));
                  }}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: activity }}
                  className="flex-row items-center rounded-2xl px-4 py-3"
                  style={{ backgroundColor: "rgba(255,255,255,0.7)", gap: 12 }}
                >
                  <View className="flex-1">
                    <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                      Show my party activity
                    </Text>
                    <Text className="mt-0.5 font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
                      Guests see things like "Gigi lit a candle." Your first name only.
                    </Text>
                  </View>
                  <View style={{ width: 44, height: 26, borderRadius: 13, backgroundColor: activity ? "#8E5CB8" : "#D6CCBE", justifyContent: "center", paddingHorizontal: 3 }}>
                    <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: "#fff", alignSelf: activity ? "flex-end" : "flex-start" }} />
                  </View>
                </Pressable>
              )}
              <Pressable
                onPress={() => router.push("/sign-in")}
                accessibilityRole="button"
                className="flex-row items-center rounded-2xl px-4 py-3"
                style={{ backgroundColor: "rgba(255,255,255,0.7)", gap: 12 }}
              >
                <View className="flex-1">
                  <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                    Account
                  </Text>
                  <Text className="mt-0.5 font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
                    Email, reminders and sign out.
                  </Text>
                </View>
                <Text className="font-body text-sm font-extrabold" style={{ color: "#8E5CB8" }}>
                  Open →
                </Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </Scene>
  );
}
