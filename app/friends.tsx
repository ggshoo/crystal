import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { usePullRefresh, withPullRefresh } from "@/lib/pullRefresh";

import { FadeIn } from "@/components/FadeIn";
import { NewFriendPages } from "@/components/NewFriendPages";
import { WearingGrape } from "@/components/WearingGrape";
import { friendGrapes, GRAPE_COLORS, type Grape } from "@/lib/grape";
import { stickerById } from "@/lib/book";
import { glassSurface } from "@/components/Glass";
import { Scene } from "@/components/Scene";
import { currentScene } from "@/lib/scene";
import {
  acceptFriend,
  type Friend,
  friendStats,
  friendNameChanges,
  friendRequestNotes,
  NOTE_WORDS,
  trimNote,
  type NameChange,
  liveStreak,
  blockUser,
  getDiscoverable,
  inviteLink,
  myFriends,
  removeFriend,
  listPeople,
  myCode,
  type Person,
  tag,
  sendFriendRequest,
  setDiscoverable,
  type Stats,
} from "@/lib/social";
import { useAuthStore } from "@/store/useAuthStore";
import { trackFriendAdded, trackLeaderboardTab } from "@/lib/analytics";
import { shareInvite } from "@/lib/share";

/**
 * Friends (2026-12-03): invite link, find people who opted in, requests,
 * a leaderboard (all-time check-ins / longest streak) and your friends.
 * Tap a friend to see their sticker book page and leave a note.
 */
