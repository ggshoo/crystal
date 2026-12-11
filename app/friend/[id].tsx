import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from "react-native";

import { Envelope } from "@/components/Envelope";
import { glassSurface } from "@/components/Glass";
import { Scene } from "@/components/Scene";
import { SvgXml } from "react-native-svg";

import { ArtSticker } from "@/components/ArtSticker";
import { registerNote } from "@/lib/noteStickers";
import { pagesForFriend, setPagesForFriend, todayMD, visiblePages } from "@/lib/social";
import { backgroundArt } from "@/lib/book";
import { Popup, PopupText } from "@/components/StickerPopup";
import { currentScene } from "@/lib/scene";
import { fetchFriendBook, friendStats, myFriends, removeFriend, sendNote, type Stats, tag } from "@/lib/social";
import type { Placed } from "@/lib/stickerBook";
import { useAuthStore } from "@/store/useAuthStore";
import { lengthBucket, trackNoteSent } from "@/lib/analytics";

/**
 * A friend's sticker book page (read-only): how they've laid out their
 * stickers, not their full collection. The envelope leaves them a note,
 * which they'll find in their sticker book.
 */
export default function FriendPage() {
  // ?note=1 opens the note right away (from home's birthday nudge, 2026-12-11).
  const { id, note: openNote } = useLocalSearchParams<{ id: string; note?: string }>();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const scene = currentScene();
  const { height: winH } = useWindowDimensions();

  const [name, setName] = useState<string | null>(null);
  const [isFriend, setIsFriend] = useState<boolean | null>(null);
  const [placed, setPlaced] = useState<Placed[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [bgs, setBgs] = useState<string[]>(["grid"]);
  // Every spread of their book, not just the first (2026-12-09).
  const [spread, setSpread] = useState(0);
  // Pages they've marked private: shown locked, without their stickers.
  const [hidden, setHidden] = useState<number[]>([]);
  // Which of MY pages this friend can see (2026-12-10).
  const [mine, setMine] = useState<{ visible: number[]; total: number; custom: boolean } | null>(null);
  const toggleMine = (n: number) => {
    if (!user || !id || !mine) return;
    const set = new Set(mine.visible);
    if (set.has(n)) set.delete(n);
    else set.add(n);
    const visible = [...set].sort((a, b) => a - b);
    setMine({ ...mine, visible, custom: true });
    void setPagesForFriend(user.id, id, visible);
  };
  const resetMine = () => {
    if (!user || !id) return;
    void setPagesForFriend(user.id, id, null).then(() => pagesForFriend(user.id, id).then(setMine));
  };
  const [boxW, setBoxW] = useState(0);
  const [writing, setWriting] = useState(openNote === "1");
  const [isBday, setIsBday] = useState(false);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unfriending, setUnfriending] = useState(false);
  const unfriend = async () => {
    if (!user || !id) return;
    if (await removeFriend(user.id, id)) router.replace("/friends");
    else setError("That didn't work. Please try again.");
  };

  useEffect(() => {
    if (!user || !id) return;
    let cancelled = false;
    void pagesForFriend(user.id, id).then((m) => !cancelled && setMine(m));
    Promise.all([myFriends(), fetchFriendBook(id), friendStats()]).then(([fs, book, st]) => {
      setIsBday(book?.settings?.birthday === todayMD());
      const page = book?.placed ?? null;
      for (const x of page ?? []) if (x.note) registerNote(x.id, x.note);
      setBgs(book?.settings?.bgs ?? ["grid"]);
      // Their public/private pages, or the pages they picked just for me.
      {
        const total = Math.max(4, book?.settings?.pages ?? 4, ...((page ?? []).map((p) => p.page + 1)));
        const vis = new Set(visiblePages(book?.settings, user.id, total));
        setHidden(Array.from({ length: total }, (_, i) => i).filter((n) => !vis.has(n)));
      }
      if (cancelled) return;
      const f = fs.find((x) => x.id === id && x.status === "accepted");
      setIsFriend(!!f);
      setName(f?.name ?? null);
      setCode(f?.code ?? null);
      setPlaced(page ?? []);
      setStats(st.find((s) => s.user_id === id) ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [user, id]);

  const send = async () => {
    if (!user || !id || !note.trim()) return;
    setError(null);
    if (await sendNote(user.id, id, note)) {
      trackNoteSent({ length_bucket: lengthBucket(note) });
      setSent(true);
      setWriting(false);
      setNote("");
    } else setError("That didn't send. Please try again.");
  };

  const pageH = Math.max(320, Math.min(560, winH - 260));
  const maxPage = Math.max(3, ...(placed ?? []).map((p) => p.page));
  const spreads = Math.ceil((maxPage + 1) / 2);
  const bg = bgs[spread] ?? "grid";
  const first = spread * 2;
  const onSpread = (placed ?? []).filter((p) => (p.page === first || p.page === first + 1) && !hidden.includes(p.page));

  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40, width: "100%", maxWidth: 760, alignSelf: "center" }}>
        <View className="mb-4 flex-row items-center justify-between">
          <Pressable onPress={() => router.push("/friends")} className="px-2 py-2 hover:opacity-70">
            <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
              ← Friends
            </Text>
          </Pressable>
          {isFriend && (
            <Pressable
              onPress={() => setWriting(true)}
              accessibilityRole="button"
              accessibilityLabel={`Leave ${name ?? "your friend"} a note`}
              className="flex-row items-center gap-2 rounded-full px-3 py-1.5 hover:scale-105"
              style={{ backgroundColor: "rgba(255,255,255,0.75)" }}
            >
              <Envelope size={28} />
              <Text className="font-body text-xs font-bold" style={{ color: "#2E2416" }}>
                Leave a note
              </Text>
            </Pressable>
          )}
        </View>

        {isFriend === null ? (
          <ActivityIndicator color="#E97451" />
        ) : !isFriend ? (
          <Text className="mt-10 text-center font-body text-base font-semibold" style={{ color: scene.subInk }}>
            You can see someone's sticker book once you're friends.
          </Text>
        ) : (
          <>
            <Text className="mb-1 font-display text-3xl font-medium" style={{ color: scene.ink }}>
              {name}'s sticker book
            </Text>
            {code && (
              <Text className="mb-1 font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                {tag(code)}
              </Text>
            )}
            {stats && (
              <Text className="mb-4 font-body text-sm font-semibold" style={{ color: scene.subInk }}>
                {stats.total_checkins} check-ins · longest streak {stats.longest_streak} days
              </Text>
            )}
            <View
              style={{
                height: pageH,
                borderRadius: 18,
                backgroundColor: "#FFF9EE",
                borderWidth: 1,
                borderColor: "#EADFCC",
                overflow: "hidden",
                ...(Platform.OS === "web" && bg === "grid" ? ({ backgroundImage: "radial-gradient(#E9DDC8 1px, transparent 1.2px)", backgroundSize: "22px 22px" } as object) : {}),
              }}
              onLayout={(e) => setBoxW(e.nativeEvent.layout.width)}
            >
              {/* Their background for pages 1–2, faded like in their book */}
              {backgroundArt(bg) && boxW > 0 && (
                <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, opacity: 0.5 }}>
                  <SvgXml xml={backgroundArt(bg)!} width={boxW} height={pageH} />
                </View>
              )}
              {placed && onSpread.length === 0 && hidden.filter((n) => n === first || n === first + 1).length < 2 && (
                <Text className="text-center font-body text-sm font-semibold" style={{ position: "absolute", top: "46%", left: 0, right: 0, color: "#9A8B76" }}>
                  {placed.length === 0 ? "No stickers on the page yet." : "Nothing on these pages yet."}
                </Text>
              )}
              {/* Two facing pages, side by side */}
              <View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: "50%", width: 2, backgroundColor: "#EADFCC" }} />
              {[first, first + 1].filter((n) => hidden.includes(n)).map((n) => (
                <View
                  key={`lock${n}`}
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: n === first ? 0 : "50%",
                    width: "50%",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "rgba(255,249,238,0.92)",
                  }}
                >
                  <Text style={{ fontSize: 26 }}>🔒</Text>
                  <Text className="mt-1 font-body text-sm font-bold" style={{ color: "#6B5B44" }}>
                    Private page
                  </Text>
                </View>
              ))}
              {onSpread.map((p) => (
                  <View
                    key={p.id}
                    style={{
                      position: "absolute",
                      left: `${((p.page - first) * 0.5 + p.x * 0.5) * 100}%`,
                      top: `${p.y * 100}%`,
                      marginLeft: -32,
                      marginTop: -32,
                      transform: [{ rotate: `${p.rot}deg` }],
                    }}
                  >
                    <ArtSticker id={p.id} size={64} />
                  </View>
                ))}
            </View>
            <View className="mt-3 flex-row items-center justify-between">
              <PageArrow dir="left" disabled={spread === 0} onPress={() => setSpread((x) => Math.max(0, x - 1))} />
              <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
                Pages {first + 1}–{first + 2} of {spreads * 2}
              </Text>
              <PageArrow dir="right" disabled={spread >= spreads - 1} onPress={() => setSpread((x) => Math.min(spreads - 1, x + 1))} />
            </View>
            {sent && (
              <Text className="mt-3 text-center font-body text-sm font-semibold" style={{ color: scene.ink }}>
                Note sent. {name} will find it in their sticker book.
              </Text>
            )}

            {/* Choose which of your own pages this friend can see. */}
            {mine && (
              <View className="mt-6 rounded-3xl px-4 py-4" style={{ backgroundColor: "rgba(255,250,242,0.85)" }}>
                <Text className="font-display text-lg font-medium" style={{ color: "#2E2416" }}>
                  Your pages {name ?? "they"} can see
                </Text>
                <Text className="mt-0.5 font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
                  {mine.custom ? `Set just for ${name ?? "this friend"}.` : "Following your public and private pages."} Tap a page to switch it.
                </Text>
                <View className="mt-3 flex-row flex-wrap" style={{ gap: 8 }}>
                  {Array.from({ length: mine.total }, (_, n) => {
                    const on = mine.visible.includes(n);
                    return (
                      <Pressable
                        key={n}
                        onPress={() => toggleMine(n)}
                        accessibilityRole="button"
                        accessibilityLabel={`Page ${n + 1}: ${on ? "visible" : "hidden"}`}
                        className="flex-row items-center rounded-full px-3 py-1.5 hover:opacity-80"
                        style={{ gap: 4, backgroundColor: on ? "rgba(142,92,184,0.14)" : "rgba(74,52,72,0.85)" }}
                      >
                        <Text style={{ fontSize: 11 }}>{on ? "👀" : "🔒"}</Text>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: on ? "#8E5CB8" : "#fff" }}>Page {n + 1}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                {mine.custom && (
                  <Pressable onPress={resetMine} className="mt-3 self-start">
                    <Text className="font-body text-xs font-bold" style={{ color: "#8E5CB8", textDecorationLine: "underline" }}>
                      Go back to my public and private pages
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            <Pressable onPress={() => setUnfriending(true)} accessibilityRole="button" className="mt-8 self-center px-3 py-2 hover:opacity-70">
              <Text className="font-body text-xs font-bold" style={{ color: scene.subInk, textDecorationLine: "underline" }}>
                Unfriend
              </Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      {unfriending && (
        <Popup
          title={`Unfriend ${name ?? "this friend"}?`}
          action="Unfriend"
          onAction={() => void unfriend()}
          secondary="Cancel"
          onSecondary={() => {
            setUnfriending(false);
            setError(null);
          }}
        >
          {error && <PopupText>{error}</PopupText>}
        </Popup>
      )}

      {writing && (
        <Popup
          art={<Envelope size={90} open />}
          title={isBday ? `Happy birthday, ${name}` : `A note for ${name}`}
          action="Send note"
          onAction={send}
          secondary="Cancel"
          onSecondary={() => setWriting(false)}
        >
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={isBday ? "Wishing you a lovely birthday" : "Thinking of you"}
            placeholderTextColor="#9A8B76"
            multiline
            maxLength={500}
            autoFocus
            className="w-full rounded-xl px-3 py-2 font-body text-base"
            style={[glassSurface, { minHeight: 90, minWidth: 280, backgroundColor: "#FFFFFF", color: "#2E2416", textAlignVertical: "top" }]}
          />
          {error && <PopupText>{error}</PopupText>}
        </Popup>
      )}
    </Scene>
  );
}

function PageArrow({ dir, disabled, onPress }: { dir: "left" | "right"; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={dir === "left" ? "Previous pages" : "Next pages"}
      hitSlop={8}
      style={{
        width: 52,
        height: 52,
        borderRadius: 26,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: disabled ? "rgba(255,255,255,0.35)" : "#8E5CB8",
      }}
    >
      <Text style={{ color: disabled ? "rgba(46,36,22,0.3)" : "#fff", fontSize: 26, fontWeight: "800", marginTop: -3 }}>
        {dir === "left" ? "‹" : "›"}
      </Text>
    </Pressable>
  );
}
