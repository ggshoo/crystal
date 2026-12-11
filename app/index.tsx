import { useFocusEffect, useRouter } from "expo-router";
import { Circle, Path, Svg } from "react-native-svg";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Dimensions, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { usePullRefresh, withPullRefresh } from "@/lib/pullRefresh";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FadeIn } from "@/components/FadeIn";
import { NewFriendPages } from "@/components/NewFriendPages";
import { GlassButton, GlassCard } from "@/components/Glass";
import { Envelope } from "@/components/Envelope";
import { Sticker } from "@/components/Sticker";
import { fetchChallenges, fetchEntries, myMail } from "@/lib/challenges";
import { loadSeen, saveSeen } from "@/lib/stickerBook";
import { stickerStats } from "@/lib/stickers";
import { ArtSticker } from "@/components/ArtSticker";
import { earnedMilestones, stickerById } from "@/lib/book";
import { Popup, PopupText } from "@/components/StickerPopup";
import { GrapeCompanion } from "@/components/GrapeCompanion";
import { Scene } from "@/components/Scene";
import { CountBadge, FriendsIcon, MailboxIcon, StickerBookIcon, WineGlassIcon } from "@/components/NavIcons";
import { birthdayFriendsToday, type Friend, mailSeenAt, myBirthday, myFriends, notesForMe, publishStats, takePendingInvite, todayMD } from "@/lib/social";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { closeGoal, dailyFor } from "@/lib/book";
import { loadSettings } from "@/lib/stickerBook";