function Friends() {
  const pull = usePullRefresh();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const scene = currentScene();
  const [grapes, setGrapes] = useState<Map<string, Grape>>(new Map());
  useEffect(() => {
    if (user) void friendGrapes().then(setGrapes);
  }, [user]);

  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [nameChanges, setNameChanges] = useState<NameChange[]>([]);
  // A short note with a friend request (migration 059).
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [notes, setNotes] = useState<Map<string, string>>(new Map());
  const [stats, setStats] = useState<Stats[]>([]);
  const [findable, setFindable] = useState(false);
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [board, setBoard] = useState<"streak" | "longest" | "total">("streak");

  const load = useCallback(async () => {
    // Guests don't see other people, so there is nothing to load for them.
    if (!user || !user.email) return;
    const [fs, st, d, all, mine, nc] = await Promise.all([myFriends(), friendStats(), getDiscoverable(user.id), listPeople(), myCode(user.id), friendNameChanges()]);
    setNameChanges(nc);
    void friendRequestNotes().then(setNotes);
    setCode(mine);
    setPeople(all);
    setFriends(fs);
    setStats(st);
    setFindable(d);
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);


  if (!user) return null;
  const isGuest = !user.email;
  const accepted = (friends ?? []).filter((f) => f.status === "accepted");
  const incoming = (friends ?? []).filter((f) => f.status === "pending" && f.incoming);
  const outgoing = (friends ?? []).filter((f) => f.status === "pending" && !f.incoming);
  const known = new Set((friends ?? []).map((f) => f.id));
  // Everyone on Crystal, filtered by the search box.
  const needle = q.trim().toLowerCase().replace(/^#/, "");
  const results = people.filter((p) => !needle || p.name.toLowerCase().includes(needle) || (p.code ?? "").toLowerCase() === needle);

  // IDs show next to every name, so a copied name can't pass as someone
  // else (2026-12-26). Recent name changes show as "was …" for 14 days.
  const changes = new Map(nameChanges.map((c) => [c.id, c]));

  const names = new Map<string, string>([[user.id, "You"], ...accepted.map((f) => [f.id, f.name] as [string, string])]);
  // Leaderboards (2026-12-15): current streak, longest streak ever, all check-ins.
  const score = (r: (typeof stats)[number]) =>
    board === "total" ? r.total_checkins : board === "longest" ? Math.max(r.longest_streak ?? 0, r.current_streak ?? 0) : liveStreak(r);
  const rows = stats.filter((s) => names.has(s.user_id)).sort((a, b) => score(b) - score(a));
  // A lost streak shows 0 (2026-12-17).
  const streakOf = new Map(stats.map((s) => [s.user_id, liveStreak(s)] as [string, number]));
  // The friend just ahead of you, for a gentle nudge (2026-12-15).
  const meAt = rows.findIndex((r) => r.user_id === user.id);
  const ahead = meAt > 0 ? rows[meAt - 1] : null;
  const gap = ahead ? score(ahead) - score(rows[meAt]) : 0;

  const grapeCaption = (g: Grape | null | undefined, fallback: string) => {
    if (!g) return fallback;
    const color = GRAPE_COLORS.find((c) => c.hex.toLowerCase() === (g.color ?? "").toLowerCase())?.name ?? "grape";
    const sticker = g.sticker ? stickerById(g.sticker)?.name ?? "a sticker" : "no sticker";
    return `${fallback} in ${color} sporting ${sticker}`;
  };

  const copy = async () => {
    await Clipboard.setStringAsync(inviteLink(user.id));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    if ((await shareInvite(user.id)) !== "copied") return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View className="mb-5 rounded-3xl px-4 py-4" style={glassSurface}>
      <Text className="mb-3 font-body text-[11px] font-bold uppercase tracking-widest" style={{ color: scene.subInk }}>
        {title}
      </Text>
      {children}
    </View>
  );
  const Btn = ({ label, onPress, quiet }: { label: string; onPress: () => void; quiet?: boolean }) => (
    <Pressable
      onPress={onPress}
      className="rounded-full px-4 py-2 hover:scale-105"
      style={{ backgroundColor: quiet ? "rgba(255,255,255,0.7)" : "#8E5CB8" }}
    >
      <Text className="font-body text-xs font-bold" style={{ color: quiet ? "#2E2416" : "#FFFFFF" }}>
        {label}
      </Text>
    </Pressable>
  );
  const Row = ({ name, code, was, right, onPress, grape }: { name: string; code?: string | null; was?: string; right?: React.ReactNode; onPress?: () => void; grape?: Grape | null }) => (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className="mb-2 flex-row items-center justify-between rounded-2xl px-3 py-2.5 hover:opacity-90"
      style={{ backgroundColor: "rgba(255,255,255,0.6)", gap: 10 }}
    >
      {grape !== undefined && <GrapeTip grape={grape} tip={grape ? grapeCaption(grape, name) : null} />}
      <View className="flex-1">
        <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }} numberOfLines={1}>
          {name}
          {code ? (
            <Text className="font-body text-xs font-semibold" style={{ color: "#9A8B76" }}>
              {"  "}
              {tag(code)}
            </Text>
          ) : null}
        </Text>
        {!!was && (
          <Text className="font-body text-[11px] font-semibold" style={{ color: "#B5443A" }} numberOfLines={1}>
            New name, was {was}
          </Text>
        )}
      </View>
      {right}
    </Pressable>
  );

  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView refreshControl={pull} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 56, width: "100%", maxWidth: 640, alignSelf: "center" }}>
        <Pressable onPress={() => router.push("/")} className="mb-6 self-start px-2 py-2 hover:opacity-70">
          <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
            ← Home
          </Text>
        </Pressable>
        <Text className="mb-5 font-display text-4xl font-medium tracking-tight" style={{ color: scene.ink }}>
          Friends
        </Text>

        {isGuest ? (
          <>
            <Text className="mb-4 font-body text-sm" style={{ color: scene.subInk }}>
              Sign in so friends can find you and your progress stays with you.
            </Text>
            <Btn label="Sign in" onPress={() => router.push("/sign-in")} />
          </>
        ) : friends === null ? (
          <ActivityIndicator color="#E97451" />
        ) : (
          <FadeIn delay={60}>
            {nameChanges.length > 0 && (
              <Card title="Name changes">
                {nameChanges.map((c) => (
                  <Text key={c.id} className="mb-1 font-body text-sm" style={{ color: "#2E2416" }}>
                    <Text style={{ fontWeight: "800" }}>{c.was}</Text> is now <Text style={{ fontWeight: "800" }}>{c.name}</Text>
                    <Text style={{ color: "#6B5B44" }}> · {new Date(c.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</Text>
                  </Text>
                ))}
                <Text className="mt-1 font-body text-[11px]" style={{ color: "#6B5B44" }}>
                  If that doesn't sound right, you can unfriend or block them from their page.
                </Text>
              </Card>
            )}

            {incoming.length > 0 && (
              <Card title="Requests">
                <Text className="mb-2 font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                  Friends see your sticker book, except pages you mark 🔒 private. You can change it for each friend.
                </Text>
                {incoming.map((f) => (
                  // Name on its own line, so three buttons never squeeze it out on a phone.
                  <View key={f.id} className="mb-2 rounded-2xl px-3 py-3" style={{ backgroundColor: "rgba(255,255,255,0.6)", gap: 10 }}>
                    <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }} numberOfLines={1}>
                      {f.name}
                      {f.code ? (
                        <Text className="font-body text-xs font-semibold" style={{ color: "#9A8B76" }}>
                          {"  "}
                          {tag(f.code)}
                        </Text>
                      ) : null}
                    </Text>
                    {notes.has(f.id) && (
                      <Text className="font-body text-sm italic" style={{ color: "#2E2416", marginTop: -6 }}>
                        “{notes.get(f.id)}”
                      </Text>
                    )}
                    {!!f.code && (
                      <Text className="font-body text-[11px]" style={{ color: "#6B5B44", marginTop: -6 }}>
                        Not sure it's them? Ask for their ID. Names can repeat, IDs can't.
                      </Text>
                    )}
                    <View className="flex-row flex-wrap gap-2">
                      <Btn label="Accept" onPress={() => {
                          trackFriendAdded();
                          void acceptFriend(user.id, f.id).then(load);
                        }} />
                      <Btn quiet label="Decline" onPress={() => removeFriend(user.id, f.id).then(load)} />
                      <Btn quiet label="Block" onPress={() => blockUser(f.id).then(load)} />
                    </View>
                  </View>
                ))}
              </Card>
            )}

            {/* Leaderboard */}
            {accepted.length > 0 && (
              <Card title="Showing up">
                {/* Equal thirds, so no tab runs past the pill on a phone (2026-12-21). */}
                <View className="mb-3 w-full flex-row rounded-full p-1" style={{ backgroundColor: "rgba(255,255,255,0.4)" }}>
                  {(["streak", "longest", "total"] as const).map((b) => (
                    <Pressable key={b} onPress={() => (trackLeaderboardTab(b), setBoard(b))} className="flex-1 items-center rounded-full px-1 py-1" style={{ backgroundColor: board === b ? "rgba(255,255,255,0.85)" : "transparent" }}>
                      <Text numberOfLines={1} maxFontSizeMultiplier={1.2} className="font-body text-xs font-bold" style={{ color: board === b ? "#2E2416" : scene.subInk }}>
                        {b === "total" ? "Check-ins" : b === "longest" ? "Longest" : "Streak"}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {rows.map((r, i) => (
                  <Row
                    key={r.user_id}
                    name={`${["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`}  ${names.get(r.user_id)}`}
                    grape={grapes.get(r.user_id) ?? null}
                    onPress={r.user_id === user.id ? undefined : () => router.push(`/friend/${r.user_id}`)}
                    right={
                      <Text className="font-display text-lg font-medium" style={{ color: "#2E2416" }}>
                        {score(r)}
                        <Text className="font-body text-xs" style={{ color: "#6B5B44" }}>
                          {board === "total" ? " check-ins" : " days"}
                        </Text>
                      </Text>
                    }
                  />
                ))}
                {ahead && gap > 0 && (
                  <Pressable
                    onPress={() => router.push(`/friend/${ahead.user_id}?note=1`)}
                    className="mt-3 rounded-2xl px-4 py-3 hover:opacity-80"
                    style={{ backgroundColor: "rgba(142,92,184,0.1)" }}
                  >
                    <Text className="font-body text-sm font-semibold" style={{ color: "#2E2416" }}>
                      {names.get(ahead.user_id)} is {gap} {board === "total" ? (gap === 1 ? "check-in" : "check-ins") : gap === 1 ? "day" : "days"} ahead.{" "}
                      <Text style={{ color: "#8E5CB8", fontWeight: "800" }}>Send a note →</Text>
                    </Text>
                  </Pressable>
                )}
              </Card>
            )}

            {/* Friends */}
            <Card title={`Your friends${accepted.length ? ` · ${accepted.length}` : ""}`}>
              {accepted.length === 0 && (
                <Text className="mb-2 font-body text-sm" style={{ color: scene.subInk }}>
                  No friends yet. Share your invite link or find someone below.
                </Text>
              )}
              {accepted.map((f) => (
                <Row
                  key={f.id}
                  name={f.name}
                  code={f.code}
                  was={changes.get(f.id)?.was}
                    grape={grapes.get(f.id) ?? null}
                  onPress={() => router.push(`/friend/${f.id}`)}
                  right={
                    // Current streak beside each friend (2026-12-16).
                    <View className="items-end">
                      <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                        {streakOf.get(f.id) ? `${streakOf.get(f.id)}-day streak` : "No streak"}
                      </Text>
                      <Text className="font-body text-xs font-bold" style={{ color: "#6B5B44" }}>
                        Sticker book →
                      </Text>
                    </View>
                  }
                />
              ))}
              {outgoing.map((f) => (
                <Row
                  key={f.id}
                  name={f.name}
                  code={f.code}
                  right={
                    <View className="flex-row items-center gap-2">
                      <Text className="font-body text-xs" style={{ color: "#6B5B44" }}>
                        Requested
                      </Text>
                      <Btn quiet label="Cancel" onPress={() => removeFriend(user.id, f.id).then(load)} />
                    </View>
                  }
                />
              ))}
            </Card>

            {/* Invite */}
            <Card title="Invite a friend">
              <Text className="mb-3 font-body text-sm" style={{ color: scene.ink }}>
                Send this link by text, email or any app. When they open it and sign in, you'll be friends.
              </Text>
              {code && (
                <Text selectable className="mb-3 font-body text-sm" style={{ color: scene.ink }}>
                  Your ID <Text className="font-bold">{tag(code)}</Text>
                </Text>
              )}
              <View className="flex-row items-center gap-2">
                <Text numberOfLines={1} selectable className="flex-1 rounded-xl px-3 py-2 font-body text-xs" style={{ backgroundColor: "rgba(255,255,255,0.75)", color: "#2E2416" }}>
                  {inviteLink(user.id)}
                </Text>
                <Btn label={copied ? "Copied ✓" : "Copy"} onPress={copy} />
                <Btn label="Share" onPress={share} />
              </View>
            </Card>

            {/* Find people */}
            <Card title={`Everyone on Crystal${people.length ? ` · ${people.length}` : ""}`}>
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder="Search by name or #ID"
                placeholderTextColor="#9A8B76"
                className="mb-3 rounded-xl px-3 py-2 font-body text-base"
                style={{ backgroundColor: "rgba(255,255,255,0.8)", color: "#2E2416" }}
              />
              {results.map((p) => (
                <Row
                  key={p.id}
                  name={p.name}
                  code={p.code}
                  right={
                    known.has(p.id) || sent.has(p.id) ? (
                      <Text className="font-body text-xs font-bold" style={{ color: "#6B5B44" }}>
                        {sent.has(p.id) ? "Requested" : "Added"}
                      </Text>
                    ) : (
                      <Btn
                        label="Add friend"
                        onPress={() => {
                          setNoteFor(p.id);
                          setNote("");
                        }}
                      />
                    )
                  }
                />
              ))}
              {noteFor && (
                <View className="mb-3 rounded-2xl p-3" style={{ backgroundColor: "rgba(255,255,255,0.9)" }}>
                  <Text className="mb-1 font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                    Add a note? (optional, {NOTE_WORDS} words max)
                  </Text>
                  <TextInput
                    value={note}
                    onChangeText={(t) => setNote(trimNote(t))}
                    placeholder="Hi! It's Becky from yoga"
                    placeholderTextColor="#9A8B76"
                    maxLength={60}
                    className="rounded-xl px-3 py-2 font-body text-sm"
                    style={{ backgroundColor: "#fff", borderWidth: 1.5, borderColor: "#E2D7C4", color: "#2E2416" }}
                  />
                  <View className="mt-2 flex-row" style={{ gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Btn
                        label="Send request"
                        onPress={() => {
                          const id = noteFor;
                          setNoteFor(null);
                          void sendFriendRequest(id, note).then(() => {
                            setSent(new Set([...sent, id]));
                            void load();
                          });
                        }}
                      />
                    </View>
                    <Pressable onPress={() => setNoteFor(null)} accessibilityRole="button" className="justify-center px-3">
                      <Text className="font-body text-sm font-bold" style={{ color: "#6B5B44" }}>Cancel</Text>
                    </Pressable>
                  </View>
                </View>
              )}
              {results.length === 0 && (
                <Text className="mb-2 font-body text-xs" style={{ color: scene.subInk }}>
                  {q.trim() ? "No one by that name." : "No one else here yet."}
                </Text>
              )}
              <View className="mt-2 flex-row items-center justify-between">
                <Text className="flex-1 font-body text-sm" style={{ color: scene.ink }}>
                  Show me in this list
                </Text>
                <Switch
                  value={findable}
                  onValueChange={(v) => {
                    setFindable(v);
                    void setDiscoverable(user.id, v);
                  }}
                  trackColor={{ true: "#8E5CB8", false: "rgba(0,0,0,0.2)" }}
                />
              </View>
            </Card>
          </FadeIn>
        )}
      </ScrollView>
      {/* New friend: which of your pages they can see (2026-12-11). */}
      {!isGuest && <NewFriendPages key={accepted.length} />}
    </Scene>
  );
}

export default withPullRefresh(Friends);

/**
 * A friend's grape. Hover it on the web, or tap it on a phone, to see what
 * it's wearing, e.g. "Audrey in rose sporting scarf" (2026-12-17).
 */
function GrapeTip({ grape, tip }: { grape: Grape | null; tip: string | null }) {
  const [show, setShow] = useState(false);
  return (
    <Pressable
      onHoverIn={() => setShow(true)}
      onHoverOut={() => setShow(false)}
      onPress={() => setShow((v) => !v)}
      disabled={!tip}
      accessibilityLabel={tip ?? undefined}
      style={{ marginVertical: -6, zIndex: show ? 20 : 0 }}
    >
      <WearingGrape color={grape?.color} sticker={grape?.sticker} x={grape?.x} y={grape?.y} size={34} />
      {show && !!tip && (
        <View
          pointerEvents="none"
          style={{ position: "absolute", left: 38, top: -6, zIndex: 20, backgroundColor: "#2E2416", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, minWidth: 140, maxWidth: 240 }}
        >
          <Text className="font-body text-xs font-semibold" style={{ color: "#FFF7EC" }}>
            {tip}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
