import { useFocusEffect, useRouter } from "expo-router";
import { PHONE_LAYOUT } from "@/lib/phoneLayout";
import { ChallengeRow } from "@/components/ChallengeRow";
import { Circle, Path, Svg } from "react-native-svg";
import { SeedIcon } from "@/components/SeedIcon";
import { SaverCard } from "@/components/StreakSavers";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Dimensions, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { usePullRefresh, withPullRefresh } from "@/lib/pullRefresh";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FadeIn } from "@/components/FadeIn";
import { NewFriendPages } from "@/components/NewFriendPages";
import { GlassButton, GlassCard } from "@/components/Glass";
import { StickerWonCard } from "@/components/StickerWonCard";
import { Sticker } from "@/components/Sticker";
import { type Challenge, finishChallenges, myMail, progress } from "@/lib/challenges";
import { RAIN_EVERY, RAIN_MAX, SEED_EVERY, SEED_MAX, streakCare } from "@/lib/streakCare";
import { loadSeen, saveSeen } from "@/lib/stickerBook";
import { stickerStats } from "@/lib/stickers";
import { ArtSticker } from "@/components/ArtSticker";
import { dailyChoices, dailyFor, dailyRewardMode, earnedMilestones, stickerById } from "@/lib/book";
import { Popup, PopupText } from "@/components/StickerPopup";
import { GrapeNewsCard } from "@/components/GrapeNewsCard";
import { GettingStarted } from "@/components/GettingStarted";
import { SaveAccountCard } from "@/components/SaveAccountCard";
import { PartyHomeCard } from "@/components/party/PartyHomeCard";
import { WearingGrape } from "@/components/WearingGrape";
import { GrapeCompanion } from "@/components/GrapeCompanion";
import { Scene } from "@/components/Scene";
import { CountBadge, FriendsIcon, MailboxIcon, StickerBookIcon, WineGlassIcon } from "@/components/NavIcons";
import { aliveUntil, type Friend, giftsForMe, mailSeenAt, myFriends, notesForMe, openedGifts, openGift, publishStats, takePendingInvite } from "@/lib/social";
import { type Gift, giftWaiting, setOpenedGifts } from "@/lib/gifts";
import { haptic } from "@/lib/haptics";

import { loadSettings } from "@/lib/stickerBook";

import { currentScene } from "@/lib/scene";
import {
  type HomeSlotKind,
  trackCheckinResumed,
  trackCheckinStarted,
  trackHomeSlotSeen,
  trackHomeSlotTapped,
  trackRrDayEarned,
  trackSeedEarned,
  trackStreakCareOpened,
  trackStreakSaved,
  trackStreakSnapshot,
} from "@/lib/analytics";
import { loadResume, type Resume, STEP_NAMES } from "@/lib/checkinResume";
import {
  computeJournalStreak,
  computeStreak,
  fetchAllEntries,
  HistoryEntry,
} from "@/lib/history";
import { GRAPE_UNLOCK_STREAK } from "@/lib/inventory";
import { useEquippedSlugs, useInventoryStore } from "@/store/useInventoryStore";
import { supabase } from "@/lib/supabase";
import { timeOfDay } from "@/lib/copy";
import { useReflectionStore } from "@/store/useReflectionStore";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * Home screen.
 *
 * Grape sits ABOVE the title, centered. First-time users see the crystal
 * wordmark; returning users see "Hello." with the streak small in the corner.
 *
 * Top corners hold navigation (history left, account right).
 */
