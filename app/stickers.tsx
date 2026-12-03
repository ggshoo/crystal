import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

import { Envelope } from "@/components/Envelope";
import { glassSurface } from "@/components/Glass";
import { Scene } from "@/components/Scene";
import { SHARE_STAR, Sticker } from "@/components/Sticker";
import {
  type Challenge,
  type Entry,
  fetchChallenges,
  fetchEntries,
  joinChallenge,
  type MailRequest,
  markCompleted,
  myMail,
  progress,
} from "@/lib/challenges";
import { fetchPage, markNotesRead, myFriends, type Note, notesForMe, pushPage } from "@/lib/social";
import { fetchAllEntries, HistoryEntry } from "@/lib/history";
import { currentScene } from "@/lib/scene";
import { introSeen, loadPage, markIntroSeen, type Placed, savePage } from "@/lib/stickerBook";
import { Popup, PopupText } from "@/components/StickerPopup";
import {
  ALL_FEELING_STICKERS,
  SPECIALS,
  type StickerKind,
  stickerName,
  stickerReason,
  stickerTimeline,
} from "@/lib/stickers";
import { useAuthStore } from "@/store/useAuthStore";

const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
const PLACED = 76; // sticker size on the page
const TRAY = 60; // sticker size in the tray
const SLOT = 84; // tray slot width (room for the reason)

type Drag = { kind: StickerKind; from: "tray" | "page" };

/**
 * Sticker book (2026-12-02): a paper page to decorate. Earned stickers wait
 * in the tray; drag them anywhere on the page, move them around, or drag
 * them back to the tray. Stickers still to come show frosted in the tray,
 * so there's always a reward ahead without spoiling it. The page layout is
 * saved on this device.
 */
