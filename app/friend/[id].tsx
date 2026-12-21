import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from "react-native";

import { Envelope } from "@/components/Envelope";
import { glassSurface } from "@/components/Glass";
import { Scene } from "@/components/Scene";
import { SvgXml } from "react-native-svg";

import { ArtSticker, artBox } from "@/components/ArtSticker";
import { isDecor } from "@/lib/decor";
import { registerNote } from "@/lib/noteStickers";
import { pagesForFriend, setPagesForFriend, visiblePages } from "@/lib/social";
import { backgroundArt } from "@/lib/book";
import { Popup, PopupText } from "@/components/StickerPopup";
import { currentScene } from "@/lib/scene";
import { blockUser, fetchFriendBook, friendStats, myFriends, removeFriend, reportUser, sendNote, type Stats, tag } from "@/lib/social";
import { PAGE_RATIO, type Placed, STICKER_FRAC } from "@/lib/stickerBook";
import { useAuthStore } from "@/store/useAuthStore";
import { lengthBucket, trackNoteSent } from "@/lib/analytics";
import { friendGrapes, type Grape } from "@/lib/grape";
import { WearingGrape } from "@/components/WearingGrape";

/**
 * A friend's sticker book page (read-only): how they've laid out their
 * stickers, not their full collection. The envelope leaves them a note,
 * which they'll find in their sticker book.
 */
