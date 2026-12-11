import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { usePullRefresh, withPullRefresh } from "@/lib/pullRefresh";

import { FadeIn } from "@/components/FadeIn";
import { NewFriendPages } from "@/components/NewFriendPages";
import { glassSurface } from "@/components/Glass";
import { Scene } from "@/components/Scene";
import { currentScene } from "@/lib/scene";
import {
  acceptFriend,
  type Friend,
  friendStats,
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
import { myBirthday, setMyBirthday } from "@/lib/social";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
import { trackFriendAdded } from "@/lib/analytics";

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

  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [stats, setStats] = useState<Stats[]>([]);
  const [findable, setFindable] = useState(false);
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [board, setBoard] = useState<"total" | "streak">("total");
  const [bday, setBday] = useState<string | null>(null);
  const [editBday, setEditBday] = useState(false);
  const [bMonth, setBMonth] = useState(0);
  useEffect(() => {
    if (user) void myBirthday(user.id).then(setBday);
  }, [user]);

  const load = useCallback(async () => {
    if (!user) return;
    const [fs, st, d, all, mine] = await Promise.all([myFriends(), friendStats(), getDiscoverable(user.id), listPeople(), myCode(user.id)]);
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

  const names = new Map<string, string>([[user.id, "You"], ...accepted.map((f) => [f.id, f.name] as [string, string])]);
  const codes = new Map<string, string | null>(accepted.map((f) => [f.id, f.code] as [string, string | null]));
  const rows = stats
    .filter((s) => names.has(s.user_id))
    .sort((a, b) => (board === "total" ? b.total_checkins - a.total_checkins : b.longest_streak - a.longest_streak));

  const copy = async () => {
    await Clipboard.setStringAsync(inviteLink(user.id));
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
  const Row = ({ name, code, right, onPress }: { name: string; code?: string | null; right?: React.ReactNode; onPress?: () => void }) => (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className="mb-2 flex-row items-center justify-between rounded-2xl px-3 py-2.5 hover:opacity-90"
      style={{ backgroundColor: "rgba(255,255,255,0.6)" }}
    >
      <Text className="flex-1 font-body text-sm font-bold" style={{ color: "#2E2416" }} numberOfLines={1}>
        {name}
        {code ? (
          <Text className="font-body text-xs font-semibold" style={{ color: "#9A8B76" }}>
            {"  "}
            {tag(code)}
          </Text>
        ) : null}
      </Text>
      {right}
    </Pressable>
  );

  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView refreshControl={pull} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 56, width: "100%", maxWidth: 640, alignSelf: "center" }}>
        <Pressable onPress={() => router.push("/")} className="mb-6 self-start px-2 py-2 hover:opacity-70">
          <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
            ← Home
          </Text>
        </Pressable>
        <Text className="mb-5 font-display text-4xl font-medium tracking-tight" style={{ color: scene.ink }}>
          Friends
        </Text>

        {isGuest && (
          <Text className="mb-5 font-body text-sm" style={{ color: scene.subInk }}>
            Sign in so friends can find you and your progress stays with you.
          </Text>
        )}

        {friends === null ? (
          <ActivityIndicator color="#E97451" />
        ) : (
          <FadeIn delay={60}>
            {/* Your birthday (2026-12-11): friends get a nudge to send a note. */}
            {!isGuest && (
              <Card title="Your birthday">
                {bday && !editBday ? (
                  <View className="flex-row items-center justify-between">
                    <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                      🎂 {MONTHS[Number(bday.slice(0, 2)) - 1]} {Number(bday.slice(3))}
                    </Text>
                    <Btn quiet label="Change" onPress={() => setEditBday(true)} />
                  </View>
                ) : (
                  <>
                    <Text className="mb-2 font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                      Friends get a reminder to send you a note on the day. No year needed.
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                      {MONTHS.map((m, i) => (
                        <Pressable
                          key={m}
                          onPress={() => setBMonth(i + 1)}
                          className="rounded-full px-3 py-1.5"
                          style={{ backgroundColor: bMonth === i + 1 ? "#8E5CB8" : "rgba(255,255,255,0.7)" }}
                        >
                          <Text className="font-body text-xs font-bold" style={{ color: bMonth === i + 1 ? "#fff" : "#2E2416" }}>
                            {m.slice(0, 3)}
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                    {bMonth > 0 && (
                      <View className="mt-2 flex-row flex-wrap" style={{ gap: 5 }}>
                        {Array.from({ length: new Date(2024, bMonth, 0).getDate() }, (_, i) => i + 1).map((d) => (
                          <Pressable
                            key={d}
                            onPress={() => {
                              const md = `${String(bMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                              setBday(md);
                              setEditBday(false);
                              void setMyBirthday(user.id, md);
                            }}
                            className="items-center justify-center rounded-full"
                            style={{ width: 34, height: 34, backgroundColor: "rgba(255,255,255,0.7)" }}
                          >
                            <Text className="font-body text-xs font-bold" style={{ color: "#2E2416" }}>
                              {d}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    )}
                    {bday && (
                      <Pressable
                        onPress={() => {
                          setBday(null);
                          setEditBday(false);
                          void setMyBirthday(user.id, null);
                        }}
                        className="mt-2 self-start"
                      >
                        <Text className="font-body text-xs font-bold underline" style={{ color: scene.subInk }}>
                          Remove my birthday
                        </Text>
                      </Pressable>
                    )}
                  </>
                )}
              </Card>
            )}
            {incoming.length > 0 && (
              <Card title="Requests">
                <Text className="mb-2 font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                  Friends see your sticker book, except pages you mark 🔒 private. You can change it for each friend.
                </Text>
                {incoming.map((f) => (
                  <Row
                    key={f.id}
                    name={f.name}
                    code={f.code}
                    right={
                      <View className="flex-row gap-2">
                        <Btn label="Accept" onPress={() => {
                            trackFriendAdded();
                            void acceptFriend(user.id, f.id).then(load);
                          }} />
                        <Btn quiet label="Decline" onPress={() => removeFriend(user.id, f.id).then(load)} />
                      </View>
                    }
                  />
                ))}
              </Card>
            )}

            {/* Leaderboard */}
            {accepted.length > 0 && (
              <Card title="Leaderboard">
                <View className="mb-3 flex-row self-start rounded-full p-1" style={{ backgroundColor: "rgba(255,255,255,0.4)" }}>
                  {(["total", "streak"] as const).map((b) => (
                    <Pressable key={b} onPress={() => setBoard(b)} className="rounded-full px-3 py-1" style={{ backgroundColor: board === b ? "rgba(255,255,255,0.85)" : "transparent" }}>
                      <Text className="font-body text-xs font-bold" style={{ color: board === b ? "#2E2416" : scene.subInk }}>
                        {b === "total" ? "All-time check-ins" : "Longest streak"}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {rows.map((r, i) => (
                  <Row
                    key={r.user_id}
                    name={`${["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`}  ${names.get(r.user_id)}`}
                    code={codes.get(r.user_id)}
                    onPress={r.user_id === user.id ? undefined : () => router.push(`/friend/${r.user_id}`)}
                    right={
                      <Text className="font-display text-lg font-medium" style={{ color: "#2E2416" }}>
                        {board === "total" ? r.total_checkins : r.longest_streak}
                        <Text className="font-body text-xs" style={{ color: "#6B5B44" }}>
                          {board === "total" ? " check-ins" : " days"}
                        </Text>
                      </Text>
                    }
                  />
                ))}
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
                  onPress={() => router.push(`/friend/${f.id}`)}
                  right={
                    <Text className="font-body text-xs font-bold" style={{ color: "#6B5B44" }}>
                      Sticker book →
                    </Text>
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
                Send this link. When they open it and sign in, you'll be friends.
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
                        onPress={() =>
                          sendFriendRequest(p.id).then(() => {
                            setSent(new Set([...sent, p.id]));
                            void load();
                          })
                        }
                      />
                    )
                  }
                />
              ))}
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
      <NewFriendPages key={accepted.length} />
    </Scene>
  );
}

export default withPullRefresh(Friends);