export default function StickerBook() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const authInitialized = useAuthStore((s) => s.initialized);
  const scene = currentScene();
  const { width: winW, height: winH } = useWindowDimensions();

  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [chEntries, setChEntries] = useState<Entry[]>([]);
  const [mail, setMail] = useState<MailRequest[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [friendNames, setFriendNames] = useState<Map<string, string>>(new Map());
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  // First visit: explain the sticker book.
  const [showIntro, setShowIntro] = useState(false);
  useEffect(() => {
    if (!user) return;
    introSeen(user.id).then((seen) => setShowIntro(!seen));
  }, [user]);
  const closeIntro = () => {
    setShowIntro(false);
    if (user) void markIntroSeen(user.id);
  };

  // Where things are on screen, for dropping.
  const rootRef = useRef<View>(null);
  const pageRef = useRef<View>(null);
  const rootOrigin = useRef({ x: 0, y: 0 });
  const pageRect = useRef({ x: 0, y: 0, w: 1, h: 1 });
  const ghost = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

  useEffect(() => {
    if (!authInitialized || !user) return;
    let cancelled = false;
    Promise.all([
      fetchAllEntries(user.id),
      loadPage(user.id),
      fetchPage(user.id),
      fetchChallenges(),
      fetchEntries(user.id),
      myMail(user.id),
      notesForMe(user.id),
      myFriends(),
    ]).then(([r, local, remote, cs, es, m, ns, fs]) => {
      if (cancelled) return;
      setEntries(r);
      // The server copy wins (it's what friends see); fall back to this device.
      setPlaced(remote && remote.length ? remote : local);
      if ((!remote || !remote.length) && local.length) void pushPage(user.id, local);
      setChallenges(cs);
      setChEntries(es);
      setMail(m);
      setNotes(ns);
      setFriendNames(new Map(fs.map((f) => [f.id, f.name])));
      void markNotesRead(ns.filter((n) => !n.read_at).map((n) => n.id));
    });
    return () => {
      cancelled = true;
    };
  }, [authInitialized, user]);

  const when = useMemo(() => stickerTimeline(entries ?? []), [entries]);

  // Challenges: progress, and mark newly finished ones complete.
  const entryFor = (id: string) => chEntries.find((e) => e.challenge_id === id);
  const prog = new Map(challenges.map((c) => [c.id, progress(c, entryFor(c.id), entries ?? [])]));
  useEffect(() => {
    if (!user) return;
    const finished = challenges.filter((c) => {
      const e = entryFor(c.id);
      return e && !e.completed_at && prog.get(c.id)?.done;
    });
    if (!finished.length) return;
    Promise.all(finished.map((c) => markCompleted(user.id, c.id))).then(() =>
      fetchEntries(user.id).then(setChEntries)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenges, chEntries, entries, user]);
  const completedOn = (id: string) => {
    const d = entryFor(id)?.completed_at;
    return d ? new Date(d) : undefined;
  };
  const claimed = new Set(mail.map((m) => m.challenge_id));
  const physical = challenges.filter((c) => c.reward !== "digital");

  const join = async (c: Challenge) => {
    if (!user) return;
    if (await joinChallenge(user.id, c.id)) setChEntries(await fetchEntries(user.id));
  };

  // Every sticker in the collection, in tray order.
  const collection: {
    kind: StickerKind;
    earned?: Date;
    hint?: string;
    letter?: boolean;
    mail?: boolean;
    challenge?: Challenge;
  }[] = [
    ...ALL_FEELING_STICKERS.map((k) => ({ kind: k as StickerKind, earned: when.get(k) })),
    ...SPECIALS.map((s) => ({ kind: s.kind as StickerKind, earned: when.get(s.kind), hint: s.how })),
    ...challenges
      .filter((c) => c.reward === "digital")
      .map((c) => ({ kind: c.sticker as StickerKind, earned: completedOn(c.id), hint: c.title, challenge: c })),
    ...physical.map((c) => ({
      mail: true,
      kind: c.sticker as StickerKind,
      earned: claimed.has(c.id) ? completedOn(c.id) : undefined,
      letter: !!completedOn(c.id) && !claimed.has(c.id),
      hint: c.title,
      challenge: c,
    })),
  ];
  const have = collection.filter((c) => c.earned).length;
  const onPage = new Set(placed.map((p) => p.kind));

  const persist = (next: Placed[]) => {
    setPlaced(next);
    if (user) {
      void savePage(user.id, next);
      void pushPage(user.id, next);
    }
  };

  const measure = () => {
    rootRef.current?.measureInWindow((x, y) => (rootOrigin.current = { x, y }));
    pageRef.current?.measureInWindow((x, y, w, h) => (pageRect.current = { x, y, w, h }));
  };

  const startDrag = (d: Drag, pageX: number, pageY: number) => {
    measure();
    ghost.setValue({ x: pageX - rootOrigin.current.x - PLACED / 2, y: pageY - rootOrigin.current.y - PLACED / 2 });
    setDrag(d);
    setInfo(null);
  };
  const moveDrag = (pageX: number, pageY: number) => {
    ghost.setValue({ x: pageX - rootOrigin.current.x - PLACED / 2, y: pageY - rootOrigin.current.y - PLACED / 2 });
  };
  const endDrag = (d: Drag, pageX: number, pageY: number) => {
    const r = pageRect.current;
    const inside = pageX >= r.x && pageX <= r.x + r.w && pageY >= r.y && pageY <= r.y + r.h;
    const rest = placed.filter((p) => p.kind !== d.kind);
    if (inside) {
      const x = Math.min(1, Math.max(0, (pageX - r.x) / r.w));
      const y = Math.min(1, Math.max(0, (pageY - r.y) / r.h));
      const old = placed.find((p) => p.kind === d.kind);
      persist([...rest, { kind: d.kind, x, y, rot: old?.rot ?? Math.round(Math.random() * 16 - 8) }]);
    } else if (d.from === "page") {
      persist(rest); // dragged off the page: back to the tray
    }
    setDrag(null);
  };

  const renderItem = (c: (typeof collection)[number]) => {
                    if (c.letter) {
                      return (
                        <Pressable key={c.kind} onPress={() => router.push(`/mail?c=${c.challenge?.id ?? ""}`)} className="items-center hover:scale-105" style={{ width: SLOT }}>
                          <View style={{ height: TRAY, justifyContent: "center" }}>
                            <Envelope size={TRAY - 4} />
                          </View>
                          <Text className="font-body text-[10px] font-bold" style={{ color: scene.ink }}>
                            Open me
                          </Text>
                        </Pressable>
                      );
                    }
                    if (!c.earned) {
                      return (
                        <Pressable
                          key={c.kind}
                          onPress={() => setInfo(c.challenge ? `★ ${c.challenge.title}: ${c.challenge.description}` : howToEarn(c.kind))}
                          onHoverIn={() => setInfo(c.challenge ? `★ ${c.challenge.title}: ${c.challenge.description}` : howToEarn(c.kind))}
                          className="items-center"
                          style={{ width: SLOT }}
                        >
                          <Sticker kind={c.kind} size={TRAY} mystery />
                          {/* the reward: what earns it */}
                          <Text className="mt-0.5 text-center font-body text-[10px] font-bold leading-tight" style={{ color: scene.ink, opacity: 0.75 }}>
                            {c.challenge ? c.challenge.title : stickerReason(c.kind)}
                          </Text>
                          <Text className="text-center font-body text-[10px]" style={{ color: scene.subInk }}>
                            not yet
                          </Text>
                        </Pressable>
                      );
                    }
                    const used = onPage.has(c.kind);
                    return (
                      <View key={c.kind} className="items-center" style={{ width: SLOT }}>
                        {used ? (
                          <Pressable onPress={() => setInfo(`${infoFor(c.kind, when)} · on your page`)} style={{ width: TRAY, height: TRAY, alignItems: "center", justifyContent: "center" }}>
                            {/* placed: an empty sticker outline with a check */}
                            <View style={{ width: TRAY - 8, height: TRAY - 8, borderRadius: TRAY, borderWidth: 2, borderColor: "rgba(255,255,255,0.75)", backgroundColor: "rgba(255,255,255,0.35)", alignItems: "center", justifyContent: "center" }}>
                              <Text className="font-body text-lg font-bold" style={{ color: "rgba(74,52,72,0.55)" }}>✓</Text>
                            </View>
                          </Pressable>
                        ) : (
                          <Draggable
                            drag={{ kind: c.kind, from: "tray" }}
                            hidden={drag?.kind === c.kind}
                            onStart={startDrag}
                            onMove={moveDrag}
                            onEnd={endDrag}
                            onTap={() => setInfo(infoFor(c.kind, when))}
                          >
                            <Sticker kind={c.kind} size={TRAY} />
                          </Draggable>
                        )}
                        {/* why it was earned, then when */}
                        <Text className="mt-0.5 text-center font-body text-[10px] font-bold leading-tight" style={{ color: scene.ink }}>
                          {c.challenge ? c.challenge.title : stickerReason(c.kind)}
                        </Text>
                        <Text className="text-center font-body text-[10px]" style={{ color: scene.subInk }}>
                          {fmt(c.earned)}
                        </Text>
                      </View>
                    );
                  };

  const pageH = Math.max(320, Math.min(520, winH - 380));

  return (
    <Scene edges={["top", "bottom"]}>
      <View ref={rootRef} className="flex-1" onLayout={measure}>
        <ScrollView
          scrollEnabled={!drag}
          className="flex-1"
          onScroll={measure}
          scrollEventThrottle={64}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40, width: "100%", maxWidth: 760, alignSelf: "center" }}
        >
          <View className="mb-4 flex-row items-center justify-between">
            <Pressable onPress={() => router.push("/")} className="px-2 py-2 hover:opacity-70">
              <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
                ← Home
              </Text>
            </Pressable>
            {entries && (
              <Text className="font-body text-sm font-semibold" style={{ color: scene.subInk }}>
                {have} of {collection.length} stickers
              </Text>
            )}
          </View>

          {entries === null ? (
            <View className="items-center py-10">
              <ActivityIndicator color="#E97451" />
            </View>
          ) : (
            <>
              {/* The book page */}
              <View
                ref={pageRef}
                onLayout={measure}
                style={{
                  height: pageH,
                  borderRadius: 18,
                  backgroundColor: "#FFF9EE",
                  borderWidth: 1,
                  borderColor: "#EADFCC",
                  overflow: "hidden",
                  shadowColor: "#3C1E32",
                  shadowOpacity: 0.18,
                  shadowRadius: 20,
                  shadowOffset: { width: 0, height: 12 },
                }}
              >
                {/* paper: faint dots and a spine */}
                <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, ...(Platform.OS === "web" ? ({ backgroundImage: "radial-gradient(#E9DDC8 1px, transparent 1.2px)", backgroundSize: "22px 22px" } as object) : {}) }} />
                {winW >= 640 && (
                  <View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: "50%", width: 2, backgroundColor: "#EADFCC" }} />
                )}
                <Text
                  pointerEvents="none"
                  className="font-display text-2xl font-medium"
                  style={{ position: "absolute", top: 16, left: 20, color: "#6B5B44", opacity: 0.8 }}
                >
                  My sticker book
                </Text>
                {placed.length === 0 && (
                  <Text
                    pointerEvents="none"
                    className="text-center font-body text-sm font-semibold"
                    style={{ position: "absolute", top: "46%", left: 0, right: 0, color: "#9A8B76" }}
                  >
                    {have ? "Drag a sticker here" : "Check in to earn your first sticker"}
                  </Text>
                )}
                {placed.map((p) => (
                  <Draggable
                    key={p.kind}
                    drag={{ kind: p.kind, from: "page" }}
                    hidden={drag?.kind === p.kind}
                    onStart={startDrag}
                    onMove={moveDrag}
                    onEnd={endDrag}
                    onTap={() => setInfo(infoFor(p.kind, when))}
                    style={{
                      position: "absolute",
                      left: `${p.x * 100}%`,
                      top: `${p.y * 100}%`,
                      marginLeft: -PLACED / 2,
                      marginTop: -PLACED / 2,
                      transform: [{ rotate: `${p.rot}deg` }],
                    }}
                  >
                    <Sticker kind={p.kind} size={PLACED} cutout />
                  </Draggable>
                ))}
              </View>

              <Text className="mb-2 mt-3 min-h-[18px] text-center font-body text-xs font-semibold" style={{ color: scene.ink }}>
                {info ?? (have ? "Drag stickers onto the page. Drag one off to put it back." : "")}
              </Text>

              {/* Notes from friends */}
              {notes.length > 0 && (
                <View className="mb-5 rounded-3xl px-4 py-4" style={glassSurface}>
                  <Text className="mb-2 font-body text-[11px] font-bold uppercase tracking-widest" style={{ color: scene.subInk }}>
                    ✉ Notes from friends
                  </Text>
                  {notes.slice(0, 6).map((n) => (
                    <View key={n.id} className="mb-2 rounded-2xl px-3 py-2" style={{ backgroundColor: "rgba(255,249,238,0.9)" }}>
                      <Text className="font-body text-sm" style={{ color: "#2E2416" }}>
                        {n.body}
                      </Text>
                      <Text className="mt-0.5 font-body text-[11px] font-semibold" style={{ color: "#6B5B44" }}>
                        {!n.read_at ? "● " : ""}
                        {friendNames.get(n.from_user) ?? "A friend"} ·{" "}
                        {new Date(n.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Your stickers: feelings and specials */}
              <View className="rounded-3xl px-4 py-4" style={glassSurface}>
                <Text className="mb-3 font-body text-[11px] font-bold uppercase tracking-widest" style={{ color: scene.subInk }}>
                  Your stickers
                </Text>
                <View className="flex-row flex-wrap gap-3">
                  {collection.filter((c) => !c.mail).map(renderItem)}
                </View>
              </View>

              {/* Divider, then the special mailed stickers in their own section */}
              <View className="my-5 flex-row items-center gap-3">
                <View style={{ flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.45)" }} />
                <Text className="font-body text-[11px] font-bold uppercase tracking-widest" style={{ color: "#FFD23F" }}>
                  ★ Special
                </Text>
                <View style={{ flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.45)" }} />
              </View>

              <View
                className="rounded-3xl px-4 py-4"
                style={[glassSurface, { borderColor: "rgba(255,210,63,0.75)", borderWidth: 1.5 }]}
              >
                <Text className="font-body text-[11px] font-bold uppercase tracking-widest" style={{ color: scene.ink }}>
                  Physical stickers ★
                </Text>
                <Text className="mb-3 mt-1 font-body text-xs leading-relaxed" style={{ color: scene.subInk }}>
                  Real stickers we mail out, earned only through challenges.{" "}
                  <Text style={{ color: "#FFD23F", fontWeight: "700" }}>Yellow ★</Text> are mailed to you.{" "}
                  <Text style={{ color: SHARE_STAR, fontWeight: "700" }}>Pink ★</Text> go to someone you choose, with a note.
                </Text>
                <View className="flex-row flex-wrap gap-3">
                  {collection.filter((c) => c.mail).map(renderItem)}
                </View>

                {/* Challenges: join, track, claim */}
                {challenges.length > 0 && (
                  <View className="mt-5">
                    <Text className="mb-2 font-body text-[11px] font-bold uppercase tracking-widest" style={{ color: scene.subInk }}>
                      Challenges
                    </Text>
                    {challenges.map((c) => {
                      const e = entryFor(c.id);
                      const p = prog.get(c.id)!;
                      const done = !!e?.completed_at || (!!e && p.done);
                      return (
                        <View
                          key={c.id}
                          className="mb-2 flex-row items-center gap-3 rounded-2xl px-3 py-3"
                          style={{ backgroundColor: "rgba(255,255,255,0.6)" }}
                        >
                          <Sticker kind={c.sticker as StickerKind} size={44} mystery={!done} />
                          <View className="flex-1">
                            <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
                              {c.title}{" "}
                              <Text style={{ color: c.reward === "shareable" ? SHARE_STAR : c.reward === "physical" ? "#D9A400" : "#6B5B44" }}>
                                {c.reward === "digital" ? "· digital" : "★"}
                              </Text>
                            </Text>
                            <Text className="font-body text-xs" style={{ color: "#6B5B44" }}>
                              {c.description}
                            </Text>
                            {e && !done && (
                              <View className="mt-1.5 h-2 overflow-hidden rounded-full" style={{ backgroundColor: "rgba(46,36,22,0.1)" }}>
                                <View style={{ width: `${(p.value / c.goal) * 100}%`, height: "100%", backgroundColor: "#8E5CB8", borderRadius: 99 }} />
                              </View>
                            )}
                            {e && !done && (
                              <Text className="mt-0.5 font-body text-[11px] font-semibold" style={{ color: "#6B5B44" }}>
                                {p.value} of {c.goal} days
                              </Text>
                            )}
                          </View>
                          {!e ? (
                            <Pressable onPress={() => join(c)} className="rounded-full px-4 py-2 hover:scale-105" style={{ backgroundColor: "#8E5CB8" }}>
                              <Text className="font-body text-xs font-bold text-white">Join</Text>
                            </Pressable>
                          ) : done && c.reward !== "digital" && !claimed.has(c.id) ? (
                            <Pressable onPress={() => router.push(`/mail?c=${c.id}`)} className="rounded-full px-4 py-2 hover:scale-105" style={{ backgroundColor: "#E8826F" }}>
                              <Text className="font-body text-xs font-bold text-white">Claim</Text>
                            </Pressable>
                          ) : done ? (
                            <Text className="font-body text-xs font-bold" style={{ color: "#3E7D3A" }}>
                              {claimed.has(c.id) ? "Mailing ✓" : "Done ✓"}
                            </Text>
                          ) : (
                            <Text className="font-body text-xs font-bold" style={{ color: "#6B5B44" }}>
                              Joined
                            </Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            </>
          )}
        </ScrollView>

        {showIntro && entries && (
          <Popup
            art={
              <>
                <View style={{ transform: [{ rotate: "-10deg" }] }}><Sticker kind="happy" size={64} /></View>
                <View style={{ marginHorizontal: -6, zIndex: 1 }}><Sticker kind="first" size={84} /></View>
                <View style={{ transform: [{ rotate: "10deg" }] }}><Sticker kind="mail-cat" size={64} /></View>
              </>
            }
            title="Your sticker book"
            action="Start decorating"
            onAction={closeIntro}
          >
            <PopupText>Every check-in earns a sticker for the feeling you named. Drag them anywhere on the page.</PopupText>
            <PopupText>Frosted stickers are still to come. Hover or tap one to see how to earn it.</PopupText>
            <PopupText>★ Check in 7 days in a row and a real sticker gets mailed to you.</PopupText>
          </Popup>
        )}

        {/* The sticker being dragged follows the pointer */}
        {drag && (
          <Animated.View
            pointerEvents="none"
            style={{ position: "absolute", left: 0, top: 0, transform: [...ghost.getTranslateTransform(), { rotate: "-6deg" }, { scale: 1.08 }] }}
          >
            <Sticker kind={drag.kind} size={PLACED} cutout />
          </Animated.View>
        )}
      </View>
    </Scene>
  );
}

function howToEarn(kind: StickerKind): string {
  const r = stickerReason(kind);
  if (kind.startsWith("mail-")) return `★ Check in ${r} to get this one in the mail`;
  if (kind === "first" || kind.startsWith("streak")) return `Earned with: ${r}`;
  if (kind === "checkin") return "Earned with a check-in where you skip naming a feeling";
  return `Check in feeling ${r.toLowerCase()} to earn this one`;
}

function infoFor(kind: StickerKind, when: Map<StickerKind, Date>): string {
  const d = when.get(kind);
  return `${stickerName(kind)} · ${stickerReason(kind)}${d ? ` · ${fmt(d)}` : ""}`;
}

/** Something you can press and drag; a tap without moving counts as a tap. */
function Draggable({
  drag,
  hidden,
  onStart,
  onMove,
  onEnd,
  onTap,
  style,
  children,
}: {
  drag: Drag;
  hidden?: boolean;
  onStart: (d: Drag, x: number, y: number) => void;
  onMove: (x: number, y: number) => void;
  onEnd: (d: Drag, x: number, y: number) => void;
  onTap?: () => void;
  style?: object;
  children: React.ReactNode;
}) {
  const moved = useRef(false);
  // Keep the latest callbacks without rebuilding the responder.
  const cb = useRef({ onStart, onMove, onEnd, onTap, drag });
  cb.current = { onStart, onMove, onEnd, onTap, drag };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          moved.current = false;
        },
        onPanResponderMove: (_e, g) => {
          if (!moved.current && Math.hypot(g.dx, g.dy) > 4) {
            moved.current = true;
            cb.current.onStart(cb.current.drag, g.moveX, g.moveY);
          }
          if (moved.current) cb.current.onMove(g.moveX, g.moveY);
        },
        onPanResponderRelease: (_e, g) => {
          if (moved.current) cb.current.onEnd(cb.current.drag, g.moveX, g.moveY);
          else cb.current.onTap?.();
        },
        onPanResponderTerminate: (_e, g) => {
          if (moved.current) cb.current.onEnd(cb.current.drag, g.moveX, g.moveY);
        },
      }),
    []
  );

  return (
    <View
      {...responder.panHandlers}
      style={[style, { opacity: hidden ? 0 : 1 }, Platform.OS === "web" ? ({ cursor: "grab", touchAction: "none", userSelect: "none" } as object) : null]}
    >
      {children}
    </View>
  );
}

/** If anything on this page throws, show a calm message instead of a blank page. */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  return (
    <Scene edges={["top", "bottom"]}>
      <View className="flex-1 items-center justify-center px-6">
        <Text className="mb-2 font-body text-base font-bold" style={{ color: currentScene().ink }}>
          The sticker book couldn't open.
        </Text>
        <Text selectable className="mb-6 text-center font-body text-xs" style={{ color: currentScene().subInk }}>
          {error.message}
        </Text>
        <Pressable onPress={() => void retry()} className="rounded-full px-5 py-2" style={{ backgroundColor: "rgba(255,255,255,0.7)" }}>
          <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
            Try again
          </Text>
        </Pressable>
      </View>
    </Scene>
  );
}