function Home() {
  const pull = usePullRefresh();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const authInitialized = useAuthStore((s) => s.initialized);

  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  // Your grape's look (2026-12-16): shown on the account button once set.
  const [grapeLook, setGrapeLook] = useState<{ color: string | null; sticker: string | null; x?: number; y?: number } | null>(null);
  const [loading, setLoading] = useState(true);

  const scene = currentScene();

  // Inventory: hydrate on load, reconcile when streak changes (so a new hat
  // appears the moment the user crosses day 5).
  const hydrateInventory = useInventoryStore((s) => s.hydrate);
  const reconcileInventory = useInventoryStore((s) => s.reconcile);
  const inventoryById = useInventoryStore((s) => s.byId);
  const equippedSlugs = useEquippedSlugs();
  const hasOwnedItems = Object.keys(inventoryById).length > 0;

  // Home stays mounted under the check-in screens, so reload the entries
  // every time it comes back into view. Otherwise the streak shown after a
  // check-in is the stale one from before it (often 0).
  const [refreshTick, setRefreshTick] = useState(0);
  const [claimable, setClaimable] = useState<Challenge | null>(null);
  const [mailGoal, setMailGoal] = useState<{ id: string; kind: string; value: number; goal: number } | null>(null);
  const [careOpen, setCareOpen] = useState(false);
  // Christmas package (2026-12-15): waiting gift, and the open/reveal popup.
  const [gift, setGift] = useState<Gift | null>(null);
  const [giftStage, setGiftStage] = useState<"closed" | "box" | "seed">("closed");
  const [stickerGift, setStickerGift] = useState<{ id: string; from: string; note: boolean; count: number } | null>(null);
  const [unreadNotes, setUnreadNotes] = useState(0);
  // Friend requests waiting for me (2026-12-10).
  const [requests, setRequests] = useState<Friend[]>([]);
  const [bookSettings, setBookSettings] = useState<{ earned: string[]; done: string[] } | null>(null);
  useEffect(() => {
    if (user) void loadSettings(user.id).then((st) => setBookSettings({ earned: st.earned, done: st.done }));
  }, [user]);
  // Stickers already announced; null until loaded.
  const [seen, setSeen] = useState<Set<string> | null>(null);
  useFocusEffect(
    useCallback(() => {
      setRefreshTick((t) => t + 1);
    }, [])
  );

  useEffect(() => {
    if (!authInitialized) return;
    if (!user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const [all, profileRes, gifts] = await Promise.all([
        fetchAllEntries(user.id),
        supabase
          .from("profiles")
          .select("display_name, grape_color, grape_sticker, grape_x, grape_y")
          .eq("id", user.id)
          .single(),
        openedGifts(user.id).catch(() => ({}) as Record<string, string>),
      ]);
      // Gift seeds count toward every streak from here on.
      setOpenedGifts(gifts);
      if (!cancelled) setGift(giftWaiting(gifts));
      const [seenSet, { challenges: cs, entries: es }, mail, notes, friendList, mailSeen, gotGifts] = await Promise.all([
        loadSeen(user.id),
        finishChallenges(user.id, all),
        myMail(user.id),
        notesForMe(user.id),
        myFriends(),
        mailSeenAt(user.id),
        giftsForMe(user.id),
      ]);
      // Rewards ready to claim: finished challenges with a physical sticker
      // that hasn't been mailed yet.
      const claimed = new Set(mail.map((m) => m.challenge_id));
      const ready = cs.find(
        (c) => c.reward !== "digital" && es.some((e) => e.challenge_id === c.id && e.completed_at) && !claimed.has(c.id)
      );
      // Time zone, so reminder emails arrive in your afternoon (2026-12-15).
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz) void supabase.from("profiles").update({ tz }).eq("id", user.id).then(() => {});
      } catch {}
      // Share stats with friends for the leaderboard.
      const st = stickerStats(all);
      void publishStats(user.id, {
        total_checkins: st.total,
        // Saved seeds and R&R days can make today's streak longer than the
        // raw longest run, so the longest is never less than the current.
        longest_streak: Math.max(st.longestRun, computeStreak(all)),
        current_streak: computeStreak(all),
        // So friends see 0 once this streak is lost, even if I don't open the app.
        streak_alive_until: all.length ? aliveUntil(new Date(Math.max(...all.map((e) => new Date(e.occurred_at).getTime()))), streakCare(all).seeds) : null,
      });
      // An invite link opened before signing in: finish it now.
      const invite = await takePendingInvite();
      if (invite && !cancelled) router.push(invite as never);
      // A real-sticker challenge in progress, for the home slot (2026-12-15).
      const going = cs.find((c) => c.reward !== "digital" && es.some((e) => e.challenge_id === c.id && !e.completed_at));
      if (going && !cancelled) {
        const p = progress(going, es.find((e) => e.challenge_id === going.id), all);
        setMailGoal({ id: going.id, kind: going.kind, value: p.value, goal: going.goal });
      } else if (!cancelled) setMailGoal(null);
      if (!cancelled) {
        setClaimable(ready ?? null);
        // "You got mail" shows for notes that came after the mailbox was
        // last opened (2026-12-10).
        setUnreadNotes(notes.filter((n) => !n.read_at && new Date(n.created_at).getTime() > mailSeen).length);
        // A wrapped sticker from a friend (2026-12-16).
        const waiting = gotGifts.filter((g) => !g.opened_at);
        const wrapped = waiting[0];
        setStickerGift(
          wrapped
            ? { id: wrapped.id, from: friendList.find((f) => f.id === wrapped.from_user)?.name ?? "A friend", note: !!wrapped.note, count: waiting.length }
            : null
        );
        setRequests(friendList.filter((f) => f.status === "pending" && f.incoming));
        let seenNow = seenSet ?? new Set<string>();
        if (![...seenNow].some((k) => k.startsWith("ms:") || k === "ms-migrated")) {
          // First visit since the new sticker book: don't re-announce old milestones.
          seenNow = new Set([...seenNow, "ms-migrated", ...earnedMilestones(all).map((m) => m.id)]);
          void saveSeen(user.id, [...seenNow]);
        }
        setSeen(seenNow);
        setEntries(all);
        setDisplayName(profileRes.data?.display_name ?? null);
        {
          const g = profileRes.data as { grape_color?: string | null; grape_sticker?: string | null; grape_x?: number | null; grape_y?: number | null } | null;
          setGrapeLook(g?.grape_color || g?.grape_sticker ? { color: g.grape_color ?? null, sticker: g.grape_sticker ?? null, x: g.grape_x ?? undefined, y: g.grape_y ?? undefined } : null);
        }
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authInitialized, user, refreshTick]);

  // D-001 resolved: lenient streak. Home shows "N days in a row" based on any
  // day with a completed check-in, so history and streak count don't diverge
  // confusingly. The stricter journal-content streak is still available and
  // is what powers the north star measurement (see lib/analytics.ts) — we just
  // don't punish the user's motivation number by requiring depth.
  const streak = entries ? computeStreak(entries) : 0;
  const care = entries ? streakCare(entries) : null;
  // Streak care events (2026-12-16): a missed day saved by a seed or R&R day,
  // and new seeds / R&R days. Worked out from check-ins, so compare with what
  // this device saw last time. The first look only records a starting point.
  const coveredSig = care ? [...care.covered.keys()].join(",") : "";
  // Streak savers (2026-12-21): no popups. When one is earned, a quiet home
  // notice shows for 7 seconds (or until tapped); tapping opens the streak panel.
  const [saverEarned, setSaverEarnedState] = useState<"seed" | "rain" | null>(null);
  const saverKey = user ? `crystal.saverNotice.${user.id}` : null;
  const setSaverEarned = (v: "seed" | "rain" | null) => {
    setSaverEarnedState(v);
    if (!saverKey) return;
    void (v ? AsyncStorage.setItem(saverKey, v) : AsyncStorage.removeItem(saverKey)).catch(() => undefined);
  };
  // Shown briefly, then gone (2026-12-26, Gigi: it stayed up too long).
  useEffect(() => {
    if (!saverEarned) return;
    const t = setTimeout(() => setSaverEarned(null), 7000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saverEarned]);
  useEffect(() => {
    if (!saverKey) return;
    void AsyncStorage.getItem(saverKey)
      .then((v) => {
        if (v === "seed" || v === "rain") setSaverEarnedState(v);
      })
      .catch(() => undefined);
  }, [saverKey]);
  useEffect(() => {
    if (!care || !user) return;
    const key = `crystal.analytics.care.${user.id}`;
    void AsyncStorage.getItem(key).then((raw) => {
      const prev = raw ? (JSON.parse(raw) as { covered: string[]; seeds: number; rains: number }) : null;
      if (prev) {
        for (const [k, by] of care.covered) if (!prev.covered.includes(k)) trackStreakSaved({ by });
        if (care.seeds > prev.seeds) trackSeedEarned();
        if (care.rains > prev.rains) trackRrDayEarned();
        if (care.seeds > prev.seeds) setSaverEarned("seed");
        else if (care.rains > prev.rains) setSaverEarned("rain");
      }
      void AsyncStorage.setItem(key, JSON.stringify({ covered: [...care.covered.keys()], seeds: care.seeds, rains: care.rains }));
    }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, coveredSig, care?.seeds, care?.rains]);
  const saverSlot = saverEarned ? (
    <HomeSlot
      kind="saver_earned"
      icon={saverEarned === "seed" ? <SeedIcon size={22} /> : "🌦️"}
      title={saverEarned === "seed" ? "You earned a seed" : "You earned an R&R day"}
      sub="A new streak saver. Tap to see how it works."
      tint={saverEarned === "seed" ? "#6E9A5F" : "#5E9AC9"}
      onPress={() => (setSaverEarned(null), trackStreakCareOpened({ from: "slot" }), setCareOpen(true))}
    />
  ) : null;
  const journalStreak = entries ? computeJournalStreak(entries) : 0;
  // All-time progress totals — one daily_checkin per day, so entries.length is
  // the number of days checked in. Journaled days is a subset.
  const isReturning = (entries?.length ?? 0) > 0;
  // New-sticker announcement: feeling and special stickers earned but not yet
  // shown (physical ones have their own card, StickerWonCard).
  // Milestones only (the daily sticker is shown right after each check-in).
  // Before the 2026-12-07 sticker book, nothing "ms:" was ever marked seen:
  // treat everything earned up to now as already announced.
  const milestoneList = entries ? earnedMilestones(entries) : [];
  const stickerDates = new Map(milestoneList.map((m) => [m.id, m.date]));
  const migrated = !!seen && [...seen].some((k) => k.startsWith("ms:") || k === "ms-migrated");
  const freshStickers = seen && migrated ? milestoneList.map((m) => m.id).filter((k) => !seen.has(k)) : [];
  const freshRequests = seen ? requests.filter((f) => !seen.has(`fr:${f.id}`)) : [];
  const ackRequests = () => {
    if (!user) return;
    const all = [...(seen ?? []), ...freshRequests.map((f) => `fr:${f.id}`)];
    setSeen(new Set(all));
    void saveSeen(user.id, all);
  };
  const ackStickers = () => {
    if (!user) return;
    const all = [...(seen ?? []), ...freshStickers];
    setSeen(new Set(all));
    void saveSeen(user.id, all);
  };
  // One daily_checkin per day, so this is the number of days checked in.
  // Days, not entries: a second check-in today doesn't add a day.
  const totalDays = entries
    ? new Set(entries.map((e) => new Date(e.occurred_at).toDateString())).size
    : 0;
  // When a streak has lapsed, say why, quietly: when the last check-in was.
  // Only after 3+ days away, and short (2026-12-11).
  const daysAway = entries?.[0]
    ? Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(entries[0].occurred_at).setHours(0, 0, 0, 0)) / 86_400_000)
    : 0;
  const lapsedNote = isReturning && daysAway >= 3 ? "Welcome back. It's been a few days." : null;
  // Grape appears only once the user reaches the first streak milestone
  // (day 2). Before that the home is just the title + CTA. If the streak
  // later breaks, the grape disappears — they have to re-earn it.
  const grapeUnlocked = streak >= GRAPE_UNLOCK_STREAK;

  // Hydrate inventory once we know who the user is.
  useEffect(() => {
    if (user) void hydrateInventory(user.id);
  }, [user, hydrateInventory]);

  // Reconcile rewards whenever the streak changes — drops new items into
  // the backpack the moment the user crosses a threshold.
  useEffect(() => {
    if (user && entries) void reconcileInventory(user.id, streak);
  }, [user, entries, streak, reconcileInventory]);

  // Fire an analytics snapshot every time entries load. Both streak flavors
  // included so the PostHog dashboard can compute either cohort. See
  // docs/5-learning/pm_portfolio/README.md for how the north star is derived from this.
  useEffect(() => {
    if (entries) {
      trackStreakSnapshot({
        checkin_streak: streak,
        journal_streak: journalStreak,
        is_returning: entries.length > 0,
      });
    }
  }, [entries, streak, journalStreak]);
  const todaysEntry = entries?.[0];
  const isTodaysEntry = (() => {
    if (!todaysEntry) return false;
    const d = new Date(todaysEntry.occurred_at);
    const today = new Date();
    return (
      d.getFullYear() === today.getFullYear() &&
      d.getMonth() === today.getMonth() &&
      d.getDate() === today.getDate()
    );
  })();
  const hasCheckinToday = isTodaysEntry;
  const hasJournaledToday = hasCheckinToday && !!todaysEntry?.journal;
  const todaysMode = todaysEntry?.capture_mode ?? null;
  const isAnonymous = !user?.email;
  // Show the day's ordinary sticker before check-in, so the reward is visible
  // without giving it away before the check-in is completed.
  const dailyPreview = dailyFor(new Date());
  const dailyMode = dailyRewardMode(new Date(), user?.id);
  // Show today's sticker on home only on about 1 day in 5 (2027-01-01, Gigi),
  // so it stays a small surprise. The same days for a person all day long.
  const showDailyPreview = previewDay(user?.id, new Date());

  // Home CTA (decided 2026-11-28): one check-in, the full journey with the
  // feelings wheel. The old one-screen "quick check-in" is gone; a quick
  // entry already saved today can be finished through the full journey.
  // Home IS the greeting now (2026-11-30): Begin goes straight to the first
  // check-in step. /welcome is only for asking a new person's name.
  // A check-in left part way today, to pick up from the same screen (2026-12-11).
  const [resume, setResume] = useState<Resume | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      let cancelled = false;
      void loadResume(user.id).then((r) => !cancelled && setResume(r));
      return () => {
        cancelled = true;
      };
    }, [user])
  );
  const pickUp = () => {
    if (!resume) return;
    useReflectionStore.setState({ draft: resume.draft });
    trackCheckinResumed(STEP_NAMES[resume.path] ?? resume.path);
    router.push(resume.path as never);
  };
  const startOver = () => {
    useReflectionStore.getState().reset();
    setResume(null);
    startCheckIn();
  };
  const resumeLabel = resume?.path === "/journal" ? "Finish your journal" : "Pick up where you left off";

  const startCheckIn = () => {
    trackCheckinStarted({ another: false });
    router.push(displayName ? "/check-in/mind" : "/welcome");
  };

  // After today's check-in, home says so instead of offering edits. A
  // small link starts another check-in, saved as its own entry (2026-12-09).
  const unfinishedQuick = hasCheckinToday && todaysMode === "quick";
  const doneToday = hasCheckinToday && !unfinishedQuick;
  const reset = useReflectionStore((s) => s.reset);
  const setField = useReflectionStore((s) => s.setField);
  const startAnother = () => {
    reset();
    trackCheckinStarted({ another: true });
    setField("another", true);
    router.push("/check-in/mind");
  };
  const primaryLabel = unfinishedQuick ? "Finish today's check-in" : isReturning ? "Begin" : "Start my first check-in";
  const primaryOnPress = startCheckIn;

  const winWidth = Dimensions.get("window").width;
  const onPhone = PHONE_LAYOUT;
  // When today's (first) check-in happened, shown under "All done".
  const todaysFirst = (entries ?? [])
    .filter((e) => new Date(e.occurred_at).toDateString() === new Date().toDateString())
    .map((e) => new Date(e.occurred_at))
    .sort((a, b) => a.getTime() - b.getTime())[0];
  const checkinTime = todaysFirst ? todaysFirst.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : null;

  const avatarLetter =
    displayName?.trim()[0]?.toUpperCase() ??
    user?.email?.trim()[0]?.toUpperCase() ??
    "?";

  return (
    <Scene quietBackground>
      {/* ── Top corners ── */}
      {/* Pinned under the phone's clock and notch, not behind them (2026-12-09). */}
      <View
        className="absolute left-0 right-0 top-0 z-10 flex-row justify-between px-5"
        style={{ paddingTop: insets.top + 10 }}
      >
        <View className="flex-row gap-2">
          {/* Bell (reminders) removed from home 2026-11-29; /reminders
              still exists for a later settings spot. */}
          {/* On phones these live in the tab bar instead (2026-12-09). */}
          {/* History shows whenever there are past check-ins, not only after
              today's journal (2026-12-11). */}
          {isReturning && !onPhone && (
            <FadeIn delay={600} duration={500}>
              <CornerButton
                label="See your patterns"
                glyph={<WineGlassIcon />}
                onPress={() => router.push("/history")}
              />
            </FadeIn>
          )}
          {/* Friends */}
          {isReturning && !onPhone && (
            <FadeIn delay={620} duration={500}>
              <View>
                <CornerButton
                  label={requests.length ? `Friends, ${requests.length} requests` : "Friends"}
                  glyph={<FriendsIcon />}
                  onPress={() => router.push("/friends")}
                />
                <CountBadge n={requests.length} />
              </View>
            </FadeIn>
          )}
          {/* Sticker book (replaced the backpack 2026-12-02): there from the
              first check-in, since that check-in earns the first sticker. */}
          {isReturning && !onPhone && (
            <FadeIn delay={700} duration={500}>
              <View>
                <CornerButton
                  label={unreadNotes ? `Open sticker book, ${unreadNotes} new notes` : "Open sticker book"}
                  glyph={<StickerBookIcon size={28} />}
                  onPress={() => router.push("/stickers")}
                />
                {unreadNotes > 0 && (
                  <View
                    pointerEvents="none"
                    className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: "#E8826F", borderWidth: 2, borderColor: "#FFF6E3" }}
                  />
                )}
              </View>
            </FadeIn>
          )}
        </View>

        <FadeIn delay={500} duration={500}>
          <View className="flex-row items-center gap-3">
            {/* Streak and all-time total: small, off to the side */}
            {isReturning && (
              <Pressable onPress={() => (trackStreakCareOpened({ from: "header" }), setCareOpen(true))} accessibilityRole="button" accessibilityHint="Shows your streak savers: seeds and R&R days" className="items-end hover:opacity-80">
                {/* The streak is the number that matters; total sits quietly below.
                    Saved seeds show as small seeds beside it (2026-12-15),
                    and saved R&R days as small 🌦️ (2026-12-17). */}
                <View className="flex-row items-center" style={{ gap: 4 }}>
                  {!!care?.seeds && (
                    <View className="flex-row" style={{ gap: 1 }}>
                      {Array.from({ length: care.seeds }, (_, i) => <SeedIcon key={i} size={15} />)}
                    </View>
                  )}
                  {/* Saved R&R days show as small 🌦️ beside it too (2026-12-17). */}
                  {!!care?.rains && (
                    <Text accessibilityLabel={`${care.rains} R&R ${care.rains === 1 ? "day" : "days"} saved`} style={{ fontSize: 13, letterSpacing: -1 }}>
                      {"🌦️".repeat(care.rains)}
                    </Text>
                  )}
                  {/* Bigger on phones, where text-xs read as tiny (2026-12-21). */}
                  <Text className={onPhone ? "font-body text-base font-bold" : "font-body text-xs font-semibold"} style={{ color: scene.subInk }}>
                    {streak}-day streak
                  </Text>
                </View>
                {!!care && care.seeds + care.rains > 0 && (
                  <Text className="font-body font-bold uppercase tracking-widest" style={{ color: scene.subInk, fontSize: onPhone ? 11 : 9, marginTop: 1 }}>
                    {care.seeds + care.rains} streak {care.seeds + care.rains === 1 ? "saver" : "savers"}
                  </Text>
                )}
                <Text
                  accessibilityLabel={`${totalDays} days total`}
                  className="mt-1 font-body font-semibold uppercase tracking-widest"
                  style={{ color: scene.subInk, fontSize: onPhone ? 11 : 9, opacity: 0.8 }}
                >
                  {totalDays} total
                </Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isAnonymous ? "Sign in" : "Edit your grape"}
              accessibilityHint={isAnonymous ? undefined : "Opens your grape color and sticker editor"}
              onPress={() => router.push(isAnonymous ? "/sign-in" : "/profile")}
              className={`h-11 items-center justify-center rounded-full web:transition-all web:duration-300 hover:scale-105 ${
                isAnonymous ? "px-4" : "w-11"
              }`}
              style={{
                backgroundColor: isAnonymous ? "#FFF6E3" : grapeLook ? "#FFF6E3" : "#E97451",
                borderWidth: 2,
                borderColor: isAnonymous ? "#C3C7CB" : grapeLook ? "#E2D7C4" : "#B9502E",
                overflow: "hidden",
              }}
            >
              {!isAnonymous && grapeLook ? (
                <View style={{ marginTop: 2 }}>
                  <WearingGrape color={grapeLook.color} sticker={grapeLook.sticker} x={grapeLook.x} y={grapeLook.y} size={30} />
                </View>
              ) : (
                <Text
                  className="font-display text-sm font-semibold"
                  style={{ color: isAnonymous ? "#6B5B44" : "#FFFFFF" }}
                >
                  {isAnonymous ? "sign in" : avatarLetter}
                </Text>
              )}
            </Pressable>
          </View>
        </FadeIn>
      </View>

      {/* ── Center column ── */}
      <ScrollView
        refreshControl={pull}
        contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, paddingTop: 56 }}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator color="#E97451" />
        ) : (
          <>
            {/* Grape above the title, centered. Only appears once the user
                has built a 2-day journal streak — before that the home is
                grape-less to make the day-2 reveal feel earned.
                The grape ALWAYS shows its pleasant default face here
                regardless of today's emotion. Emotion-mirroring lives inside
                the flow (Welcome → Check-in → Wheel) and on Done/Journal. */}
            {/* Once you've dressed your grape (2026-12-16), the home grape is
                yours: your color and sticker, in place of Crystal's. It shows
                even before the streak unlock, since you made it yourself. */}
            {(grapeUnlocked || (!isAnonymous && grapeLook)) && (
              <FadeIn delay={0} duration={900}>
                <Pressable
                  onPress={() => router.push("/profile")}
                  accessibilityRole="button"
                  accessibilityLabel="Edit your grape"
                  accessibilityHint="Choose your grape color and the sticker it wears"
                  className="mb-4 items-center rounded-3xl px-4 py-2 hover:scale-105"
                >
                  {!isAnonymous && grapeLook ? (
                    // The whole grape floats, so the sticker moves with it.
                    <View className="grape-float">
                      <WearingGrape
                        color={grapeLook.color}
                        sticker={grapeLook.sticker}
                        x={grapeLook.x}
                        y={grapeLook.y}
                        size={isReturning ? 56 : 72}
                        equipped={equippedSlugs}
                      />
                    </View>
                  ) : (
                    <GrapeCompanion
                      size={isReturning ? 56 : 72}
                      equipped={equippedSlugs}
                    />
                  )}
                </Pressable>
              </FadeIn>
            )}

            {/* Earned a physical sticker (2026-12-21): stays until they add an address. */}
            {claimable && (
              <FadeIn delay={60} duration={500} className="w-full items-center">
                <StickerWonCard
                  challenge={claimable}
                  onPress={() => {
                    trackHomeSlotTapped("sticker_won");
                    router.push(`/mail?c=${claimable.id}`);
                  }}
                />
              </FadeIn>
            )}

            {/* Guests: save an account so check-ins follow them (2026-12-21). */}
            {user && !loading && (
              <FadeIn delay={70} duration={500} className="w-full items-center">
                {/* After the first check-in, when there is something to save. */}
                {isReturning && <SaveAccountCard where="home" isGuest={isAnonymous} />}
              </FadeIn>
            )}

            {/* News (Dec 16 and 17, 2026): dress up your grape. */}
            {user && !loading && (
              <FadeIn delay={80} duration={500} className="w-full items-center">
                <GrapeNewsCard hasGrape={!!grapeLook} isGuest={isAnonymous} />
              </FadeIn>
            )}

            {/* The Sticker Party (2026-12-16): invitation, Secret Santa, doors. */}
            {user && (
              <FadeIn delay={90} duration={500} className="w-full items-center">
                <PartyHomeCard userId={user.id} checkedIn={hasCheckinToday} isGuest={isAnonymous} />
              </FadeIn>
            )}

            {/* A sticker from a friend (2026-12-16): the most important thing on
                home, before or after today's check-in. */}
            {stickerGift && (
              <FadeIn delay={100} duration={500}>
                <Pressable
                  onPress={() => {
                    trackHomeSlotTapped("sticker_gift");
                    router.push(`/stickers?gift=${stickerGift.id}`);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${stickerGift.from} sent you a sticker. Tap to unwrap.`}
                  className="mb-4 flex-row items-center rounded-3xl py-3 pl-3 pr-5 hover:scale-105"
                  style={{ backgroundColor: "#FFF9EE", borderWidth: 2, borderColor: "#B5443A", gap: 12, maxWidth: 420, shadowColor: "#B5443A", shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } }}
                >
                  <View className="items-center justify-center rounded-2xl" style={{ width: 54, height: 54, backgroundColor: "#FBEAE4" }}>
                    <Text style={{ fontSize: 32 }}>🎁</Text>
                  </View>
                  <View className="flex-shrink">
                    <Text className="font-body text-base font-bold" style={{ color: "#2E2416" }}>
                      {stickerGift.count > 1 ? `${stickerGift.count} stickers from friends!` : `${stickerGift.from} sent you a sticker!`}
                    </Text>
                    <Text className="font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
                      {stickerGift.note ? "With a note. " : ""}Tap to unwrap it.
                    </Text>
                  </View>
                </Pressable>
              </FadeIn>
            )}

            {/* Unread notes from friends: a little mailbox with its flag up
                (2026-12-09). Opens the sticker book, where notes are opened. */}
            {unreadNotes > 0 && (
              <FadeIn delay={150} duration={500}>
                <Pressable
                  onPress={() => router.push("/stickers")}
                  accessibilityRole="button"
                  accessibilityLabel={`You got mail: ${unreadNotes} new ${unreadNotes === 1 ? "note" : "notes"}`}
                  className="mb-4 flex-row items-center rounded-full py-2 pl-2 pr-5 hover:scale-105"
                  style={{ backgroundColor: "rgba(255,249,238,0.92)", borderWidth: 1.5, borderColor: "#F5A7B8", gap: 10, shadowColor: "#2D1E32", shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}
                >
                  <MailboxIcon />
                  <View>
                    <Text className="font-body text-base font-bold" style={{ color: "#2E2416" }}>
                      You got mail!
                    </Text>
                    <Text className="font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
                      {unreadNotes === 1 ? "A friend left you a note" : `${unreadNotes} notes from friends`}
                    </Text>
                  </View>
                </Pressable>
              </FadeIn>
            )}

            {/* Greeting and journal actions */}
            <FadeIn delay={250} duration={700}>
              <GlassCard
                style={{
                  width: Math.min(420, winWidth - 48),
                  alignItems: "center",
                }}
              >
                <Text
                  className="text-center font-display text-4xl font-medium leading-snug"
                  style={{ color: scene.ink }}
                >
                  Good {timeOfDay()}
                  {displayName ? `, ${displayName}` : ""}
                </Text>
                {lapsedNote && (
                  <Text
                    className="mt-3 max-w-xs text-center font-body text-xs leading-relaxed"
                    style={{ color: scene.subInk }}
                  >
                    {lapsedNote}
                  </Text>
                )}
                {!isReturning && (
                  <Text
                    className="mt-3 max-w-xs text-center font-body text-sm font-semibold leading-relaxed"
                    style={{ color: scene.subInk }}
                  >
                    Tap how your mind, body and heart feel, then name the feeling. You get a sticker at the end.
                  </Text>
                )}
                {doneToday ? (
                  <View className="mt-7 w-full items-center">
                    <View
                      className="flex-row items-center rounded-full px-5 py-2.5"
                      style={{ backgroundColor: "rgba(255,255,255,0.3)", borderWidth: 1, borderColor: "rgba(255,255,255,0.6)", gap: 8 }}
                    >
                      <Text style={{ fontSize: 18, color: scene.ink }}>✓</Text>
                      <Text className="font-body text-base font-bold" style={{ color: scene.ink }}>
                        All done for today
                      </Text>
                    </View>
                    {/* Minimal (2026-12-11): just the time. */}
                    {checkinTime && (
                      <Text className="mt-2 font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                        {checkinTime}
                      </Text>
                    )}
                    {/* A real sticker in the mail, if one is under way (2026-12-15). */}
                    {mailGoal && (
                      // One slim row that opens to a progress bar (2026-12-26, option A).
                      <ChallengeRow
                        width={Math.min(420, winWidth - 48) - 48}
                        label={`Physical sticker: ${mailGoal.kind === "total" ? `${mailGoal.goal} check-ins` : `${mailGoal.goal}-day streak`}`}
                        value={mailGoal.kind === "total" ? mailGoal.value : streak}
                        goal={mailGoal.goal}
                        detail={
                          mailGoal.kind === "total"
                            ? `${Math.max(0, mailGoal.goal - mailGoal.value)} check-ins to go`
                            : `${Math.max(0, mailGoal.goal - streak)} more days in a row`
                        }
                        ink={scene.ink}
                        subInk={scene.subInk}
                        onOpen={() => {
                          trackHomeSlotTapped("mail_goal");
                          router.push(`/stickers?challenge=${mailGoal.id}`);
                        }}
                      />
                    )}
                    {saverSlot}
                    {/* First week: what to do next (2026-12-21). */}
                    {user && entries && <GettingStarted userId={user.id} isGuest={isAnonymous} entries={entries} days={totalDays} refresh={refreshTick} />}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={resume ? resumeLabel : "Check in again today"}
                      className="mt-5 px-4 py-2 web:transition-all web:duration-300 hover:opacity-70"
                      onPress={resume ? pickUp : startAnother}
                      hitSlop={8}
                    >
                      <Text className="font-body text-sm font-semibold" style={{ color: scene.subInk }}>
                        {resume ? `${resumeLabel} →` : "+ Check in again"}
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <View className="mt-6 items-center">
                    <GlassButton label={resume ? resumeLabel : primaryLabel} onPress={resume ? pickUp : primaryOnPress} />
                    {!hasCheckinToday && showDailyPreview && (
                      <HomeSlot
                        kind="daily_sticker"
                        icon={
                          dailyMode === "choice" ? (
                            // Choice day (2026-12-21): the three stickers to pick from, small.
                            <View className="flex-row">
                              {dailyChoices(new Date()).map((pick, i) => (
                                <View key={pick} style={{ marginLeft: i ? -13 : 0 }}>
                                  <ArtSticker id={dailyFor(new Date(), pick).id} size={22} bare plain />
                                </View>
                              ))}
                            </View>
                          ) : (
                            <ArtSticker id={dailyPreview.id} size={34} bare plain />
                          )
                        }
                        title={dailyMode === "special" ? "Today's reward" : dailyMode === "choice" ? "Choice day: pick 1 of 3 stickers" : `Today's sticker: ${dailyPreview.name}`}
                        sub={
                          resume
                            ? "Finish your check-in to receive today's reward."
                            : dailyMode === "special"
                              ? "A rare choice: decor or a sticker from a missed day."
                              : dailyMode === "choice"
                                ? `${dailyChoices(new Date()).map((p) => dailyFor(new Date(), p).name).join(", ")}. Check in to choose.`
                                : "Check in today to earn it automatically."
                        }
                        tint="#8E5CB8"
                        onPress={resume ? pickUp : primaryOnPress}
                      />
                    )}
                    {gift && (
                      <HomeSlot
                        kind="gift"
                        icon="🎁"
                        title={gift.title}
                        sub={`For you. Open it any time until ${gift.until.getMonth() === 11 ? "Dec" : ""} ${new Date(gift.until.getTime() - 1).getDate()}.`}
                        tint="#B5443A"
                        onPress={() => setGiftStage("box")}
                      />
                    )}
                    {saverSlot}
                    {/* One quiet slot (2026-12-15): only when it matters. */}
                    {!resume && care?.rainWaiting && (
                      <HomeSlot kind="rr_day" icon="🌦️" title="R&R day" sub="Check in before noon to cover yesterday." tint="#5E9AC9" onPress={() => (trackStreakCareOpened({ from: "slot" }), setCareOpen(true))} />
                    )}
                    {!resume && !care?.rainWaiting && streak >= 2 && new Date().getHours() >= 17 && (
                      <HomeSlot
                        kind="keep_streak"
                        icon={<SeedIcon size={22} />}
                        title={`Keep your ${streak}-day streak`}
                        sub={care?.seeds ? "A saved seed covers one missed check-in." : "Check in before midnight."}
                        tint="#6E9A5F"
                        onPress={() => (trackStreakCareOpened({ from: "slot" }), setCareOpen(true))}
                      />
                    )}
                    {resume && (
                      <Pressable onPress={startOver} hitSlop={8} className="mt-4 px-3 py-1 hover:opacity-70">
                        <Text className="font-body text-sm font-semibold" style={{ color: scene.subInk }}>
                          You stopped at {STEP_NAMES[resume.path]}. Start over instead
                        </Text>
                      </Pressable>
                    )}
                  </View>
                )}
              </GlassCard>
            </FadeIn>
          </>
        )}
      </ScrollView>
      {/* A new friend request: a popup once, then a count on Friends. */}
      {freshRequests.length > 0 && freshStickers.length === 0 && (
        <Popup
          art={<FriendsIcon size={90} />}
          title={freshRequests.length === 1 ? `${freshRequests[0].name} wants to be friends` : `${freshRequests.length} friend requests`}
          action="See request"
          onAction={() => {
            ackRequests();
            router.push("/friends");
          }}
          secondary="Later"
          onSecondary={ackRequests}
        >
          <PopupText>Friends can see your sticker book and leave you notes. You choose which pages are private.</PopupText>
        </Popup>
      )}

      {/* New sticker popup: shown the first time a sticker is earned */}
      {freshStickers.length > 0 && (
        <Popup
          art={freshStickers.slice(0, 3).map((k, i) => (
            <View
              key={k}
              style={{
                marginHorizontal: freshStickers.length > 1 ? -8 : 0,
                zIndex: i === 0 ? 2 : 1,
                transform: [{ rotate: `${[-8, 6, -4][i]}deg` }],
              }}
            >
              <ArtSticker id={k} size={freshStickers.length > 1 ? 80 : 120} />
            </View>
          ))}
          title={freshStickers.length === 1 ? "You earned a sticker!" : `You earned ${freshStickers.length} stickers!`}
          action="See my sticker book"
          onAction={() => {
            ackStickers();
            router.push("/stickers");
          }}
          secondary="Later"
          onSecondary={ackStickers}
        >
          {freshStickers.map((k) => (
            <PopupText key={k}>
              <Text className="font-bold">{stickerById(k)?.name}</Text> · {stickerById(k)?.how}
              {stickerDates.get(k) ? ` · ${stickerDates.get(k)!.toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : ""}
            </PopupText>
          ))}
        </Popup>
      )}
      {/* New friend: which of your pages they can see (2026-12-11). */}
      {freshStickers.length === 0 && freshRequests.length === 0 && <NewFriendPages />}
      {/* Streak care (2026-12-15): saved seeds and R&R days. */}
      {/* Christmas package: tap to open, then the seed inside (2026-12-15). */}
      {giftStage !== "closed" && gift && (
        giftStage === "box" ? (
          <Popup
            art={<Text style={{ fontSize: 72 }}>🎁</Text>}
            title={gift.title}
            action="Open it"
            onAction={() => {
              haptic.win();
              setGiftStage("seed");
              if (user) void openGift(user.id, gift.id).then((g) => setOpenedGifts(g));
              // Count it right away, before the save comes back.
              setOpenedGifts({ [gift.id]: new Date().toISOString() });
              setEntries((e) => (e ? [...e] : e));
            }}
            secondary="Later"
            onSecondary={() => setGiftStage("closed")}
          >
            <PopupText>This gift contains one saved seed. Open it by Dec 26.</PopupText>
          </Popup>
        ) : (
          <Popup
            art={<SeedIcon size={84} />}
            title="A seed for you 🎄"
            action="Merry Christmas"
            onAction={() => {
              setGiftStage("closed");
              setGift(null);
            }}
          >
            <PopupText>This seed is saved in your collection and covers one missed check-in.</PopupText>
          </Popup>
        )
      )}

      {careOpen && care && (
        <Popup title="Streak" action="Got it" onAction={() => setCareOpen(false)}>
          <View className="mb-3 w-full rounded-2xl px-4 py-3" style={{ backgroundColor: "rgba(142,92,184,0.1)" }}>
            <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
              Current streak
            </Text>
            <Text className="mt-1 font-display text-2xl font-medium" style={{ color: "#8E5CB8" }}>
              {streak}-day streak
            </Text>
            <Text className="mt-0.5 font-body text-xs" style={{ color: "#6B5B44" }}>
              Consecutive days with a check-in.
            </Text>
          </View>
          <Text className="mb-1 self-start font-body text-sm font-bold" style={{ color: "#2E2416" }}>
            Streak savers
          </Text>
          <PopupText>Seeds and R&R days can cover a missed check-in. A covered day protects your streak but does not add to its count.</PopupText>
          {/* Streak savers: pictures of how to earn each, with progress toward the next one. */}
          <View style={{ gap: 8, alignSelf: "stretch" }}>
            <SaverCard kind="seed" have={care.seeds} max={SEED_MAX} progress={SEED_EVERY - care.nextSeedIn} />
            <SaverCard kind="rain" have={care.rains} max={RAIN_MAX} progress={RAIN_EVERY - care.nextRainIn} />
          </View>
        </Popup>
      )}
    </Scene>
  );
}

/** Soft parchment corner chip, readable on any sky. */
function CornerButton({
  label,
  glyph,
  onPress,
}: {
  label: string;
  glyph: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-full web:transition-all web:duration-300 hover:scale-110"
      style={{
        backgroundColor: "#FFF6E3",
        borderWidth: 2,
        borderColor: "#C3C7CB",
      }}
    >
      {typeof glyph === "string" ? (
        <Text className="font-body text-xl">{glyph}</Text>
      ) : (
        glyph
      )}
    </Pressable>
  );
}


/** The one quiet slot under the greeting (2026-12-15). */
function HomeSlot({ kind, icon, title, sub, tint, onPress, width }: { kind: HomeSlotKind; icon: string | React.ReactNode; title: string; sub: string; tint: string; onPress: () => void; width?: number }) {
  // Every slot gets the welcome card's exact inside width (2026-12-21), so
  // none of them spills past the card on phones.
  const { width: winW } = useWindowDimensions();
  const w = width ?? Math.min(420, winW - 48) - 48;
  // Seen once each time it appears; tapped on press (2026-12-16).
  useEffect(() => {
    trackHomeSlotSeen(kind);
  }, [kind]);
  return (
    <Pressable
      onPress={() => {
        trackHomeSlotTapped(kind);
        onPress();
      }}
      accessibilityRole="button"
      className="mt-5 flex-row items-center rounded-2xl px-3.5 py-3 hover:scale-[1.02]"
      style={{ gap: 12, backgroundColor: "rgba(255,255,255,0.85)", borderWidth: 1.5, borderColor: `${tint}40`, width: w, maxWidth: w }}
    >
      <View className="items-center justify-center rounded-full" style={{ width: 40, height: 40, backgroundColor: `${tint}22` }}>
        {typeof icon === "string" ? <Text style={{ fontSize: 19, color: tint, fontWeight: "800" }}>{icon}</Text> : icon}
      </View>
      <View className="flex-1">
        <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
          {title}
        </Text>
        <Text className="mt-0.5 font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
          {sub}
        </Text>
      </View>
      <Text style={{ fontSize: 16, fontWeight: "700", color: tint }}>→</Text>
    </Pressable>
  );
}

/** "Monday" within the past week, otherwise "Nov 24". */
function lastCheckInLabel(d: Date): string {
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days < 7) return d.toLocaleDateString(undefined, { weekday: "long" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default withPullRefresh(Home);

/** True on about 20% of days, picked by a hash of the person and the date, so it doesn't flip during the day. */
function previewDay(userId: string | undefined, d: Date): boolean {
  const key = `${userId ?? "guest"}:${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 5 === 0;
}