import { currentScene } from "@/lib/scene";
import { trackCheckinResumed, trackCheckinStarted, trackStreakSnapshot } from "@/lib/analytics";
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
import { dayAndTime, TAGLINE, timeOfDay } from "@/lib/copy";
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
  const [claimable, setClaimable] = useState<string | null>(null);
  const [unreadNotes, setUnreadNotes] = useState(0);
  // Birthdays today: mine, and friends' not yet nudged this year (2026-12-11).
  const [myBday, setMyBday] = useState(false);
  const [bdayFriends, setBdayFriends] = useState<Friend[]>([]);
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      let cancelled = false;
      void (async () => {
        const [mine, fs] = await Promise.all([myBirthday(user.id), birthdayFriendsToday()]);
        const year = new Date().getFullYear();
        const fresh: Friend[] = [];
        for (const f of fs) {
          const seen = await AsyncStorage.getItem(`crystal.bdayNudge.${f.id}.${year}`).catch(() => null);
          if (!seen) fresh.push(f);
        }
        if (cancelled) return;
        setMyBday(mine === todayMD());
        setBdayFriends(fresh);
      })();
      return () => {
        cancelled = true;
      };
    }, [user])
  );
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
      const [all, profileRes] = await Promise.all([
        fetchAllEntries(user.id),
        supabase
          .from("profiles")
          .select("display_name")
          .eq("id", user.id)
          .single(),
      ]);
      const [seenSet, cs, es, mail, notes, friendList, mailSeen] = await Promise.all([
        loadSeen(user.id),
        fetchChallenges(),
        fetchEntries(user.id),
        myMail(user.id),
        notesForMe(user.id),
        myFriends(),
        mailSeenAt(user.id),
      ]);
      // Rewards ready to claim: finished challenges with a physical sticker
      // that hasn't been mailed yet.
      const claimed = new Set(mail.map((m) => m.challenge_id));
      const ready = cs.find(
        (c) => c.reward !== "digital" && es.some((e) => e.challenge_id === c.id && e.completed_at) && !claimed.has(c.id)
      );
      // Share stats with friends for the leaderboard.
      const st = stickerStats(all);
      void publishStats(user.id, {
        total_checkins: st.total,
        longest_streak: st.longestRun,
        current_streak: computeStreak(all),
      });
      // An invite link opened before signing in: finish it now.
      const invite = await takePendingInvite();
      if (invite && !cancelled) router.push(invite as never);
      if (!cancelled) {
        setClaimable(ready?.id ?? null);
        // "You got mail" shows for notes that came after the mailbox was
        // last opened (2026-12-10).
        setUnreadNotes(notes.filter((n) => !n.read_at && new Date(n.created_at).getTime() > mailSeen).length);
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
  const journalStreak = entries ? computeJournalStreak(entries) : 0;
  // All-time progress totals — one daily_checkin per day, so entries.length is
  // the number of days checked in. Journaled days is a subset.
  const isReturning = (entries?.length ?? 0) > 0;
  // A letter (mailed star sticker) for every 7 days in a row.
  const mailWaiting = claimable ? 1 : 0;
  // New-sticker announcement: feeling and special stickers earned but not yet
  // shown (mailed ones announce themselves with the envelope).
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
  const lapsedNote =
    isReturning && streak === 0 && entries?.[0]
      ? `Last check-in was ${lastCheckInLabel(new Date(entries[0].occurred_at))}, so your streak starts fresh today.`
      : null;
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
  // docs/pm_portfolio/README.md for how the north star is derived from this.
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
  const primaryLabel = unfinishedQuick ? "Finish today's check-in" : "Begin";
  const primaryOnPress = startCheckIn;

  const winWidth = Dimensions.get("window").width;
  const onPhone = Platform.OS !== "web";
  const goal = doneToday && entries && bookSettings ? closeGoal(entries, bookSettings.earned, bookSettings.done) : null;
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
    <Scene>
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
                label="View history"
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
          {/* Mail: a reward waiting to be claimed */}
          {mailWaiting > 0 && (
            <FadeIn delay={650} duration={500}>
              <View>
                <CornerButton
                  label="You've got mail"
                  glyph={<Envelope size={28} />}
                  onPress={() => router.push(`/mail?c=${claimable ?? ""}`)}
                />
                <View
                  pointerEvents="none"
                  className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full"
                  style={{ backgroundColor: "#E8826F", borderWidth: 2, borderColor: "#FFF6E3" }}
                />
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
              <View className="items-end">
                {/* The streak is the number that matters; total sits quietly below */}
                <CornerStat value={streak} label="day streak" color={scene.ink} sub={scene.subInk} />
                <Text
                  accessibilityLabel={`${totalDays} days total`}
                  className="mt-1 font-body font-semibold uppercase tracking-widest"
                  style={{ color: scene.subInk, fontSize: 9, opacity: 0.8 }}
                >
                  {totalDays} total
                </Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isAnonymous ? "Sign in" : "Account"}
              onPress={() => router.push("/sign-in")}
              className={`h-11 items-center justify-center rounded-full web:transition-all web:duration-300 hover:scale-105 ${
                isAnonymous ? "px-4" : "w-11"
              }`}
              style={{
                backgroundColor: isAnonymous ? "#FFF6E3" : "#E97451",
                borderWidth: 2,
                borderColor: isAnonymous ? "#C3C7CB" : "#B9502E",
              }}
            >
              <Text
                className="font-display text-sm font-semibold"
                style={{ color: isAnonymous ? "#6B5B44" : "#FFFFFF" }}
              >
                {isAnonymous ? "sign in" : avatarLetter}
              </Text>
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
            {grapeUnlocked && (
              <FadeIn delay={0} duration={900}>
                <View className="mb-6">
                  <GrapeCompanion
                    size={isReturning ? 82 : 104}
                    equipped={equippedSlugs}
                  />
                </View>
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

            {/* Birthdays (2026-12-11): yours, and friends' so you can send a note. */}
            {myBday && (
              <FadeIn delay={180} duration={500}>
                <Pressable
                  onPress={() => doneToday && router.push("/stickers")}
                  accessibilityRole="button"
                  className="mb-4 flex-row items-center rounded-full py-2 pl-3 pr-5"
                  style={{ backgroundColor: "rgba(255,249,238,0.92)", borderWidth: 1.5, borderColor: "#F2C14E", gap: 10 }}
                >
                  <Text style={{ fontSize: 26 }}>🎂</Text>
                  <View>
                    <Text className="font-body text-base font-bold" style={{ color: "#2E2416" }}>
                      Happy birthday{displayName ? `, ${displayName}` : ""}
                    </Text>
                    <Text className="font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
                      {doneToday ? "Your birthday sticker is in your book" : "Check in today for a birthday sticker"}
                    </Text>
                  </View>
                </Pressable>
              </FadeIn>
            )}
            {bdayFriends.map((f) => (
              <FadeIn key={f.id} delay={200} duration={500}>
                <Pressable
                  onPress={() => {
                    void AsyncStorage.setItem(`crystal.bdayNudge.${f.id}.${new Date().getFullYear()}`, "1").catch(() => {});
                    setBdayFriends((list) => list.filter((x) => x.id !== f.id));
                    router.push(`/friend/${f.id}?note=1`);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`It's ${f.name}'s birthday. Send a note`}
                  className="mb-4 flex-row items-center rounded-full py-2 pl-3 pr-5 hover:scale-105"
                  style={{ backgroundColor: "rgba(255,249,238,0.92)", borderWidth: 1.5, borderColor: "#F2C14E", gap: 10 }}
                >
                  <Text style={{ fontSize: 26 }}>🎂</Text>
                  <View>
                    <Text className="font-body text-base font-bold" style={{ color: "#2E2416" }}>
                      It's {f.name}'s birthday
                    </Text>
                    <Text className="font-body text-xs font-semibold" style={{ color: "#6B5B44" }}>
                      Send a note to make their day →
                    </Text>
                  </View>
                </Pressable>
              </FadeIn>
            ))}

            {/* Greeting card (look "I"): day + time, greeting, Begin */}
            <FadeIn delay={250} duration={700}>
              <GlassCard
                style={{
                  width: Math.min(420, winWidth - 48),
                  alignItems: "center",
                }}
              >
                <Text
                  className="mb-3 font-body text-xs font-semibold uppercase tracking-widest"
                  style={{ color: scene.subInk }}
                >
                  {dayAndTime()}
                </Text>
                <Text
                  className="text-center font-display text-4xl font-medium leading-snug"
                  style={{ color: scene.ink }}
                >
                  Good {timeOfDay()}
                  {displayName ? `,\n${displayName}` : ""}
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
                    {TAGLINE}
                  </Text>
                )}
                {doneToday ? (
                  <View className="mt-7 items-center">
                    <View
                      className="flex-row items-center rounded-full px-5 py-2.5"
                      style={{ backgroundColor: "rgba(255,255,255,0.3)", borderWidth: 1, borderColor: "rgba(255,255,255,0.6)", gap: 8 }}
                    >
                      <Text style={{ fontSize: 18, color: scene.ink }}>✓</Text>
                      <Text className="font-body text-base font-bold" style={{ color: scene.ink }}>
                        All done for today
                      </Text>
                    </View>
                    {/* The streak lives in the corner; this line gives a reason to
                        come back: the nearest goal, or tomorrow's sticker (2026-12-09). */}
                    {/* Quieter (2026-12-11): just the time, then the next sticker,
                        blurred, with how long until it. */}
                    {checkinTime && (
                      <Text className="mt-2 font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                        {checkinTime}
                      </Text>
                    )}
                    {(() => {
                      const tomorrow = new Date();
                      tomorrow.setDate(tomorrow.getDate() + 1);
                      const sticker = goal?.sticker || dailyFor(tomorrow).id;
                      const label = !goal || goal.days === 1 ? "Tomorrow's sticker" : `${goal.days} days to go`;
                      return (
                        <Pressable
                          disabled={!goal?.pack}
                          onPress={() => goal?.pack && router.push(`/stickers?pack=${goal.pack}`)}
                          accessibilityLabel={goal?.text ?? "Tomorrow's sticker is a surprise"}
                          className="mt-4 flex-row items-center justify-center hover:opacity-80"
                          style={{ gap: 10 }}
                        >
                          <ArtSticker id={sticker} size={40} blurred />
                          <Text className="font-body text-sm font-semibold" style={{ color: scene.subInk }}>
                            {label}
                            {goal?.pack ? " →" : ""}
                          </Text>
                        </Pressable>
                      );
                    })()}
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
                  <View className="mt-9 items-center">
                    <GlassButton label={resume ? resumeLabel : primaryLabel} onPress={resume ? pickUp : primaryOnPress} />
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


function CornerStat({
  value,
  label,
  color,
  sub,
  small,
}: {
  value: number;
  label: string;
  color: string;
  sub: string;
  small?: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${value} ${label === "total" ? "days total" : label}`}
      className="items-end"
      style={small ? { opacity: 0.75 } : undefined}
    >
      <Text
        className={`font-display font-extrabold ${small ? "text-sm" : "text-3xl"}`}
        style={{ color, lineHeight: small ? 16 : 30 }}
      >
        {value}
      </Text>
      <Text
        className="font-body font-semibold uppercase tracking-widest"
        style={{ color: sub, fontSize: 9 }}
      >
        {label}
      </Text>
    </View>
  );
}

/** "Monday" within the past week, otherwise "Nov 24". */
function lastCheckInLabel(d: Date): string {
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days < 7) return d.toLocaleDateString(undefined, { weekday: "long" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default withPullRefresh(Home);