export default function FriendPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const scene = currentScene();
  const { height: winH } = useWindowDimensions();

  const [name, setName] = useState<string | null>(null);
  const [isFriend, setIsFriend] = useState<boolean | null>(null);
  const [placed, setPlaced] = useState<Placed[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [grape, setGrape] = useState<Grape | null>(null);
  const [bgs, setBgs] = useState<string[]>(["grid"]);
  // Every spread of their book, not just the first (2026-12-09).
  const [spread, setSpread] = useState(0);
  // Phones show one page at a time, like your own book (2026-12-15).
  const [fside, setFside] = useState<0 | 1>(0);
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
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unfriending, setUnfriending] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [reported, setReported] = useState(false);
  const block = async () => {
    if (!id) return;
    if (await blockUser(id)) router.replace("/friends");
    else setError("That didn't work. Please try again.");
  };
  const report = async () => {
    if (!id) return;
    setError(null);
    if (await reportUser(id, name, code, reason)) {
      setReporting(false);
      setReason("");
      setReported(true);
    } else setError("That didn't send. Please try again.");
  };
  const unfriend = async () => {
    if (!user || !id) return;
    if (await removeFriend(user.id, id)) router.replace("/friends");
    else setError("That didn't work. Please try again.");
  };

  useEffect(() => {
    if (!user || !id) return;
    let cancelled = false;
    void pagesForFriend(user.id, id).then((m) => !cancelled && setMine(m));
    Promise.all([myFriends(), fetchFriendBook(id), friendStats(), friendGrapes()]).then(([fs, book, st, grapes]) => {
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
      setGrape(grapes.get(id) ?? null);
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

  // Same page shape and sticker sizes as the owner's book (2026-12-15).
  const ONEF = Platform.OS !== "web";
  const pageW = Math.max(120, Math.floor(Math.min(ONEF ? boxW : (boxW - 2) / 2, (winH * 0.7) / PAGE_RATIO)));
  const pageH = Math.round(pageW * PAGE_RATIO);
  const stickerPx = pageW * STICKER_FRAC;
  const maxPage = Math.max(3, ...(placed ?? []).map((p) => p.page));
  const spreads = Math.ceil((maxPage + 1) / 2);
  const bg = bgs[spread] ?? "grid";
  const first = spread * 2;
  const onSpread = (placed ?? [])
    .filter((p) => (ONEF ? p.page === first + fside : p.page === first || p.page === first + 1) && !hidden.includes(p.page))
    .sort((a, b) => Number(isDecor(b.id)) - Number(isDecor(a.id)));
  const shownPages = ONEF ? [first + fside] : [first, first + 1];
  const turn = (dir: 1 | -1) => {
    if (!ONEF) return setSpread((x) => Math.min(spreads - 1, Math.max(0, x + dir)));
    const n = first + fside + dir;
    if (n < 0 || n >= spreads * 2) return;
    setSpread(Math.floor(n / 2));
    setFside((n % 2) as 0 | 1);
  };

  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40, width: "100%", maxWidth: 760, alignSelf: "center" }}>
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
          {isFriend && (
            <Pressable
              onPress={() => router.push(`/stickers?give=${id}`)}
              accessibilityRole="button"
              accessibilityLabel={`Give ${name ?? "your friend"} a sticker`}
              className="ml-2 flex-row items-center gap-1.5 rounded-full px-3 py-1.5 hover:scale-105"
              style={{ backgroundColor: "rgba(255,255,255,0.75)" }}
            >
              <Text style={{ fontSize: 16 }}>🎁</Text>
              <Text className="font-body text-xs font-bold" style={{ color: "#2E2416" }}>
                Give a sticker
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
            <View className="mb-1 flex-row items-center" style={{ gap: 10 }}>
              {grape && <WearingGrape color={grape.color} sticker={grape.sticker} x={grape.x} y={grape.y} size={44} />}
              <Text className="font-display text-3xl font-medium" style={{ color: scene.ink }}>
                {name}'s sticker book
              </Text>
            </View>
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
            <View onLayout={(e) => setBoxW(e.nativeEvent.layout.width)} style={{ width: "100%" }}>
            {boxW > 0 && (
            <View
              style={{
                alignSelf: "center",
                width: ONEF ? pageW : pageW * 2 + 2,
                height: pageH,
                borderRadius: 18,
                backgroundColor: "#FFF9EE",
                borderWidth: 1,
                borderColor: "#EADFCC",
                overflow: "hidden",
                ...(Platform.OS === "web" && bg === "grid" ? ({ backgroundImage: "radial-gradient(#E9DDC8 1px, transparent 1.2px)", backgroundSize: "16px 16px" } as object) : {}),
              }}
            >
              {/* Their background, faded like in their book */}
              {backgroundArt(bg) && (
                <View pointerEvents="none" style={{ position: "absolute", top: 0, left: ONEF && fside ? -(pageW + 2) : 0, opacity: 0.5 }}>
                  <SvgXml xml={backgroundArt(bg)!.replace("<svg ", '<svg preserveAspectRatio="xMidYMid slice" ')} width={pageW * 2 + 2} height={pageH} />
                </View>
              )}
              {placed && onSpread.length === 0 && shownPages.some((n) => !hidden.includes(n)) && (
                <Text className="text-center font-body text-sm font-semibold" style={{ position: "absolute", top: "46%", left: 0, right: 0, color: "#9A8B76" }}>
                  {placed.length === 0 ? "No stickers on the page yet." : ONEF ? "Nothing on this page yet." : "Nothing on these pages yet."}
                </Text>
              )}
              {!ONEF && <View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: pageW, width: 2, backgroundColor: "#EADFCC" }} />}
              {onSpread.map((p) => {
                const box = artBox(p.id, stickerPx * (p.size ?? 1), p.w ?? 1);
                return (
                  <View
                    key={p.id}
                    style={{
                      position: "absolute",
                      left: (ONEF ? 0 : (p.page - first) * (pageW + 2)) + p.x * pageW - box.w / 2,
                      top: p.y * pageH - box.h / 2,
                      transform: [{ rotate: `${p.rot}deg` }],
                    }}
                  >
                    <ArtSticker id={p.id} size={Math.round(stickerPx * (p.size ?? 1))} wide={p.w} bare />
                  </View>
                );
              })}
              {shownPages.filter((n) => hidden.includes(n)).map((n) => (
                <View
                  key={`lock${n}`}
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: ONEF ? 0 : (n - first) * (pageW + 2),
                    width: pageW,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "rgba(255,249,238,0.96)",
                  }}
                >
                  <Text style={{ fontSize: 26 }}>🔒</Text>
                  <Text className="mt-1 font-body text-sm font-bold" style={{ color: "#6B5B44" }}>
                    Private page
                  </Text>
                </View>
              ))}
            </View>
            )}
            </View>
            <View className="mt-3 flex-row items-center justify-between">
              <PageArrow dir="left" disabled={first + (ONEF ? fside : 0) === 0} onPress={() => turn(-1)} />
              <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
                {ONEF ? `Page ${first + fside + 1} of ${spreads * 2}` : `Pages ${first + 1}–${first + 2} of ${spreads * 2}`}
              </Text>
              <PageArrow dir="right" disabled={ONEF ? first + fside >= spreads * 2 - 1 : spread >= spreads - 1} onPress={() => turn(1)} />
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

            <View className="mt-8 flex-row justify-center" style={{ gap: 18 }}>
              {([
                ["Unfriend", () => setUnfriending(true)],
                ["Block", () => setBlocking(true)],
                ["Report", () => setReporting(true)],
              ] as const).map(([label, onPress]) => (
                <Pressable key={label} onPress={onPress} accessibilityRole="button" className="px-3 py-2 hover:opacity-70">
                  <Text className="font-body text-xs font-bold" style={{ color: scene.subInk, textDecorationLine: "underline" }}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
            {reported && (
              <Text className="mt-2 text-center font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                Thanks. Your report was sent to Crystal. You can also block them.
              </Text>
            )}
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

      {blocking && (
        <Popup
          title={`Block ${name ?? "this person"}?`}
          action="Block"
          onAction={() => void block()}
          secondary="Cancel"
          onSecondary={() => {
            setBlocking(false);
            setError(null);
          }}
        >
          <PopupText>You'll stop being friends. They won't be able to find you, add you, or send you notes or stickers. They won't be told.</PopupText>
          {error && <PopupText>{error}</PopupText>}
        </Popup>
      )}

      {reporting && (
        <Popup
          title={`Report ${name ?? "this person"}`}
          action="Send report"
          onAction={() => void report()}
          secondary="Cancel"
          onSecondary={() => {
            setReporting(false);
            setError(null);
          }}
        >
          <PopupText>Tell us what happened. Crystal reads every report within a day.</PopupText>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="What did they send or do?"
            placeholderTextColor="#9A8B76"
            multiline
            maxLength={1000}
            className="w-full rounded-xl px-3 py-2 font-body text-base"
            style={[glassSurface, { minHeight: 90, minWidth: 280, backgroundColor: "#FFFFFF", color: "#2E2416", textAlignVertical: "top" }]}
          />
          {error && <PopupText>{error}</PopupText>}
        </Popup>
      )}

      {writing && (
        <Popup
          art={<Envelope size={90} open />}
          title={`A note for ${name}`}
          action="Send note"
          onAction={send}
          secondary="Cancel"
          onSecondary={() => setWriting(false)}
        >
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Thinking of you"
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
