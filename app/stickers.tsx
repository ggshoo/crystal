import { donatedStickerIds, myPartyStickers } from "@/lib/party";
import { answeredSurvey, SURVEY_STICKER_ID } from "@/lib/survey";
import { PHONE_LAYOUT } from "@/lib/phoneLayout";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import Svg, { Path, SvgXml } from "react-native-svg";
import { usePullRefresh, withPullRefresh } from "@/lib/pullRefresh";

import { ArtSticker, artBox } from "@/components/ArtSticker";
import { DECOR, type DecorKind, DECOR_W_MAX, DECOR_W_MIN, DIGITS, isDecor, LETTERS, newDecorId, PACK_DECOR, unlockName } from "@/lib/decor";
import { MailAddressForm, mailStatusShort, MailTrackerView } from "@/components/MailTracker";
import { Envelope } from "@/components/Envelope";
import { noteInfo, registerNote } from "@/lib/noteStickers";
import { MailboxIcon } from "@/components/NavIcons";
import { NoteCard } from "@/components/NoteCard";
import Reanimated, { Easing, runOnJS, SlideInDown, useSharedValue } from "react-native-reanimated";
import {
  GestureDetector,
  GestureHandlerRootView,
  ScrollView as GHScrollView,
  usePinchGesture,
  useRotationGesture,
  useSimultaneousGestures,
} from "react-native-gesture-handler";

import { PhoneSticker } from "@/components/book/PhoneSticker";
import { glassSurface } from "@/components/Glass";
import { Scene } from "@/components/Scene";
import { SHARE_STAR, Sticker } from "@/components/Sticker";
import { Popup, PopupText } from "@/components/StickerPopup";
import {
  type ArtSticker as Art,
  backgroundArt,
  BACKGROUNDS,
  isCurrentSticker,
  dailyDesigns,
  dailyFor,
  dayId,
  earnedDays,
  MILESTONE_LIST,
  checkinsToNextPick,
  mergePackPicks,
  ownedPackStickers,
  packsFromOldRules,
  PACK_RULES_FROM,
  packStats,
  PACKS_START,
  challengeValue,
  earnedDaily,
  earnedMilestones,
  earnedUnlocks,
  unlockFor,
  fmtDay,
  isUnlocked,
  nextMilestone,
  type Pack,
  type PackProgress,
  PACKS,
  packStickers,
  stickerById,
  stickerScale,
  stickerDayOf,
} from "@/lib/book";
import {
  type Challenge,
  challengeLine,
  challengeTitle,
  type Entry,
  fetchChallenges,
  fetchEntries,
  joinChallenge,
  type MailRequest,
  markCompleted,
  myMail,
  progress,
} from "@/lib/challenges";
import { computeStreak, fetchAllEntries, HistoryEntry } from "@/lib/history";
import { currentScene } from "@/lib/scene";
import {
  fetchBook,
  markMailSeen,
  markNotesRead,
  myFriends,
  giftsForMe,
  giftsFromMe,
  giftStickerId,
  giveSticker,
  openStickerGift,
  type StickerGift,
  type Note,
  notesForMe,
  friendsBefore,
  notesSentCount,
  pushPage,
} from "@/lib/social";
import {
  type BookSettings,
  introSeen,
  MAX_PAGES,
  loadPage,
  loadSettings,
  markIntroSeen,
  PAGE_RATIO,
  STICKER_FRAC,
  type Placed,
  saveSettings,
  savePage,
} from "@/lib/stickerBook";
import { type StickerKind, stickerName } from "@/lib/stickers";
import { useAuthStore } from "@/store/useAuthStore";
import { haptic } from "@/lib/haptics";
import { trackBackgroundChanged, trackDecorPlaced, trackMailboxOpened, trackNoteOpened, trackPackStickerPicked, trackPackUnlocked, trackPackViewed, trackPagesAdded, trackPagesArranged, trackStickerPlaced, trackStickerResized } from "@/lib/analytics";


const dayKeyLocal = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** A thick arrow for the page-turn buttons. */
function Chevron({ dir, color }: { dir: "left" | "right"; color: string }) {
  return (
    <Svg width={ARROW * 0.47} height={ARROW * 0.47} viewBox="0 0 40 40">
      <Path d={dir === "left" ? "M25 8 L13 20 L25 32" : "M15 8 L27 20 L15 32"} stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** "3 more days", "1 more friend"… for a challenge that's partly done. */
function moreText(c: { kind: string }, n: number) {
  const unit =
    c.kind === "streak" ? (n === 1 ? "day" : "days") : c.kind === "total" ? (n === 1 ? "check-in" : "check-ins") : c.kind === "friends" ? (n === 1 ? "friend" : "friends") : n === 1 ? "note" : "notes";
  return `${n} more ${unit}`;
}
// Bigger collection stickers on phones, easier to grab (2026-12-11).
const TRAY = PHONE_LAYOUT ? 58 : 46;
const PURPLE = "#8E5CB8";
const INK = "#2E2416";
const SUB = "#6B5B44";

type Drag = { id: string; from: "tray" | "page" };
type Sheet = null | { type: "bg" } | { type: "packs" } | { type: "pack"; id: string } | { type: "all" } | { type: "mail" } | { type: "menu" } | { type: "challenges" } | { type: "add" } | { type: "arrange" } | { type: "challenge"; id: string } | { type: "give"; sticker?: string; friend?: string } | { type: "gift"; id: string };

/**
 * Sticker book (2026-12-07): an open book, two facing pages at a time, four
 * pages in all. Each spread can wear any background; stickers stay where
 * they were put. The collection under the book holds today's and past daily
 * stickers, milestones, and the stickers of the background's pack (blurred
 * until that pack is unlocked by its challenges).
 */
function StickerBook() {
  const pull = usePullRefresh();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const authInitialized = useAuthStore((s) => s.initialized);
  const scene = currentScene();
  const { width: winW, height: winH } = useWindowDimensions();

  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [settings, setSettings] = useState<BookSettings | null>(null);
  const [full, setFull] = useState(false);
  // Phones show one page at a time (2026-12-11): which side of the spread.
  const [side, setSide] = useState<0 | 1>(0);
  const pinchBase = useRef<number | null>(null);
  const scrollRef = useRef<any>(null);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    lockScroll = (on) => {
      scrollRef.current?.setNativeProps?.({ scrollEnabled: !on });
      setHeld(on);
    };
    return () => {
      lockScroll = () => {};
    };
  }, []);
  // 4 pages to start; "+ Add pages" adds two at a time, up to 10 (2026-12-09).
  const pageCount = Math.min(MAX_PAGES, Math.max(4, settings?.pages ?? 4));
  const SPREADS = pageCount / 2;
  const [social, setSocial] = useState<{ friends: number; notesSent: number }>({ friends: 0, notesSent: 0 });
  // Giving daily stickers to friends (2026-12-16).
  const [friendList, setFriendList] = useState<{ id: string; name: string }[]>([]);
  const [gotGifts, setGotGifts] = useState<StickerGift[]>([]);
  const [givenIds, setGivenIds] = useState<Set<string>>(new Set());
  const [donatedDays, setDonatedDays] = useState<Set<string>>(new Set());
  // Pack, milestone and party stickers given at the Soup Kitchen (migration 051).
  const [goneIds, setGoneIds] = useState<Set<string>>(new Set());
  const [giving, setGiving] = useState(false);
  const [giftNote, setGiftNote] = useState("");
  const [spread, setSpread] = useState(0);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  // A note just opened: shown big, ready to stick in the book.
  const [openedNote, setOpenedNote] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const params = useLocalSearchParams<{ pack?: string; challenge?: string; give?: string; gift?: string }>();
  // Opened from home's "N more days to unlock …": show that pack's challenges.
  const [sheet, setSheet] = useState<Sheet>(
    params.pack
      ? { type: "pack", id: params.pack }
      : params.challenge
        ? { type: "challenge", id: params.challenge }
        : params.give
          ? { type: "give", friend: params.give }
          : params.gift
            ? { type: "gift", id: params.gift }
            : null
  );
  const [editingTitle, setEditingTitle] = useState(false);
  const [showAllDaily, setShowAllDaily] = useState(false);
  // Phone layout A (2026-12-11): the collection shows one tab at a time.
  const [collTab, setCollTab] = useState("daily");
  const [justUnlocked, setJustUnlocked] = useState<Pack | null>(null);
  const [showIntro, setShowIntro] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [openMonth, setOpenMonth] = useState<number | null>(null);

  // Physical ★ challenges and notes (unchanged from before).
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [chEntries, setChEntries] = useState<Entry[]>([]);
  const [mail, setMail] = useState<MailRequest[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [friendNames, setFriendNames] = useState<Map<string, string>>(new Map());

  const rootRef = useRef<any>(null);
  const spreadRef = useRef<any>(null);
  const rootOrigin = useRef({ x: 0, y: 0 });
  const spreadRect = useRef({ x: 0, y: 0, w: 1, h: 1 });
  const ghost = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

  useEffect(() => {
    if (!user) return;
    introSeen(user.id).then((seen) => setShowIntro(!seen));
  }, [user]);

  useEffect(() => {
    if (!authInitialized || !user) return;
    let cancelled = false;
    Promise.all([
      fetchAllEntries(user.id),
      loadPage(user.id),
      fetchBook(user.id),
      loadSettings(user.id),
      myFriends(),
      notesSentCount(user.id, PACKS_START),
      fetchChallenges(),
      fetchEntries(user.id),
      myMail(user.id),
      notesForMe(user.id),
      giftsForMe(user.id),
      giftsFromMe(user.id),
      donatedStickerIds(),
      // The old pack rules only count friends and notes from before they ended (2026-12-26).
      friendsBefore(user.id, PACK_RULES_FROM),
      notesSentCount(user.id, PACKS_START, PACK_RULES_FROM),
          ]).then(([r, local, remote, savedSettings, fs, sent, cs, es, m, ns, gin, gout, donatedIds, oldFriends, oldSent]) => {
      // Given at the Soup Kitchen: daily stickers by day, others by id (2026-12-26).
      const donated = new Set([...donatedIds].map((x) => stickerDayOf(x)).filter((x): x is string => !!x));
      let st = savedSettings;
      if (cancelled) return;
      setEntries(r);
      const remotePlaced = remote?.placed ?? [];
      // Old feeling stickers aren't part of the sticker book any more: take them off.
      const rawPlaced = remotePlaced.length ? remotePlaced : local;
      // A daily sticker given to a friend, or donated at the Soup Kitchen
      // (2026-12-17), leaves this book, page included.
      const gave = new Set(gout.map((g) => g.sticker));
      setGoneIds(donatedIds);
      const isDonated = (id: string) => {
        if (donatedIds.has(id)) return true;
        const d = stickerDayOf(id);
        return !!d && donated.has(d);
      };
      setDonatedDays(donated);
      const placedNow = rawPlaced.filter((x) => isCurrentSticker(x.id) && !gave.has(x.id) && !isDonated(x.id));
      for (const x of placedNow) if (x.note) registerNote(x.id, x.note);
      let cleaned = placedNow.length !== rawPlaced.length;
      setPlaced(placedNow);
      savedPlaced.current = placedNow;
      setUndo([]);
      // Settings synced from another device win over this device's copy.
      if (remote?.settings) {
        const rs = remote.settings;
        st = {
          ...st,
          title: rs.title ?? st.title,
          bgs: rs.bgs ?? st.bgs,
          pages: Math.max(rs.pages ?? 4, st.pages ?? 4),
          privatePages: st.privatePages ?? rs.privatePages,
          share: st.share ?? rs.share,
          picks: { ...(rs.picks ?? {}), ...(st.picks ?? {}) },
          earned: [...new Set([...(rs.earned ?? []), ...st.earned])],
          done: [...new Set([...(rs.done ?? []), ...st.done])],
          opened: st.opened || rs.opened ? [...new Set([...(rs.opened ?? []), ...(st.opened ?? [])])] : undefined,
          packPicks: mergePackPicks(rs.packPicks, st.packPicks),
        };
        void saveSettings(user.id, st);
      }
      const friends = fs.filter((f) => f.status === "accepted").length;
      setSocial({ friends, notesSent: sent });
      setFriendNames(new Map(fs.map((f) => [f.id, f.name])));
      setFriendList(fs.filter((f) => f.status === "accepted").map((f) => ({ id: f.id, name: f.name })));
      setGotGifts(gin);
      setGivenIds(new Set(gout.map((g) => g.sticker)));
      setChallenges(cs);
      setChEntries(es);
      setMail(m);
      // Each note becomes a card sticker with its words, sender and date.
      for (const n of ns) registerNote(`note:${n.id}`, noteInfoFor(n, fs.find((f) => f.id === n.from_user)?.name));
      setNotes(ns);
      // Notes stay sealed until tapped open (2026-12-09).
      // Remember challenges finished so far, and packs whose challenges are all done.
      const p: PackProgress = { ...packStats(r), friends, notesSent: sent };
      const nowDone = PACKS.flatMap((pk) => pk.challenges).filter((c) => !st.done.includes(c.id) && challengeValue(c, p, st.done) >= c.goal);
      const done = [...st.done, ...nowDone.map((c) => c.id)];
      // First time under the new rules (2026-12-21): packs already finished stay whole.
      const firstTime = !st.opened;
      // Friends and notes count as of Dec 22 too, so a friend added later can't
      // open a whole pack under the old rules (2026-12-26).
      const earned = firstTime ? [...new Set([...st.earned, ...packsFromOldRules(r, oldFriends, oldSent)])] : st.earned;
      const had = [...earned, ...(st.opened ?? [])];
      const fresh = PACKS.filter((pk) => !had.includes(pk.id) && isUnlocked(pk, p, [], done));
      const next = { ...st, done, earned, opened: [...(st.opened ?? []), ...fresh.map((x) => x.id)] };
      const changed = firstTime || nowDone.length > 0 || fresh.length > 0;
      setSettings(next);
      if (changed) void saveSettings(user.id, next);
      if (fresh.length) {
        haptic.win();
        for (const f of fresh) trackPackUnlocked({ pack: f.id });
        setJustUnlocked(fresh[0]);
      }
      // Pack stickers this person doesn't have come off the pages.
      const mine = new Set(PACKS.flatMap((pk) => ownedPackStickers(pk.id, next.earned, next.packPicks)).map((x) => x.id));
      const kept = placedNow.filter((x) => !x.id.startsWith("pack:") || mine.has(x.id));
      if (kept.length !== placedNow.length) {
        placedNow.splice(0, placedNow.length, ...kept);
        setPlaced(kept);
        savedPlaced.current = kept;
        cleaned = true;
      }
      if (cleaned) void savePage(user.id, placedNow);
      // Keep the server copy current (layout + settings).
      // (Skip when the server couldn't be read and there's nothing local, so a
      // failed fetch never wipes the saved layout.)
      if ((remote !== null || local.length > 0) && (changed || cleaned || !remote?.settings || (!remotePlaced.length && local.length))) void pushPage(user.id, placedNow, next);
    });
    return () => {
      cancelled = true;
    };
  }, [authInitialized, user]);

  // Stickers that left my book: donated at the party, or given to a friend (2026-12-28).
  const gone = useMemo(() => new Set([...goneIds, ...givenIds]), [goneIds, givenIds]);
  const progressNow: PackProgress | null = useMemo(() => (entries ? { ...packStats(entries), ...social } : null), [entries, social]);
  const daily = useMemo(
    () =>
      earnedDaily(entries ?? [], settings?.picks).filter((s) => {
        const d = stickerDayOf(s.id);
        return !givenIds.has(s.id) && !(d && donatedDays.has(d));
      }),
    [entries, settings?.picks, givenIds, donatedDays]
  );
  // Gifts from friends: opened ones are stickers like any other.
  const giftArts = useMemo(
    () => gotGifts.filter((g) => g.opened_at).map((g) => stickerById(giftStickerId(g))).filter((a): a is NonNullable<typeof a> => !!a && !givenIds.has(a.id)),
    [gotGifts, givenIds]
  );
  const wrappedGifts = gotGifts.filter((g) => !g.opened_at);
  // Sticker Party stickers (2026-12-16): earned at the party, kept like any other.
  const [partyIds, setPartyIds] = useState<string[]>([]);
  useEffect(() => {
    if (user && !user.is_anonymous) void myPartyStickers().then(setPartyIds).catch(() => {});
  }, [user]);
  const partyArts = useMemo(() => partyIds.filter((id) => !gone.has(id)).map((id) => stickerById(id)).filter((a): a is NonNullable<typeof a> => !!a), [partyIds, gone]);
  // The survey thank-you sticker (2026-12-28), guests included.
  const [surveyDone, setSurveyDone] = useState(false);
  useEffect(() => {
    if (user) void answeredSurvey().then((d) => setSurveyDone(!!d)).catch(() => {});
  }, [user]);
  const surveyArts = useMemo(() => (surveyDone && !gone.has(SURVEY_STICKER_ID) ? [stickerById(SURVEY_STICKER_ID)].filter((a): a is NonNullable<typeof a> => !!a) : []), [surveyDone, gone]);
  const curStreak = useMemo(() => computeStreak(entries ?? []), [entries]);
  // Decor, letters and numbers are earned through rare special reward choices.
  const ownedDecor = useMemo(() => new Set(earnedUnlocks(entries ?? [], settings?.picks).map((u) => u.kind)), [entries, settings?.picks]);
  const nextDecor = useMemo(() => {
    const t = new Date();
    t.setDate(t.getDate() + 1);
    return unlockFor(entries ?? [], settings?.picks, t);
  }, [entries, settings?.picks]);
  const milestones = useMemo(() => earnedMilestones(entries ?? []).filter((x) => !goneIds.has(x.id)), [entries, goneIds]);
  const onPage = new Set(placed.map((p) => p.id));
  const unlocked = (pk: Pack) => isUnlocked(pk, progressNow, settings?.earned ?? [], settings?.done ?? [], settings?.opened ?? []);
  // Pack stickers are picked one at a time (2026-12-21), except in packs earned whole before that.
  const owned = (packId: string) => ownedPackStickers(packId, settings?.earned ?? [], settings?.packPicks).filter((x) => !gone.has(x.id));
  // What I can give a friend (2026-12-28): every sticker that is mine alone. Not
  // notes, milestones or decor (decor is reusable, so it can't move).
  const giftable = useMemo(
    () => [...daily, ...PACKS.flatMap((pk) => owned(pk.id)), ...partyArts, ...surveyArts, ...giftArts],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [daily, partyArts, surveyArts, giftArts, settings?.earned, settings?.packPicks, gone]
  );
  const canGive = (id: string) => /^(daily|pack|party|survey|gift):/.test(id);
  const canPickFrom = (pk: Pack) => unlocked(pk) && owned(pk.id).length < packStickers(pk.id).length;
  const toNextPick = checkinsToNextPick(progressNow?.total ?? 0, settings?.packPicks);
  const pickReady = !!progressNow && toNextPick === 0 && PACKS.some(canPickFrom);
  const [picking, setPicking] = useState<string | null>(null);

  // ── Physical ★ challenges (kept as they were) ──────────────────────────
  const entryFor = (id: string) => chEntries.find((e) => e.challenge_id === id);
  const prog = new Map(challenges.map((c) => [c.id, progress(c, entryFor(c.id), entries ?? [])]));
  useEffect(() => {
    if (!user) return;
    const finished = challenges.filter((c) => {
      const e = entryFor(c.id);
      return e && !e.completed_at && prog.get(c.id)?.done;
    });
    if (!finished.length) return;
    Promise.all(finished.map((c) => markCompleted(user.id, c.id))).then(() => fetchEntries(user.id).then(setChEntries));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenges, chEntries, entries, user]);
  const claimed = new Set(mail.map((m) => m.challenge_id));
  const mailFor = (id: string) => mail.find((m) => m.challenge_id === id);
  const physical = challenges.filter((c) => c.reward !== "digital");
  const join = async (c: Challenge) => {
    if (!user) return;
    if (await joinChallenge(user.id, c.id)) setChEntries(await fetchEntries(user.id));
  };

  // ── Saving ──────────────────────────────────────────────────────────────
  // Undo (2026-12-24): each saved change keeps the page as it was before, up to 30 steps.
  const savedPlaced = useRef<Placed[] | null>(null);
  const [undo, setUndo] = useState<Placed[][]>([]);
  const persist = (raw: Placed[], fromUndo = false) => {
    // Note stickers carry their words, so friends see the message too.
    const next = raw.map((p) => (p.id.startsWith("note:") && !p.note && noteInfo(p.id) ? { ...p, note: noteInfo(p.id) } : p));
    const before = savedPlaced.current;
    if (!fromUndo && before && JSON.stringify(before) !== JSON.stringify(next)) setUndo((u) => [...u.slice(-29), before]);
    savedPlaced.current = next;
    setPlaced(next);
    if (user) {
      void savePage(user.id, next);
      void pushPage(user.id, next, settings);
    }
  };
  const undoLast = () => {
    const prev = undo[undo.length - 1];
    if (!prev) return;
    haptic.tap();
    setUndo(undo.slice(0, -1));
    setSelected(null);
    persist(prev, true);
  };
  const updateSettings = (s: BookSettings) => {
    setSettings(s);
    if (user) {
      void saveSettings(user.id, s);
      void pushPage(user.id, placed, s);
    }
  };

  // Keep the chosen pack sticker. The count to the next one starts over.
  const keepPick = () => {
    if (!picking || !settings || !progressNow || !pickReady) return;
    haptic.win();
    trackPackStickerPicked({ pack: picking.split(":")[1] });
    updateSettings({ ...settings, packPicks: [...(settings.packPicks ?? []), { id: picking, at: progressNow.total }] });
    setPicking(null);
  };

  // Moving a page (2026-12-15): its stickers, privacy and per-friend sharing
  // go with it, untouched. Backgrounds belong to each pair of pages, so they
  // stay where they are.
  // Arrange pages (2026-12-16 analytics): count moves, send once when the sheet closes.
  const arrangeMoves = useRef(0);
  const lastSheet = useRef<Sheet>(null);
  useEffect(() => {
    if (lastSheet.current?.type === "arrange" && sheet?.type !== "arrange" && arrangeMoves.current > 0) {
      trackPagesArranged({ moves: arrangeMoves.current });
      arrangeMoves.current = 0;
    }
    lastSheet.current = sheet;
  }, [sheet]);
  const movePage = (from: number, to: number) => {
    arrangeMoves.current += 1;
    if (!settings || to < 0 || to >= pageCount || from === to) return;
    haptic.tap();
    const order = Array.from({ length: pageCount }, (_, i) => i);
    order.splice(to, 0, order.splice(from, 1)[0]);
    const where = (old: number) => order.indexOf(old);
    const nextPlaced = placed.map((p) => (p.page < pageCount ? { ...p, page: where(p.page) } : p));
    const nextSettings: BookSettings = {
      ...settings,
      privatePages: (settings.privatePages ?? []).map(where).sort((a, b) => a - b),
      share: settings.share
        ? Object.fromEntries(Object.entries(settings.share).map(([f, pages]) => [f, pages.map(where).sort((a, b) => a - b)]))
        : settings.share,
    };
    setPlaced(nextPlaced);
    setSettings(nextSettings);
    if (user) {
      void savePage(user.id, nextPlaced);
      void saveSettings(user.id, nextSettings);
      void pushPage(user.id, nextPlaced, nextSettings);
    }
  };

  // ── Sizes ───────────────────────────────────────────────────────────────
  // The collection always stays on screen on computers (2026-12-16), so a
  // sticker never has to be found by scrolling down and dragged back up.
  // Most windows: a panel beside the book (the book shrinks to fit).
  // Narrow windows: a dock along the bottom of the screen.
  const WIDE_PANEL = Math.min(380, Math.max(280, Math.floor(winW * 0.3)));
  const WIDE = !IS_PHONE && !full && winW >= 720;
  const DOCK = !IS_PHONE && !full && !WIDE;
  const DOCK_H = Math.round(winH * 0.36);
  const bookArea = WIDE ? Math.min(760, winW - WIDE_PANEL - 24 - 24) : Math.min(winW, 760);
  const wideLeft = WIDE ? Math.max(0, Math.floor((winW - WIDE_PANEL - 24 - bookArea) / 2)) : 0;
  // Full screen (phones, 2026-12-09): the book takes the whole screen.
  // Phone layout A (2026-12-11): the book runs nearly edge to edge.
  // One page shape everywhere (2026-12-15): 3 wide by 4 tall. Phones show one
  // page, computers two side by side; stickers are a share of the page width,
  // so a book looks the same on every screen.
  const maxW = ONE ? winW - (IS_PHONE ? 16 : 28) : full ? Math.floor((winW - 40) / 2) : Math.floor((bookArea - 40 - 14) / 2);
  const maxH = full ? winH - (ONE ? 170 : 200) : ONE ? winH - (IS_PHONE ? 300 : 330) : DOCK ? winH - DOCK_H - 150 : winH * 0.68;
  const pageW = Math.max(200, Math.floor(Math.min(maxW, maxH / PAGE_RATIO)));
  const pageH = Math.round(pageW * PAGE_RATIO);
  // Phones draw stickers a little bigger, so a page holds fewer, clearer ones (2026-12-24).
  const placedSize = Math.max(30, Math.round(pageW * STICKER_FRAC * (IS_PHONE ? 1.15 : 1)));

  // Phones (2026-12-24, second pass): two fingers anywhere on the page size and
  // turn a sticker. It's the picked one, or else the one nearest the fingers.
  const pinchTarget = useSharedValue("");
  const pinchScale = useSharedValue(1);
  const pinchTurn = useSharedValue(0);
  const pinchLive = useSharedValue(0);
  const pinchShared = { target: pinchTarget, scale: pinchScale, turn: pinchTurn };
  const pickPinchTarget = (fx: number, fy: number) => {
    const here = placed.filter((p) => (ONE ? p.page === spread * 2 + side : Math.floor(p.page / 2) === spread));
    let id = selected && here.some((p) => p.id === selected) ? selected : "";
    if (!id) {
      // The sticker under the fingers wins; otherwise the one whose edge is
      // closest, so a tall thin one like a bottle is easy to catch (2026-12-25).
      let best = Infinity;
      for (const p of here) {
        const b = artBox(p.id, placedSize * (p.size ?? 1), p.w ?? 1);
        const ex = Math.max(0, Math.abs(p.x * pageW - fx) - b.w / 2);
        const ey = Math.max(0, Math.abs(p.y * pageH - fy) - b.h / 2);
        const d = Math.hypot(ex, ey) * 1000 + b.w * b.h / 1000;
        if (d < best) {
          best = d;
          id = p.id;
        }
      }
    }
    if (id) {
      lockScroll(true);
      haptic.tap();
      setSelected(id);
    }
    pinchTarget.value = id;
  };
  const endPinch = (scale: number, rad: number) => {
    const id = pinchTarget.value;
    lockScroll(false);
    if (id) commitPhone(id, 0, 0, scale, (rad * 180) / Math.PI);
    requestAnimationFrame(() => {
      pinchTarget.value = "";
      pinchScale.value = 1;
      pinchTurn.value = 0;
    });
  };
  const pinchStart = (e: { focalX?: number; focalY?: number; anchorX?: number; anchorY?: number }) => {
    "worklet";
    pinchLive.value += 1;
    if (pinchLive.value === 1) runOnJS(pickPinchTarget)(e.focalX ?? e.anchorX ?? 0, e.focalY ?? e.anchorY ?? 0);
  };
  const pinchEnd = () => {
    "worklet";
    pinchLive.value = Math.max(0, pinchLive.value - 1);
    if (pinchLive.value === 0) runOnJS(endPinch)(pinchScale.value, pinchTurn.value);
  };
  // Safety net (2026-12-25): when both fingers are off the page, the pinch is over.
  const pinchDone = () => {
    "worklet";
    if (pinchLive.value > 0) {
      pinchLive.value = 0;
      runOnJS(endPinch)(pinchScale.value, pinchTurn.value);
    }
  };
  const pagePinch = usePinchGesture({
    enabled: IS_PHONE,
    onActivate: pinchStart,
    onUpdate: (e) => {
      "worklet";
      pinchScale.value = Math.min(4, Math.max(0.15, e.scale));
    },
    onDeactivate: pinchEnd,
    onFinalize: pinchDone,
  });
  const pageTurn = useRotationGesture({
    enabled: IS_PHONE,
    onActivate: pinchStart,
    onUpdate: (e) => {
      "worklet";
      pinchTurn.value = e.rotation;
    },
    onDeactivate: pinchEnd,
    onFinalize: pinchDone,
  });
  const pageTwoFinger = useSimultaneousGestures(pagePinch, pageTurn);

  // ── Dragging ────────────────────────────────────────────────────────────
  const measure = () => {
    if (Platform.OS === "web") {
      // Read positions straight from the page so a scroll never leaves them stale.
      const root = rootRef.current as unknown as HTMLElement | null;
      const sp = spreadRef.current as unknown as HTMLElement | null;
      if (root?.getBoundingClientRect) {
        const r = root.getBoundingClientRect();
        rootOrigin.current = { x: r.left, y: r.top };
      }
      if (sp?.getBoundingClientRect) {
        const r = sp.getBoundingClientRect();
        spreadRect.current = { x: r.left, y: r.top, w: r.width, h: r.height };
      }
      return;
    }
    rootRef.current?.measureInWindow((x: number, y: number) => (rootOrigin.current = { x, y }));
    spreadRef.current?.measureInWindow((x: number, y: number, w: number, h: number) => (spreadRect.current = { x, y, w, h }));
  };
  // A sticker already on a page keeps its size and angle while dragged (2026-12-10).
  const dragK = useRef(1);
  const at = (px: number, py: number) => {
    const half = (placedSize * dragK.current) / 2;
    return { x: px - rootOrigin.current.x - half, y: py - rootOrigin.current.y - half };
  };
  const startDrag = (d: Drag, px: number, py: number) => {
    measure();
    dragK.current = d.from === "page" ? (placed.find((p) => p.id === d.id)?.size ?? 1) : 1;
    ghost.setValue(at(px, py));
    setDrag(d);
    setInfo(null);
    if (d.from === "tray") setSelected(null);
  };
  const moveDrag = (px: number, py: number) => ghost.setValue(at(px, py));
  const endDrag = (d: Drag, px: number, py: number) => {
    measure();
    const r = spreadRect.current;
    const inside = px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    const rest = placed.filter((p) => p.id !== d.id);
    if (inside) {
      // One page on phones: it lands on the page on screen.
      const half = ONE ? r.w : r.w / 2;
      const hit = ONE ? side : px < r.x + half ? 0 : 1;
      const x = Math.min(0.97, Math.max(0.03, (px - r.x - (ONE ? 0 : hit) * half) / half));
      const y = Math.min(0.97, Math.max(0.03, (py - r.y) / r.h));
      const old = placed.find((p) => p.id === d.id);
      haptic.press();
      if (!old) trackStickerPlaced({ kind: d.id.split(":")[0], from: "drag" });
      // Keep its size and note words when it's moved (2026-12-09 fix).
      persist([...rest, { ...(old ?? {}), id: d.id, page: spread * 2 + hit, x, y, rot: old?.rot ?? Math.round(Math.random() * 14 - 7) }]);
    } else if (d.from === "page") {
      persist(rest);
    }
    setDrag(null);
  };

  // ── Place everything from the collection onto the pages ────────────────
  // One section at a time (2026-12-16): each pack, Daily, Milestones, Notes.
  const placeIds = (ids: string[], section: string) => {
    trackStickerPlaced({ kind: section, from: "place_all" });
    const waiting = ids.filter((id, i, arr) => !onPage.has(id) && arr.indexOf(id) === i);
    if (!waiting.length) return;
    // Pages in order starting with the two on screen.
    const order = Array.from({ length: SPREADS * 2 }, (_, i) => (spread * 2 + i) % (SPREADS * 2));
    const next = [...placed];
    const cols = 3;
    const rows = 4;
    let w = 0;
    for (const page of order) {
      for (let r = 0; r < rows && w < waiting.length; r++) {
        for (let c = 0; c < cols && w < waiting.length; c++) {
          const x = (c + 0.5) / cols + (Math.random() - 0.5) * 0.08;
          const y = (r + 0.5) / rows + (Math.random() - 0.5) * 0.06;
          // Leave room around stickers already on this page.
          if (next.some((p) => p.page === page && Math.hypot(p.x - x, (p.y - y) * 1.4) < 0.2)) continue;
          next.push({ id: waiting[w++], page, x, y, rot: Math.round(Math.random() * 16 - 8) });
        }
      }
    }
    persist(next);
    setSelected(null);
  };

  // Computer (2026-12-15): clicking anywhere else puts the sticker down, and
  // the arrow keys nudge it (Shift for bigger steps).
  const placedRef = useRef(placed);
  placedRef.current = placed;
  useEffect(() => {
    if (Platform.OS !== "web" || !selected) return;
    const doc = (globalThis as unknown as { document?: Document }).document;
    if (!doc) return;
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t?.closest?.("#sel-sticker, #sticker-tools")) setSelected(null);
    };
    let moved = false;
    const key = (e: KeyboardEvent) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (e.key === "Escape") return setSelected(null);
      if (!d) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      e.preventDefault();
      const step = e.shiftKey ? 0.04 : 0.008;
      moved = true;
      setPlaced(
        placedRef.current.map((p) =>
          p.id === selected ? { ...p, x: Math.min(0.99, Math.max(0.01, p.x + d[0] * step)), y: Math.min(0.99, Math.max(0.01, p.y + d[1] * step)) } : p
        )
      );
    };
    const up = (e: KeyboardEvent) => {
      if (moved && e.key.startsWith("Arrow")) {
        moved = false;
        persist(placedRef.current);
      }
    };
    doc.addEventListener("pointerdown", down, true);
    doc.addEventListener("keydown", key);
    doc.addEventListener("keyup", up);
    return () => {
      doc.removeEventListener("pointerdown", down, true);
      doc.removeEventListener("keydown", key);
      doc.removeEventListener("keyup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  // ── Turning a placed sticker ────────────────────────────────────────────
  const setRot = (id: string, rot: number, save: boolean) => {
    const norm = Math.round(((rot % 360) + 540) % 360) - 180; // keep within -180..180
    const next = placed.map((p) => (p.id === id ? { ...p, rot: norm } : p));
    if (save) persist(next);
    else setPlaced(next);
  };
  // Making a placed sticker bigger or smaller (2026-12-09).
  const setSizeTo = (id: string, k: number, save: boolean) => {
    if (save) trackStickerResized({ how: pinchBase.current !== null ? "pinch" : "handle" });
    const size = Math.round(Math.min(2.5, Math.max(0.2, k)) * 100) / 100;
    const next = placed.map((p) => (p.id === id ? { ...p, size } : p));
    if (save) persist(next);
    else setPlaced(next);
  };
  // Two fingers (2026-12-19): size and turn change together, so set both at once.
  const setXform = (id: string, k: number, rot: number, save: boolean) => {
    if (save) trackStickerResized({ how: "pinch" });
    const size = Math.round(Math.min(2.5, Math.max(0.2, k)) * 100) / 100;
    const norm = Math.round(((rot % 360) + 540) % 360) - 180;
    const next = placed.map((p) => (p.id === id ? { ...p, size, rot: norm } : p));
    if (save) persist(next);
    else setPlaced(next);
  };
  // Phones: a picked sticker holds the book still until you tap the page to put it down.
  const twoFinger = useRef<{ k: number; rot: number } | null>(null);
  const onTwoFinger = (id: string, ratio: number, deg: number, done: boolean) => {
    const p = placed.find((x) => x.id === id);
    if (!p) return;
    if (twoFinger.current === null) twoFinger.current = { k: p.size ?? 1, rot: p.rot };
    const base = twoFinger.current;
    setXform(id, base.k * ratio, base.rot + deg, done);
    if (done) twoFinger.current = null;
  };
  // Phones (2026-12-24): one gesture on a sticker moved, sized and turned it.
  const commitPhone = (id: string, dx: number, dy: number, scale: number, deg: number) => {
    const next = placed.map((q) => {
      if (q.id !== id) return q;
      const size = Math.round(Math.min(2.5, Math.max(0.2, (q.size ?? 1) * scale)) * 100) / 100;
      const rot = Math.round((((q.rot + deg) % 360) + 540) % 360) - 180;
      return {
        ...q,
        x: Math.min(0.98, Math.max(0.02, q.x + dx / pageW)),
        y: Math.min(0.98, Math.max(0.02, q.y + dy / pageH)),
        size,
        rot,
      };
    });
    if (Math.abs(scale - 1) > 0.02 || Math.abs(deg) > 1) trackStickerResized({ how: "pinch" });
    persist(next);
  };
  // Phones: slide the picked sticker by a finger's movement anywhere on the page.
  const panBase = useRef<{ x: number; y: number } | null>(null);
  const panPicked = (id: string, dx: number, dy: number, done: boolean) => {
    const p = placed.find((x) => x.id === id);
    if (!p) return;
    if (!panBase.current) panBase.current = { x: p.x, y: p.y };
    const b = panBase.current;
    const x = Math.min(0.98, Math.max(0.02, b.x + dx / pageW));
    const y = Math.min(0.98, Math.max(0.02, b.y + dy / pageH));
    const next = placed.map((q) => (q.id === id ? { ...q, x, y } : q));
    if (done) {
      panBase.current = null;
      persist(next);
    } else setPlaced(next);
  };
  const setSize = (id: string, by: number) => {
    trackStickerResized({ how: "buttons" });
    const next = placed.map((p) => {
      if (p.id !== id) return p;
      const size = Math.round(Math.min(2.5, Math.max(0.2, (p.size ?? 1) + by)) * 100) / 100;
      return { ...p, size };
    });
    persist(next);
  };
  const centerOf = (p: Placed) => {
    measure();
    const r = spreadRect.current;
    return { x: r.x + (p.page % 2) * (pageW + 2) + p.x * pageW, y: r.y + p.y * pageH };
  };

  const openNote = (id: string) => {
    trackNoteOpened();
    haptic.win();
    setOpenedNote(`note:${id}`);
    const now = new Date().toISOString();
    setNotes((all) => all.map((n) => (n.id === id && !n.read_at ? { ...n, read_at: now } : n)));
    void markNotesRead([id]);
  };

  const describe = (id: string) => {
    if (id.startsWith("note:")) {
      const n = notes.find((x) => `note:${x.id}` === id);
      if (n && !n.read_at) openNote(n.id);
      return n ? `"${n.body}" · from ${friendNames.get(n.from_user) ?? "a friend"} · ${fmtDay(new Date(n.created_at))}` : "A note from a friend";
    }
    const a = stickerById(id);
    if (a) {
      const ms = milestones.find((m) => m.id === id);
      return [a.name, a.how, ms?.date ? fmtDay(ms.date) : null].filter(Boolean).join(" · ");
    }
    return stickerName(id as StickerKind);
  };

  // ── Background of a page ────────────────────────────────────────────────
  // A pack's background is earned with the pack (2026-12-09). Until then a
  // page set to it shows Grid.
  const bgOpen = (id: string) => {
    const pk = PACKS.find((x) => x.id === BACKGROUNDS.find((b) => b.id === id)?.pack);
    return !pk || unlocked(pk);
  };
  // Pages with no chosen background are plain paper (2026-12-24, calmer pass).
  const chosenBg = settings?.bgs[spread] ?? "blank";
  const bgId = bgOpen(chosenBg) ? chosenBg : "grid";
  const renderBg = (side: 0 | 1) => {
    const art = backgroundArt(bgId);
    if (art)
      return (
        <View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: side ? -(pageW + 2) : 0, width: pageW * 2 + 2, opacity: 0.5 }}>
          <SvgXml xml={art.replace("<svg ", '<svg preserveAspectRatio="xMidYMid slice" ')} width={pageW * 2 + 2} height={pageH} />
        </View>
      );
    if (bgId === "grid")
      return (
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, ...(Platform.OS === "web" ? ({ backgroundImage: "radial-gradient(#E9DDC8 1px, transparent 1.2px)", backgroundSize: "16px 16px" } as object) : {}) }}
        />
      );
    return null;
  };

  const isPrivate = (n: number) => !!settings?.privatePages?.includes(n);
  const togglePrivate = (n: number) => {
    if (!settings) return;
    haptic.tap();
    const cur = new Set(settings.privatePages ?? []);
    if (cur.has(n)) cur.delete(n);
    else cur.add(n);
    updateSettings({ ...settings, privatePages: [...cur].sort((a, b) => a - b) });
  };

  const renderPage = (side: 0 | 1) => {
    const n = spread * 2 + side;
    return (
      <View
        style={{
          width: pageW,
          height: pageH,
          overflow: "hidden",
          backgroundColor: bgId === "blank" ? "#FFFBF4" : "#FFF9EE",
          borderTopLeftRadius: side && !ONE ? 3 : 14,
          borderBottomLeftRadius: side && !ONE ? 3 : 14,
          borderTopRightRadius: side || ONE ? 14 : 3,
          borderBottomRightRadius: side || ONE ? 14 : 3,
        }}
      >
        {renderBg(side)}
        {/* Tapping the page itself puts the sticker down (2026-12-15). */}
        <Pressable accessible={false} onPress={() => setSelected(null)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
        <Text pointerEvents="none" style={{ position: "absolute", bottom: 6, [side ? "right" : "left"]: 10, fontSize: 10, fontWeight: "600", color: "#9A8B76" }}>
          {n + 1}
        </Text>
      </View>
    );
  };

  // Stickers sit in one layer over both pages, so one placed on the fold
  // shows whole instead of being cut in half by the page edge.
  const renderPlaced = () => (
    <View pointerEvents="box-none" style={{ position: "absolute", top: 0, left: 0, width: ONE ? pageW : pageW * 2 + 2, height: pageH }}>
      {/* Phones (2026-12-19): with a sticker picked, pinch or twist anywhere on
          the page to size or turn it, so fingers don't have to fit on it.
          A tap on the empty page puts it down. */}
      {placed
        .filter((p) => (ONE ? p.page === spread * 2 + side : Math.floor(p.page / 2) === spread))
        // Decor sits behind stickers, so a frame goes around one (2026-12-15).
        .sort((a, b) => Number(isDecor(b.id)) - Number(isDecor(a.id)))
        .map((p) => {
          const k = p.size ?? 1;
          const box = artBox(p.id, placedSize * k, p.w ?? 1);
          const pos = {
            position: "absolute" as const,
            left: (ONE ? 0 : (p.page % 2) * (pageW + 2)) + p.x * pageW - box.w / 2,
            top: p.y * pageH - box.h / 2,
          };
          if (IS_PHONE)
            return (
              <Fragment key={p.id}>
              <PhoneSticker
                id={p.id}
                pinch={pinchShared}
                locked={!!selected && selected !== p.id && placed.some((q) => q.id === selected && q.page === p.page)}
                picked={selected === p.id}
                rot={p.rot}
                style={pos}
                onStart={() => haptic.tap()}
                onCommit={(dx, dy, sc, deg) => commitPhone(p.id, dx, dy, sc, deg)}
                onTap={() => {
                  setSelected(selected === p.id ? null : p.id);
                  setInfo(p.id.startsWith("note:") ? describe(p.id) : isDecor(p.id) ? null : (stickerById(p.id)?.name ?? null));
                }}
              >
                <View>
                  <ArtSticker id={p.id} size={Math.round(placedSize * k)} wide={p.w} bare />
                  {selected === p.id && (
                    <View
                      pointerEvents="none"
                      style={{ position: "absolute", top: -6, left: -6, right: -6, bottom: -6, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: PURPLE }}
                    />
                  )}
                </View>
              </PhoneSticker>
              {selected === p.id && (() => {
                // A small bar floats above the picked sticker (2026-12-24).
                const deco = isDecor(p.id);
                const strip = deco && !![...DECOR, ...PACK_DECOR].find((d) => p.id.startsWith(`decor:${d.kind}:`))?.stretch;
                const tools: { icon: string; label: string; on: () => void; danger?: boolean }[] = [
                  ...(strip ? [{ icon: "↔", label: "Wider", on: () => setWide(p.id, 0.4) }, { icon: "↕", label: "Narrower", on: () => setWide(p.id, -0.4) }] : []),
                  ...(deco ? [{ icon: "⧉", label: "Copy", on: () => copyDecor(p.id) }] : []),
                  ...(canGive(p.id) ? [{ icon: "🎁", label: "Give to a friend", on: () => setSheet({ type: "give", sticker: p.id }) }] : []),
                  { icon: "🗑", label: deco ? "Remove" : "Take off the page", on: () => removePlaced(p.id), danger: true },
                  { icon: "✓", label: "Done", on: () => setSelected(null) },
                ];
                const barW = tools.length * 44 + 8;
                const above = pos.top - 54 >= 0;
                return (
                  <View
                    style={{
                      position: "absolute",
                      left: Math.min(Math.max(4, pos.left + box.w / 2 - barW / 2), pageW - barW - 4 + (ONE ? 0 : (p.page % 2) * (pageW + 2))),
                      top: above ? pos.top - 54 : pos.top + box.h + 10,
                      width: barW,
                      height: 46,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 23,
                      backgroundColor: "rgba(255,250,242,0.98)",
                      borderWidth: 1,
                      borderColor: "rgba(60,30,60,0.12)",
                      shadowColor: "#3C1E3C",
                      shadowOpacity: 0.2,
                      shadowRadius: 8,
                      shadowOffset: { width: 0, height: 3 },
                    }}
                  >
                    {tools.map((t) => (
                      <Pressable
                        key={t.label}
                        onPress={() => {
                          haptic.tap();
                          t.on();
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={t.label}
                        hitSlop={4}
                        style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
                      >
                        <Text style={{ fontSize: 19, color: t.danger ? "#B0503F" : t.label === "Done" ? PURPLE : INK, fontWeight: "700" }}>{t.icon}</Text>
                      </Pressable>
                    ))}
                  </View>
                );
              })()}
              </Fragment>
            );
          return (
            <Draggable
              key={p.id}
              drag={{ id: p.id, from: "page" }}
              hidden={drag?.id === p.id}
              onStart={startDrag}
              onMove={moveDrag}
              onEnd={endDrag}
              armed={!IS_PHONE || selected === p.id}
              onPinch={(ratio, done, deg) => {
                if (selected !== p.id) setSelected(p.id);
                onTwoFinger(p.id, ratio, deg, done);
              }}
              onTap={() => {
                setSelected(selected === p.id ? null : p.id);
                // On the page, just the name (2026-12-16); the full description
                // stays in the collection. Notes still show their words.
                setInfo(p.id.startsWith("note:") ? describe(p.id) : isDecor(p.id) ? null : (stickerById(p.id)?.name ?? null));
              }}
              style={{
                position: "absolute",
                left: (ONE ? 0 : (p.page % 2) * (pageW + 2)) + p.x * pageW - box.w / 2,
                top: p.y * pageH - box.h / 2,
                transform: [{ rotate: `${p.rot}deg` }],
              }}
            >
              <View nativeID={selected === p.id ? "sel-sticker" : undefined}>
              <HoverName name={selected === p.id || drag ? undefined : isDecor(p.id) ? undefined : (stickerById(p.id)?.name ?? undefined)}>
                <ArtSticker id={p.id} size={Math.round(placedSize * k)} wide={p.w} bare />
              </HoverName>
              {selected === p.id && !drag && (
                <>
                  <View
                    pointerEvents="none"
                    style={{ position: "absolute", top: -6, left: -6, right: -6, bottom: -6, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: PURPLE }}
                  />
                  {/* Phones too (2026-12-21): one finger on a dot sizes or turns it. */}
                  {(<>
                  <RotateHandle
                    center={() => centerOf(p)}
                    startRot={p.rot}
                    onTurn={(r) => setRot(p.id, r, false)}
                    onDone={(r) => setRot(p.id, r, true)}
                  />
                  {/* Drag this corner to make it bigger or smaller. */}
                  <RotateHandle
                    resize
                    center={() => centerOf(p)}
                    startRot={p.size ?? 1}
                    onTurn={(k) => setSizeTo(p.id, k, false)}
                    onDone={(k) => setSizeTo(p.id, k, true)}
                  />
                  </>)}
                </>
              )}
              </View>
            </Draggable>
          );
        })}
    </View>
  );

  // Phones: tap a sticker in the collection and it lands on the page, ready to
  // move (2026-12-11). Dragging still works.
  // Decor (2026-12-15): a fresh copy every time, dropped on the page on screen.
  const addDecor = (kind: DecorKind) => {
    haptic.press();
    trackDecorPlaced(kind.startsWith("ch_") ? (/^ch_[0-9]$/.test(kind) ? "digit" : "letter") : "shape");
    const id = newDecorId(kind);
    const d = [...DECOR, ...PACK_DECOR].find((x) => x.kind === kind);
    const page = spread * 2 + (ONE ? side : 0);
    const letters = placed.filter((p) => p.id.startsWith("decor:ch_") && p.page === page).length;
    const spot = kind === "grass" ? { x: 0.5, y: 0.93, w: 2.8 } : kind === "vinerow" ? { x: 0.5, y: 0.75, w: 2.4 } : kind.startsWith("ch_") ? { x: 0.14 + ((letters * 0.12) % 0.72), y: 0.14 + Math.floor(letters / 7) * 0.1, w: undefined } : { x: 0.35 + Math.random() * 0.3, y: 0.35 + Math.random() * 0.3, w: d?.stretch ? 1.4 : undefined };
    persist([...placed, { id, page, x: spot.x, y: spot.y, rot: 0, ...(spot.w ? { w: spot.w } : {}), ...(kind.startsWith("ch_") ? { size: 0.5 } : {}) }]);
    // Letters: the sheet stays open so a whole word can be spelled.
    if (kind.startsWith("ch_")) setSelected(null);
    else {
      setSelected(id);
      setSheet(null);
    }
  };
  const setWide = (id: string, by: number) => {
    persist(placed.map((p) => (p.id === id ? { ...p, w: Math.round(Math.min(DECOR_W_MAX, Math.max(DECOR_W_MIN, (p.w ?? 1) + by)) * 10) / 10 } : p)));
  };
  const copyDecor = (id: string) => {
    const p = placed.find((x) => x.id === id);
    if (!p || !isDecor(id)) return;
    const copy = { ...p, id: newDecorId(id.split(":")[1] as DecorKind), x: Math.min(0.95, p.x + 0.08), y: Math.min(0.95, p.y + 0.06) };
    persist([...placed, copy]);
    setSelected(copy.id);
  };
  const removePlaced = (id: string) => {
    persist(placed.filter((p) => p.id !== id));
    setSelected(null);
  };

  // Give one of my stickers to a friend (2026-12-16; any kind but notes, milestones and decor since 2026-12-28). It leaves my book.
  const give = async (sticker: string, friend: string) => {
    if (!user || giving) return;
    setGiving(true);
    const err = await giveSticker(user.id, friend, sticker, giftNote);
    setGiving(false);
    if (err) return setInfo(err);
    haptic.win();
    setGivenIds((g) => new Set([...g, sticker]));
    if (placed.some((p) => p.id === sticker)) persist(placed.filter((p) => p.id !== sticker));
    setSelected(null);
    setSheet(null);
    setGiftNote("");
    setInfo(`Sent to ${friendList.find((f) => f.id === friend)?.name ?? "your friend"} 🎁`);
  };
  const unwrap = (g: StickerGift) => {
    haptic.win();
    void openStickerGift(g.id);
    setGotGifts((all) => all.map((x) => (x.id === g.id ? { ...x, opened_at: new Date().toISOString() } : x)));
  };

  const tapToPlace = (id: string) => {
    haptic.press();
    setSheet(null);
    trackStickerPlaced({ kind: id.split(":")[0], from: "tap" });
    const jitter = () => 0.42 + Math.random() * 0.16;
    persist([...placed.filter((p) => p.id !== id), { id, page: spread * 2 + side, x: jitter(), y: jitter(), rot: Math.round(Math.random() * 14 - 7) }]);
    setSelected(id);
  };

  // ── Tray pieces ─────────────────────────────────────────────────────────
  const trayItem = (s: Art, locked?: boolean, onLockedPress?: () => void) =>
    locked ? (
      <Pressable key={s.id} onPress={onLockedPress} style={{ width: TRAY, height: TRAY }}>
        <ArtSticker id={s.id} size={TRAY} blurred />
      </Pressable>
    ) : (
      <Draggable key={s.id} drag={{ id: s.id, from: "tray" }} hidden={drag?.id === s.id} onStart={startDrag} onMove={moveDrag} onEnd={endDrag} onTap={() => tapToPlace(s.id)}>
        <HoverName name={s.name}>
          <View style={{ height: TRAY * 1.4, justifyContent: "center" }}>
            <ArtSticker id={s.id} size={TRAY} />
          </View>
        </HoverName>
      </Draggable>
    );
  const row = (label: string, right: React.ReactNode, children: React.ReactNode) => (
    <View className="mt-3">
      <View className="mb-1.5 flex-row items-center justify-between">
        <Text className="mr-2 font-body text-xs font-bold uppercase tracking-widest" style={{ color: scene.subInk, flexShrink: 1 }}>
          {label}
        </Text>
        {right}
      </View>
      <View className="flex-row flex-wrap items-center" style={{ gap: 8 }}>
        {children}
      </View>
    </View>
  );
  // A decor tool: tap to add one to the open page (use it again and again).
  const decorBtn = (d: { kind: DecorKind; name: string; aspect: number; stretch: boolean }) => (
    <Pressable
      key={d.kind}
      onPress={() => addDecor(d.kind)}
      accessibilityRole="button"
      accessibilityLabel={`Add ${d.name.toLowerCase()}`}
      className="items-center justify-center rounded-2xl hover:scale-105"
      style={{ width: TRAY + 24, height: TRAY + 18, backgroundColor: "rgba(142,92,184,0.08)" }}
    >
      <ArtSticker id={`decor:${d.kind}:x`} size={TRAY - 4} wide={d.stretch && d.aspect < 0.7 ? 1.4 : 1} />
    </Pressable>
  );
  const placeAllBtn = (ids: string[], section: string) =>
    ids.length > 1 ? (
      <Pressable onPress={() => placeIds(ids, section)} accessibilityRole="button" accessibilityLabel={`Place all ${section} stickers`} className="rounded-full px-2.5 py-1 hover:scale-105" style={{ backgroundColor: "rgba(255,255,255,0.8)" }}>
        <Text className="font-body text-xs font-bold" style={{ color: INK }}>
          ✦ Place all
        </Text>
      </Pressable>
    ) : null;
  const more = (n: number, onPress: () => void) => (
    <Pressable onPress={onPress} style={{ width: TRAY, height: TRAY, borderRadius: TRAY, backgroundColor: "rgba(142,92,184,0.12)", alignItems: "center", justifyContent: "center" }}>
      <Text className="font-body text-xs font-bold" style={{ color: PURPLE }}>
        +{n}
      </Text>
    </Pressable>
  );

  const bgPack = PACKS.find((p) => p.id === BACKGROUNDS.find((b) => b.id === bgId)?.pack);
  // Every unlocked pack's stickers are always in the collection (any page,
  // any background). A locked pack shows, blurred, only while its background is up.
  const openPacks = PACKS.filter((pk) => unlocked(pk)).sort((a, b) => (a.id === bgPack?.id ? -1 : b.id === bgPack?.id ? 1 : 0));
  const lockedBgPack = bgPack && !unlocked(bgPack) ? bgPack : null;
  const dailyTray = daily.filter((s) => !onPage.has(s.id));
  // Notes from friends can be stuck in the book too (2026-12-09).
  const unread = notes.filter((n) => !n.read_at).length + gotGifts.filter((g) => !g.opened_at).length;
  // Everything waiting to go on a page, for the phone drawer.
  const waitingTray: Art[] = [];
  const noteArts: Art[] = notes.filter((n) => n.read_at).map((n) => stickerById(`note:${n.id}`)!);
  const noteTray = noteArts.filter((s) => !onPage.has(s.id));

  const msTray = milestones.filter((s) => !onPage.has(s.id));
  waitingTray.push(
    ...openPacks.flatMap((pk) => owned(pk.id)).filter((x) => !onPage.has(x.id)),
    ...dailyTray,
    ...msTray,
    ...noteTray
  );
  const nextMs = nextMilestone(milestones);
  // Phone collection tab: fall back to Daily if the chosen tab went away.
  const tabKeys = ["decor", ...openPacks.map((pk) => `pack:${pk.id}`), "daily", "ms", "notes", "physical"];
  const tab = tabKeys.includes(collTab) ? collTab : "daily";
  // Tabs on phones and in the narrow-window dock (2026-12-16).
  const TABS = IS_PHONE || DOCK;
  const show = (key: string) => !TABS || tab === key;
  const doneCount = (pk: Pack) => (progressNow ? pk.challenges.filter((c) => challengeValue(c, progressNow, settings?.done) >= c.goal).length : 0);

  // ── Sheets ──────────────────────────────────────────────────────────────
  // Phones: swipe across the book to turn pages (2026-12-09). Stickers being
  // dragged keep the touch; this only takes clear sideways swipes.
  const swipeRef = useRef({ spread: 0, spreads: 1, side: 0 as 0 | 1 });
  swipeRef.current = { spread, spreads: SPREADS, side };
  // Phones turn one page at a time; the two pages of a spread share a background.
  const turn = (dir: 1 | -1) => {
    const { spread: at, spreads, side: sd } = swipeRef.current;
    const page = at * 2 + sd + dir;
    if (page < 0 || page >= spreads * 2) return;
    haptic.tap();
    setSelected(null);
    setSpread(Math.floor(page / 2));
    setSide((page % 2) as 0 | 1);
  };
  const turnRef = useRef(turn);
  turnRef.current = turn;
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => Platform.OS !== "web" && Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderRelease: (_e, g) => {
        if (g.dx < -50) turnRef.current(1);
        else if (g.dx > 50) turnRef.current(-1);
      },
    })
  ).current;

  // Sheets slide up, and on phones close when the handle is pulled down.
  const sheetPull = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => Platform.OS !== "web",
      onPanResponderRelease: (_e, g) => {
        if (g.dy > 60) setSheet(null);
      },
    })
  ).current;

  const sheetFrame = (title: string, children: React.ReactNode) => (
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 40 }}>
      <Pressable onPress={() => setSheet(null)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(30,24,40,0.35)" }} />
      <Reanimated.View
        entering={SlideInDown.duration(280).easing(Easing.out(Easing.cubic))}
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "86%", backgroundColor: "#FFF9EE", borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28 }}
      >
        <View {...sheetPull.panHandlers} style={{ paddingVertical: 6, marginTop: -6, alignSelf: "stretch", alignItems: "center", marginBottom: 6 }}>
          <View style={{ width: 40, height: 5, borderRadius: 99, backgroundColor: "rgba(107,91,68,0.25)" }} />
        </View>
        <View className="mb-3 flex-row items-center justify-between" style={{ maxWidth: 720, alignSelf: "center", width: "100%" }}>
          <Text className="font-display text-2xl font-medium" style={{ color: INK }}>
            {title}
          </Text>
          <Pressable onPress={() => setSheet(null)} className="px-2 py-1 hover:opacity-70">
            <Text className="font-body text-sm font-bold" style={{ color: SUB }}>
              Done
            </Text>
          </Pressable>
        </View>
        <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ maxWidth: 720, alignSelf: "center", width: "100%" }}>{children}</ScrollView>
      </Reanimated.View>
    </View>
  );

  const Cover = ({ id, w, h }: { id: string; w: number; h: number }) => {
    const art = backgroundArt(id);
    return (
      <View style={{ width: w, height: h, borderRadius: 12, overflow: "hidden", backgroundColor: id === "blank" ? "#FFFBF4" : "#FFF9EE" }}>
        {art ? (
          <SvgXml xml={art} width={w} height={h} />
        ) : id === "grid" ? (
          <View style={{ flex: 1, ...(Platform.OS === "web" ? ({ backgroundImage: "radial-gradient(#E9DDC8 1px, transparent 1.2px)", backgroundSize: "12px 12px" } as object) : {}) }} />
        ) : null}
      </View>
    );
  };

  // One physical ★ challenge: sticker, what to do, progress, and Join / Claim.
  // Used in the list under the book and in the details sheet (2026-12-15).
  const challengeRow = (c: Challenge, big = false) => {
    const e = entryFor(c.id);
                    const p = prog.get(c.id)!;
                    const done = !!e?.completed_at || (!!e && p.done);
                    return (
                      <View key={c.id} className="mb-2 flex-row items-center gap-3 rounded-2xl px-3 py-3" style={{ backgroundColor: "rgba(255,255,255,0.6)" }}>
                        <Sticker kind={c.sticker as StickerKind} size={44} mystery={!done} />
                        <View className="flex-1">
                          <Text className="font-body text-sm font-bold" style={{ color: INK }}>
                            {challengeTitle(c)} <Text style={{ color: c.reward === "shareable" ? SHARE_STAR : "#D9A400" }}>★</Text>
                          </Text>
                          <Text className="font-body text-xs" style={{ color: SUB }}>
                            {challengeLine(c)}
                          </Text>
                          {e && !done && big && (
                            <Text className="mt-1 font-body text-xs font-bold" style={{ color: INK }}>
                              {Math.min(p.value, c.goal)} of {c.goal} {c.kind === "total" ? "check-ins" : "days in a row"} · your best run counts
                            </Text>
                          )}
                          {!done && c.kind !== "total" && (
                            <Text className="mt-1 font-body text-xs font-semibold" style={{ color: SUB }}>
                              Current streak: {curStreak} {curStreak === 1 ? "day" : "days"}
                            </Text>
                          )}
                          {e && !done && (
                            <View className="mt-1.5 h-2 overflow-hidden rounded-full" style={{ backgroundColor: "rgba(46,36,22,0.1)" }}>
                              <View style={{ width: `${(p.value / c.goal) * 100}%`, height: "100%", backgroundColor: PURPLE, borderRadius: 99 }} />
                            </View>
                          )}
                        </View>
                        {!e ? (
                          <Pressable onPress={() => join(c)} className="rounded-full px-4 py-2 hover:scale-105" style={{ backgroundColor: PURPLE }}>
                            <Text className="font-body text-xs font-bold text-white">Join</Text>
                          </Pressable>
                        ) : done && !claimed.has(c.id) ? (
                          <Pressable onPress={() => setSheet({ type: "challenge", id: c.id })} className="rounded-full px-4 py-2 hover:scale-105" style={{ backgroundColor: "#E8826F" }}>
                            <Text className="font-body text-xs font-bold text-white">Claim</Text>
                          </Pressable>
                        ) : (
                          <Text className="font-body text-xs font-bold" style={{ color: done ? "#3E7D3A" : SUB }}>
                            {mailFor(c.id) ? mailStatusShort(mailFor(c.id)!) : done ? "Done ✓" : "Joined"}
                          </Text>
                        )}
                      </View>
                    );
  };

  // A pack's challenges with progress (2026-12-16): used in the pack sheet
  // and in the "Sticker pack challenges" list under the book.
  const packChallengeList = (pk: Pack, open: boolean) => (
    <>
            {pk.challenges.map((c) => {
              const v = progressNow ? challengeValue(c, progressNow, settings?.done) : 0;
              const done = open || v >= c.goal;
              return (
                <View key={c.id} className="flex-row items-center gap-3 py-2.5" style={{ borderTopWidth: c === pk.challenges[0] ? 0 : 1, borderColor: "rgba(107,91,68,0.12)" }}>
                  <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: done ? PURPLE : "transparent", borderWidth: done ? 0 : 2, borderColor: "rgba(107,91,68,0.35)" }}>
                    {done && <Text style={{ color: "#fff", fontSize: 12, fontWeight: "800" }}>✓</Text>}
                  </View>
                  <View className="flex-1">
                    <Text className="font-body text-sm font-semibold" style={{ color: done ? "#9A8B76" : INK, textDecorationLine: done ? "line-through" : "none" }}>
                      {c.label}
                    </Text>
                    {!done && c.goal > 1 && (
                      <View className="mt-1.5 flex-row items-center" style={{ gap: 8 }}>
                        <View className="h-1.5 overflow-hidden rounded-full" style={{ width: 150, backgroundColor: "rgba(107,91,68,0.12)" }}>
                          <View style={{ width: `${(v / c.goal) * 100}%`, height: "100%", backgroundColor: PURPLE }} />
                        </View>
                        {v > 0 && (
                          <Text className="font-body text-xs font-bold" style={{ color: PURPLE }}>
                            {moreText(c, c.goal - v)}
                          </Text>
                        )}
                      </View>
                    )}
                    {!done && c.kind === "streak" && (
                      <Text className="mt-1 font-body text-xs font-semibold" style={{ color: SUB }}>
                        Current streak: {curStreak} {curStreak === 1 ? "day" : "days"}
                      </Text>
                    )}
                  </View>
                  {!done && (c.kind === "friends" || c.kind === "notes") && (
                    <Pressable onPress={() => router.push("/friends")} className="rounded-full px-3 py-1.5 hover:scale-105" style={{ backgroundColor: PURPLE }}>
                      <Text className="font-body text-xs font-bold text-white">{c.kind === "friends" ? "Find friends" : "Send"}</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
    </>
  );

  const renderSheet = () => {
    if (!sheet || !settings) return null;
    if (sheet.type === "bg") {
      return (
        sheetFrame(`Pages ${spread * 2 + 1}–${spread * 2 + 2}`, <>
          <View className="flex-row flex-wrap" style={{ gap: 14 }}>
            {BACKGROUNDS.map((b) => {
              const sel = bgId === b.id;
              const open = bgOpen(b.id);
              return (
                <Pressable
                  key={b.id}
                  onPress={() => {
                    // A locked background opens its pack's challenges instead.
                    if (!open && b.pack) {
                      trackPackViewed({ pack: b.pack, unlocked: false, from: "background" });
                      setSheet({ type: "pack", id: b.pack });
                      return;
                    }
                    const bgs = [...settings.bgs];
                    bgs[spread] = b.id;
                    trackBackgroundChanged({ background: b.id });
                    updateSettings({ ...settings, bgs });
                    setSheet(null);
                  }}
                  className="items-center hover:opacity-90"
                >
                  <View style={{ borderRadius: 14, borderWidth: 3, borderColor: sel ? PURPLE : "transparent", padding: 2 }}>
                    <View style={{ opacity: open ? 1 : 0.45 }}>
                      <Cover id={b.id} w={92} h={120} />
                    </View>
                    {!open && (
                      <View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, alignItems: "center", justifyContent: "center" }}>
                        <Text style={{ fontSize: 26 }}>🔒</Text>
                      </View>
                    )}
                  </View>
                  <Text className="mt-1 font-body text-xs font-bold" style={{ color: open ? INK : SUB }}>
                    {b.name}
                    {sel ? " ✓" : ""}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>)
      );
    }
    if (sheet.type === "all") {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const year = today.getFullYear();
      const have = earnedDays(entries ?? []);
      const designs = dailyDesigns(year);
      const msHave = new Set(milestones.map((m) => m.id));
      const packCount = PACKS.reduce((n, pk) => n + packStickers(pk.id).length, 0);
      const packHave = PACKS.reduce((n, pk) => n + owned(pk.id).length, 0);
      const dayTotal = designs.reduce((n, m) => n + m.days.length, 0);
      const dayHave = designs.reduce((n, m, mi) => n + m.days.filter((_, di) => have.has(`${mi}-${di + 1}`)).length, 0);
      // Physical ★ stickers count too (2026-12-16).
      const physHave = physical.filter((c) => !!entryFor(c.id)?.completed_at).length;
      const totalAll = dayTotal + MILESTONE_LIST.length + packCount + physical.length;
      const haveAll = dayHave + msHave.size + packHave + physHave;
      const checkedToday = have.has(`${today.getMonth()}-${today.getDate()}`) && (entries ?? []).some((e) => dayKeyLocal(new Date(e.occurred_at)) === dayKeyLocal(today));
      const todays = dailyFor(today, settings?.picks?.[dayId(today)]);
      const cell = (a: Art, got: boolean, label: string, ring?: boolean) => (
        <Pressable key={a.id + label} onPress={() => setInfo(got ? describe(a.id) : null)} style={{ width: 58, alignItems: "center", marginBottom: 6 }}>
          <View style={{ width: 50, height: 50, alignItems: "center", justifyContent: "center", borderRadius: 14, borderWidth: ring ? 2 : 0, borderStyle: "dashed", borderColor: PURPLE }}>
            <ArtSticker id={a.id} size={40} plain silhouette={!got} />
          </View>
          <Text className="mt-0.5 text-center font-body text-xs font-semibold" style={{ color: got ? INK : "#A89A86" }} numberOfLines={2}>
            {label}
          </Text>
        </Pressable>
      );
      const monthGrid = (mi: number) => (
        <View className="flex-row flex-wrap">
          {designs[mi].days.map((a, di) => {
            const d = new Date(year, mi, di + 1);
            const got = have.has(`${mi}-${di + 1}`);
            const isToday = d.getTime() === today.getTime();
            const isTomorrow = dayId(d) === dayId(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
            return cell(a, got, isToday && !got ? "Today" : isTomorrow ? "Tomorrow" : String(di + 1), (isToday && !got) || isTomorrow);
          })}
        </View>
      );
      const section = (title: string, right: string, children: React.ReactNode) => (
        <View className="mb-5">
          <View className="mb-2 flex-row items-baseline justify-between">
            <Text className="font-display text-lg font-medium" style={{ color: INK }}>
              {title}
            </Text>
            <Text className="font-body text-xs font-bold" style={{ color: SUB }}>
              {right}
            </Text>
          </View>
          {children}
        </View>
      );
      const thisM = today.getMonth();
      const others = Array.from({ length: 11 }, (_, i) => (thisM + 1 + i) % 12);
      return sheetFrame(`All stickers · ${haveAll} of ${totalAll}`, <>
        <View className="mb-5 flex-row items-center rounded-3xl px-4 py-3" style={{ backgroundColor: "rgba(142,92,184,0.1)", gap: 12 }}>
          <ArtSticker id={todays.id} size={52} />
          <View className="flex-1">
            <Text className="font-body text-sm font-bold" style={{ color: INK }}>
              {checkedToday ? `Today: ${todays.name} ✓` : `Check in today for ${todays.name}`}
            </Text>
            <Text className="font-body text-xs" style={{ color: SUB }}>
              {checkedToday ? "Come back tomorrow for a new one." : "A new sticker every day you check in."}
            </Text>
          </View>
        </View>
        {(() => {
          // Tomorrow's sticker, as a reason to come back (2026-12-16).
          const t = new Date(today);
          t.setDate(t.getDate() + 1);
          const tomorrow = dailyFor(t);
          return (
            <View className="-mt-3 mb-5 flex-row items-center rounded-3xl px-4 py-3" style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: "rgba(142,92,184,0.45)", gap: 12 }}>
              <ArtSticker id={tomorrow.id} size={44} />
              <View className="flex-1">
                <Text className="font-body text-sm font-bold" style={{ color: INK }}>
                  Tomorrow: {tomorrow.name}
                </Text>
                <Text className="font-body text-xs" style={{ color: SUB }}>
                  {nextDecor ? `A rare check-in may offer ${unlockName(nextDecor)} as a choice.` : "Check in to collect another daily sticker."}
                </Text>
              </View>
            </View>
          );
        })()}

        {section(`${designs[thisM].month} · ${designs[thisM].theme}`, `${designs[thisM].days.filter((_, di) => have.has(`${thisM}-${di + 1}`)).length} of ${designs[thisM].days.length}`, monthGrid(thisM))}

        {section("Milestones", `${msHave.size} of ${MILESTONE_LIST.length}`, (
          <View className="flex-row flex-wrap">
            {MILESTONE_LIST.map((m) => cell({ id: m.id, name: m.name, svg: m.svg }, msHave.has(m.id), m.kind === "streak" ? `${m.n} in a row` : m.n === 1 ? "First" : `${m.n} total`))}
          </View>
        ))}

        {/* Physical ★ stickers: real ones, mailed to you or a friend (2026-12-16). */}
        {physical.length > 0 && section("Physical ★", `${physHave} of ${physical.length}`, (
          <View className="flex-row flex-wrap">
            {physical.map((c) => {
              const got = !!entryFor(c.id)?.completed_at;
              return (
                <Pressable key={c.id} onPress={() => setSheet({ type: "challenge", id: c.id })} style={{ width: 58, alignItems: "center", marginBottom: 6 }}>
                  <View style={{ width: 50, height: 50, alignItems: "center", justifyContent: "center" }}>
                    <Sticker kind={c.sticker as StickerKind} size={40} mystery={!got} />
                  </View>
                  <Text className="mt-0.5 text-center font-body text-xs font-semibold" style={{ color: got ? INK : "#A89A86" }} numberOfLines={2}>
                    {challengeTitle(c)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}

        {/* Sticker packs live here too now; one button for everything (2026-12-09). */}
        {section("Sticker packs", `${PACKS.filter((pk) => unlocked(pk)).length} of ${PACKS.length} unlocked`, (
          <View className="flex-row flex-wrap" style={{ gap: 14 }}>
            {PACKS.map((pk) => {
              const open = unlocked(pk);
              return (
                <Pressable key={pk.id} onPress={() => (trackPackViewed({ pack: pk.id, unlocked: unlocked(pk), from: "all_stickers" }), setSheet({ type: "pack", id: pk.id }))} className="hover:opacity-90" style={{ width: 150 }}>
                  <View style={{ borderRadius: 12, overflow: "hidden", borderWidth: 4, borderColor: pk.color }}>
                    <Cover id={pk.id} w={142} h={100} />
                    <View style={{ position: "absolute", top: 6, right: 6, borderRadius: 99, backgroundColor: "rgba(255,255,255,0.92)", paddingHorizontal: 8, paddingVertical: 3 }}>
                      <Text className="font-body text-xs font-bold" style={{ color: open ? "#4E7A3E" : INK }}>
                        {open ? "Unlocked" : "🔒"}
                      </Text>
                    </View>
                  </View>
                  <Text className="mt-1.5 font-display text-lg font-medium" style={{ color: INK }}>
                    {pk.name}
                  </Text>
                  <Text className="font-body text-xs font-semibold" style={{ color: SUB }}>
                    {open ? `${owned(pk.id).length} of ${packStickers(pk.id).length} stickers` : `${doneCount(pk)} of ${pk.challenges.length} challenges →`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}

        {section("The rest of the year", `${dayHave} of ${dayTotal} days`, (
          <View>
            {others.map((mi) => {
              const got = designs[mi].days.filter((_, di) => have.has(`${mi}-${di + 1}`)).length;
              const isOpen = openMonth === mi;
              return (
                <View key={mi} className="mb-2">
                  <Pressable onPress={() => setOpenMonth(isOpen ? null : mi)} className="flex-row items-center justify-between rounded-2xl px-3 py-2.5" style={{ backgroundColor: "rgba(255,255,255,0.7)" }}>
                    <Text className="font-body text-sm font-bold" style={{ color: INK }}>
                      {designs[mi].month} · <Text style={{ fontWeight: "500" }}>{designs[mi].theme}</Text>
                    </Text>
                    <Text className="font-body text-xs font-bold" style={{ color: SUB }}>
                      {got} of {designs[mi].days.length} {isOpen ? "▴" : "▾"}
                    </Text>
                  </Pressable>
                  {isOpen && <View className="mt-2">{monthGrid(mi)}</View>}
                </View>
              );
            })}
          </View>
        ))}
      </>);
    }
    if (sheet.type === "packs") {
      return (
        sheetFrame("Sticker packs", <>
          <View className="flex-row flex-wrap" style={{ gap: 16 }}>
            {PACKS.map((pk) => {
              const open = unlocked(pk);
              return (
                <Pressable key={pk.id} onPress={() => (trackPackViewed({ pack: pk.id, unlocked: unlocked(pk), from: "all_stickers" }), setSheet({ type: "pack", id: pk.id }))} className="hover:opacity-90" style={{ width: 150 }}>
                  <View style={{ borderRadius: 12, overflow: "hidden", borderWidth: 4, borderColor: pk.color }}>
                    <Cover id={pk.id} w={142} h={110} />
                    <View style={{ position: "absolute", top: 6, right: 6, borderRadius: 99, backgroundColor: "rgba(255,255,255,0.92)", paddingHorizontal: 8, paddingVertical: 3 }}>
                      <Text className="font-body text-xs font-bold" style={{ color: open ? "#4E7A3E" : INK }}>
                        {open ? "Unlocked" : "🔒"}
                      </Text>
                    </View>
                  </View>
                  <Text className="mt-1.5 font-display text-lg font-medium" style={{ color: INK }}>
                    {pk.name}
                  </Text>
                  <Text className="font-body text-xs font-semibold" style={{ color: SUB }}>
                    {open ? `${owned(pk.id).length} of ${packStickers(pk.id).length} stickers` : `${doneCount(pk)} of ${pk.challenges.length} challenges`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>)
      );
    }
    if (sheet.type === "mail") {
      // The mailbox (2026-12-09): sealed notes first, then opened ones as cards.
      const sealed = notes.filter((n) => !n.read_at);
      const opened = notes.filter((n) => n.read_at);
      const wrappedNow = gotGifts.filter((g) => !g.opened_at);
      return sheetFrame("Your mailbox", <>
        {wrappedNow.map((g) => (
          <Pressable
            key={g.id}
            onPress={() => setSheet({ type: "gift", id: g.id })}
            className="mb-2 flex-row items-center rounded-2xl px-3 py-3 hover:opacity-90"
            style={{ backgroundColor: "#FBEAE4", borderWidth: 1.5, borderColor: "#B5443A", gap: 12 }}
          >
            <Text style={{ fontSize: 30 }}>🎁</Text>
            <View className="flex-1">
              <Text className="font-body text-sm font-bold" style={{ color: INK }}>
                A sticker from {friendNames.get(g.from_user) ?? "a friend"}
              </Text>
              <Text className="font-body text-xs font-semibold" style={{ color: SUB }}>
                {g.note ? "With a note · " : ""}Tap to unwrap · {fmtDay(new Date(g.created_at))}
              </Text>
            </View>
          </Pressable>
        ))}
        {notes.length === 0 && wrappedNow.length === 0 && (
          <Text className="py-6 text-center font-body text-sm font-semibold" style={{ color: SUB }}>
            No notes yet. When a friend leaves you one, it lands here.
          </Text>
        )}
        {sealed.length > 0 && (
          <Text className="mb-2 font-body text-xs font-bold uppercase tracking-widest" style={{ color: SUB }}>
            New
          </Text>
        )}
        {sealed.map((n) => (
          <Pressable
            key={n.id}
            onPress={() => {
              setSheet(null);
              openNote(n.id);
            }}
            className="mb-2 flex-row items-center rounded-2xl px-3 py-3 hover:opacity-90"
            style={{ backgroundColor: "#FFF9EE", borderWidth: 1.5, borderColor: "#F5A7B8", gap: 12 }}
          >
            <Envelope size={36} />
            <View className="flex-1">
              <Text className="font-body text-sm font-bold" style={{ color: INK }}>
                A note from {friendNames.get(n.from_user) ?? "a friend"}
              </Text>
              <Text className="font-body text-xs font-semibold" style={{ color: SUB }}>
                Tap to open · {fmtDay(new Date(n.created_at))}
              </Text>
            </View>
          </Pressable>
        ))}
        {opened.length > 0 && (
          <Text className="mb-3 mt-3 font-body text-xs font-bold uppercase tracking-widest" style={{ color: SUB }}>
            Opened
          </Text>
        )}
        <View className="flex-row flex-wrap" style={{ gap: 14 }}>
          {opened.map((n) => {
            const id = `note:${n.id}`;
            const on = placed.find((x) => x.id === id);
            return (
              <View key={n.id} style={{ alignItems: "flex-start", gap: 6 }}>
                <Pressable onPress={() => setOpenedNote(id)}>
                  <NoteCard info={noteInfo(id)} size={110} />
                </Pressable>
                {on ? (
                  <Text className="font-body text-xs font-bold" style={{ color: "#6B8F5A" }}>
                    ✓ On page {on.page + 1}
                  </Text>
                ) : (
                  <Pressable
                    onPress={() => {
                      haptic.press();
                      trackStickerPlaced({ kind: "note", from: "note" });
                      persist([...placed, { id, page: spread * 2 + (ONE ? side : 0), x: 0.5, y: 0.45, rot: -3 }]);
                      setSheet(null);
                    }}
                    className="rounded-full px-3 py-1.5"
                    style={{ backgroundColor: PURPLE }}
                  >
                    <Text className="font-body text-xs font-bold text-white">Stick it in</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      </>);
    }
    // Arrange pages (2026-12-15): small copies of each page, with arrows.
    if (sheet.type === "arrange") {
      const W = IS_PHONE ? 92 : 104;
      const H = Math.round(W * PAGE_RATIO);
      const btn = (label: string, on: boolean, go: () => void, a11y: string) => (
        <Pressable
          onPress={go}
          disabled={!on}
          accessibilityRole="button"
          accessibilityLabel={a11y}
          hitSlop={6}
          className="items-center justify-center rounded-full hover:scale-105"
          style={{ width: 32, height: 32, backgroundColor: on ? "rgba(142,92,184,0.14)" : "transparent" }}
        >
          <Text style={{ fontSize: 15, fontWeight: "800", color: on ? PURPLE : "rgba(46,36,22,0.2)" }}>{label}</Text>
        </Pressable>
      );
      return sheetFrame("Arrange pages", <>
        <Text className="mb-3 font-body text-xs font-semibold" style={{ color: SUB }}>
          Stickers, privacy and sharing move with the page. Backgrounds stay with each pair of pages.
        </Text>
        <View className="flex-row flex-wrap" style={{ gap: 12 }}>
          {Array.from({ length: pageCount }, (_, n) => {
            const on = placed.filter((p) => p.page === n).sort((a, b) => Number(isDecor(b.id)) - Number(isDecor(a.id)));
            const k = W * STICKER_FRAC;
            return (
              <View key={n} className="items-center">
                <View style={{ width: W, height: H, borderRadius: 10, overflow: "hidden", backgroundColor: "#FFF9EE", borderWidth: 1, borderColor: "#EADFCC" }}>
                  {on.map((p) => {
                    const box = artBox(p.id, k * (p.size ?? 1), p.w ?? 1);
                    return (
                      <View key={p.id} pointerEvents="none" style={{ position: "absolute", left: p.x * W - box.w / 2, top: p.y * H - box.h / 2, transform: [{ rotate: `${p.rot}deg` }] }}>
                        <ArtSticker id={p.id} size={Math.round(k * (p.size ?? 1))} wide={p.w} bare />
                      </View>
                    );
                  })}
                  {isPrivate(n) && (
                    <Text style={{ position: "absolute", top: 4, right: 6, fontSize: 12 }}>🔒</Text>
                  )}
                </View>
                <View className="mt-1 flex-row items-center" style={{ gap: 2 }}>
                  {btn("‹", n > 0, () => movePage(n, n - 1), `Move page ${n + 1} earlier`)}
                  <Text className="font-body text-xs font-bold" style={{ color: INK, minWidth: 18, textAlign: "center" }}>
                    {n + 1}
                  </Text>
                  {btn("›", n < pageCount - 1, () => movePage(n, n + 1), `Move page ${n + 1} later`)}
                </View>
              </View>
            );
          })}
        </View>
      </>);
    }
    // Phones: the collection opens here (2026-12-15).
    if (sheet.type === "add") return sheetFrame("Add stickers", collectionCard(true));
    if (sheet.type === "give") {
      const chosen = sheet.sticker ? stickerById(sheet.sticker) : null;
      const friend = sheet.friend ? friendList.find((f) => f.id === sheet.friend) : null;
      if (!friendList.length) {
        return sheetFrame("Give a sticker", (
          <Text className="font-body text-sm" style={{ color: SUB }}>Add a friend first. Then you can give them one of your stickers.</Text>
        ));
      }
      if (!chosen) {
        return sheetFrame(friend ? `Give ${friend.name} a sticker` : "Give a sticker", (
          <View>
            <Text className="mb-3 font-body text-sm" style={{ color: SUB }}>Pick a sticker. It leaves your book and goes to your friend. Notes, milestones and decor stay with you.</Text>
            <View className="flex-row flex-wrap" style={{ gap: 10 }}>
              {giftable.map((a) => (
                <Pressable key={a.id} onPress={() => setSheet({ type: "give", sticker: a.id, friend: sheet.friend })} className="items-center hover:scale-105" style={{ width: 72 }}>
                  <ArtSticker id={a.id} size={52} />
                  <Text className="mt-1 text-center font-body text-xs font-semibold" style={{ color: INK }} numberOfLines={2}>{a.name}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ));
      }
      if (!friend) {
        return sheetFrame(`Give ${chosen.name}`, (
          <View>
            <Text className="mb-3 font-body text-sm" style={{ color: SUB }}>Who should get it?</Text>
            {friendList.map((f) => (
              <Pressable key={f.id} onPress={() => setSheet({ type: "give", sticker: sheet.sticker, friend: f.id })} className="mb-2 flex-row items-center rounded-2xl px-4 py-3 hover:opacity-80" style={{ backgroundColor: "rgba(142,92,184,0.08)" }}>
                <Text className="flex-1 font-body text-base font-bold" style={{ color: INK }}>{f.name}</Text>
                <Text className="font-body text-sm font-bold" style={{ color: PURPLE }}>→</Text>
              </Pressable>
            ))}
          </View>
        ));
      }
      return sheetFrame("Give a sticker", (
        <View className="items-center">
          <ArtSticker id={chosen.id} size={96} />
          <Text className="mt-3 text-center font-body text-base font-bold" style={{ color: INK }}>Give {chosen.name} to {friend.name}?</Text>
          <View className="mt-3 w-full flex-row items-center rounded-2xl px-4 py-3" style={{ backgroundColor: "#FBEAE4", borderWidth: 1.5, borderColor: "#E8A89E", gap: 10 }}>
            <Text style={{ fontSize: 18 }}>⚠️</Text>
            <Text className="flex-1 font-body text-sm font-semibold" style={{ color: "#7A2A26" }}>
              Once you give it, {chosen.name} is no longer in your collection. It moves to {friend.name}'s book and can't be taken back.
            </Text>
          </View>
          <TextInput
            value={giftNote}
            onChangeText={(t) => setGiftNote(t.slice(0, 140))}
            placeholder={`Add a note for ${friend.name} (optional)`}
            placeholderTextColor="#A89A86"
            multiline
            maxLength={140}
            className="mt-4 w-full rounded-2xl px-4 py-3 font-body text-base"
            style={{ backgroundColor: "#FFF9EE", borderWidth: 1.5, borderColor: "#E2D7C4", color: INK, minHeight: 72, textAlignVertical: "top" }}
          />
          <Text className="mt-1 self-end font-body text-xs" style={{ color: SUB }}>{giftNote.length}/140</Text>
          <Pressable onPress={() => void give(chosen.id, friend.id)} disabled={giving} className="mt-4 rounded-full px-8 py-3 hover:scale-105" style={{ backgroundColor: "#B5443A", opacity: giving ? 0.6 : 1 }}>
            <Text className="font-body text-base font-bold text-white">{giving ? "Sending…" : `Give it to ${friend.name} 🎁`}</Text>
          </Pressable>
          <Pressable onPress={() => setSheet({ type: "give", friend: sheet.friend })} className="mt-3 hover:opacity-70">
            <Text className="font-body text-sm font-bold" style={{ color: SUB }}>Pick a different sticker</Text>
          </Pressable>
        </View>
      ));
    }
    if (sheet.type === "gift") {
      const g = gotGifts.find((x) => x.id === sheet.id);
      if (!g) return sheetFrame("A gift", <Text className="font-body text-sm" style={{ color: SUB }}>Loading…</Text>);
      const from = friendNames.get(g.from_user) ?? "A friend";
      const art = stickerById(giftStickerId(g));
      return sheetFrame(`A gift from ${from}`, (
        <View className="items-center">
          {g.opened_at && art ? (
            <>
              <ArtSticker id={art.id} size={110} />
              <Text className="mt-3 font-body text-base font-bold" style={{ color: INK }}>{art.name}</Text>
              {!!g.note && (
                <View className="mt-3 w-full rounded-2xl px-4 py-3" style={{ backgroundColor: "#FFF3DD", borderWidth: 1, borderColor: "#E8D7B8" }}>
                  <Text className="font-display text-base italic" style={{ color: INK }}>{g.note}</Text>
                  <Text className="mt-1 font-body text-xs font-bold" style={{ color: SUB }}>{from}</Text>
                </View>
              )}
              <Text className="mt-2 font-body text-sm" style={{ color: SUB }}>It's in your collection now.</Text>
              <Pressable onPress={() => tapToPlace(art.id)} className="mt-4 rounded-full px-8 py-3 hover:scale-105" style={{ backgroundColor: PURPLE }}>
                <Text className="font-body text-base font-bold text-white">Put it on this page</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={{ fontSize: 84 }}>🎁</Text>
              <Text className="mt-2 font-body text-sm" style={{ color: SUB }}>{from} gave you one of their daily stickers{g.note ? ", with a note" : ""}.</Text>
              <Pressable onPress={() => unwrap(g)} className="mt-4 rounded-full px-8 py-3 hover:scale-105" style={{ backgroundColor: "#B5443A" }}>
                <Text className="font-body text-base font-bold text-white">Open it</Text>
              </Pressable>
            </>
          )}
        </View>
      ));
    }
    if (sheet.type === "challenge") {
      const c = challenges.find((x) => x.id === sheet.id);
      if (!c) return sheetFrame("Physical sticker challenge ★", <Text className="font-body text-sm" style={{ color: SUB }}>Loading…</Text>);
      return sheetFrame(
        "Physical sticker challenge ★",
        <View>
          {challengeRow(c, true)}
          {(() => {
            // The tracker (2026-12-19, migration 039): address first, then where it is.
            const m = mailFor(c.id);
            const done = !!entryFor(c.id)?.completed_at || (!!entryFor(c.id) && !!prog.get(c.id)?.done);
            // A given prize has two: the friend's and your surprise (054).
            const all = mail.filter((x) => x.challenge_id === c.id);
            if (m)
              return (
                <View>
                  {all.map((x) => (
                    <MailTrackerView key={x.id} mail={x} onChange={(next) => setMail((rows) => rows.map((y) => (y.id === next.id ? next : y)))} />
                  ))}
                </View>
              );
            if (done && user)
              return (
                <View className="mt-3">
                  <Text className="mb-1 font-display text-2xl font-medium" style={{ color: INK }}>
                    {c.reward === "shareable" ? "You earned a sticker to share!" : "You earned a real sticker!"}
                  </Text>
                  <Text className="mb-3 font-body text-sm" style={{ color: SUB }}>
                    {c.reward === "shareable" ? "Who should we mail it to?" : "Where should we mail it?"}
                  </Text>
                  <MailAddressForm userId={user.id} challenge={c} bookStickers={placed.map((x) => x.id)} onSent={() => void myMail(user.id).then(setMail)} />
                </View>
              );
            return (
              <Text className="mt-2 font-body text-xs" style={{ color: SUB }}>
                {c.reward === "shareable"
                  ? "Finish it and we'll mail a real sticker to someone you choose, with your note."
                  : "Finish it and we'll mail a real sticker to you. It goes in your sticker book too."}
              </Text>
            );
          })()}
        </View>
      );
    }
    if (sheet.type === "challenges") return sheetFrame("Sticker challenges", challengesBlock());
    if (sheet.type === "menu") {
      const item = (icon: string, label: string, onPress: () => void, hint?: string) => (
        <Pressable
          key={label}
          onPress={() => {
            haptic.tap();
            onPress();
          }}
          className="mb-2 flex-row items-center rounded-2xl px-4"
          style={{ height: 56, backgroundColor: "rgba(142,92,184,0.08)", gap: 14 }}
        >
          <Text style={{ fontSize: 20, width: 26, textAlign: "center" }}>{icon}</Text>
          <Text className="flex-1 font-body text-base font-bold" style={{ color: INK }}>
            {label}
          </Text>
          {hint && (
            <Text className="font-body text-xs font-semibold" style={{ color: SUB }}>
              {hint}
            </Text>
          )}
        </Pressable>
      );
      return sheetFrame("Sticker book", <>
        {item("🎨", "Background", () => setSheet({ type: "bg" }), `Pages ${spread * 2 + 1}–${spread * 2 + 2}`)}
        {pageCount < MAX_PAGES &&
          item("＋", "Add pages", () => {
            const bgs = [...settings.bgs];
            while (bgs.length < SPREADS + 1) bgs.push("blank");
            trackPagesAdded({ pages: pageCount + 2 });
            updateSettings({ ...settings, pages: pageCount + 2, bgs });
            setSpread(SPREADS);
            setSide(0);
            setSheet(null);
          }, `${pageCount} of ${MAX_PAGES}`)}
        {IS_PHONE &&
          (() => {
            const n = spread * 2 + side;
            const priv = isPrivate(n);
            return item(priv ? "👀" : "🔒", priv ? "Make this page public" : "Make this page private", () => togglePrivate(n), priv ? "Only you can see this page" : "Friends can see this page");
          })()}
        {!IS_PHONE &&
          item("⤢", "Full screen", () => {
            setSheet(null);
            setSelected(null);
            setFull(true);
          })}
        {IS_PHONE && item("★", "Sticker challenges", () => setSheet({ type: "challenges" }), "Packs and physical stickers")}
        {item("✦", "All stickers & packs", () => setSheet({ type: "all" }))}
        {item("⇄", "Arrange pages", () => setSheet({ type: "arrange" }), "Move a page; its stickers come too")}
        {placed.some((p) => Math.floor(p.page / 2) === spread) &&
          item(confirmClear ? "⚠️" : "↺", confirmClear ? "Tap again to clear these pages" : "Reset these pages", () => {
            if (!confirmClear) {
              setConfirmClear(true);
              setTimeout(() => setConfirmClear(false), 4000);
              return;
            }
            persist(placed.filter((p) => Math.floor(p.page / 2) !== spread));
            setSelected(null);
            setConfirmClear(false);
            setSheet(null);
          })}
      </>);
    }
    const pk = PACKS.find((p) => p.id === (sheet as { id: string }).id);
    if (!pk) return null;
    const open = unlocked(pk);
    return (
      sheetFrame(pk.name, <>
        {(
          <View className="mb-4 rounded-3xl px-4 py-2" style={{ backgroundColor: "rgba(255,255,255,0.7)" }}>
            {packChallengeList(pk, open)}
          </View>
        )}
        {canPickFrom(pk) && (
          <Text className="mb-3 text-center font-body text-sm font-bold" style={{ color: pickReady ? PURPLE : SUB }}>
            {pickReady ? "Pick one sticker to keep." : `Next pick in ${moreText({ kind: "total" }, toNextPick).replace(" more", "")}.`}
          </Text>
        )}
        <View className="mb-4 flex-row flex-wrap justify-center" style={{ gap: 10 }}>
          {packStickers(pk.id).map((s) => {
            const got = owned(pk.id).some((x) => x.id === s.id);
            if (got || !pickReady || !open) return <ArtSticker key={s.id} id={s.id} size={52} blurred={!got} />;
            const on = picking === s.id;
            return (
              <Pressable
                key={s.id}
                onPress={() => (haptic.tap(), setPicking(on ? null : s.id))}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`Pick ${s.name}`}
                className="items-center justify-center hover:scale-105"
                style={{ width: 62, height: 62, borderRadius: 16, borderWidth: 2, borderStyle: on ? "solid" : "dashed", borderColor: on ? PURPLE : "rgba(142,92,184,0.35)", backgroundColor: on ? "rgba(142,92,184,0.12)" : "transparent" }}
              >
                <ArtSticker id={s.id} size={48} />
              </Pressable>
            );
          })}
        </View>
        {pickReady && picking?.startsWith(`pack:${pk.id}:`) && (
          <Pressable onPress={keepPick} accessibilityRole="button" className="mb-4 self-center rounded-full px-6 py-3 hover:scale-105" style={{ backgroundColor: PURPLE }}>
            <Text className="font-body text-sm font-bold text-white">Keep {stickerById(picking)?.name}</Text>
          </Pressable>
        )}
{open ? (
        <Pressable
          onPress={() => {
            const bgs = [...settings.bgs];
            bgs[spread] = pk.id;
            updateSettings({ ...settings, bgs });
            setSheet(null);
          }}
          className="self-center rounded-full px-5 py-2.5 hover:scale-105"
          style={{ backgroundColor: "rgba(255,255,255,0.9)", borderWidth: 1, borderColor: "rgba(107,91,68,0.2)" }}
        >
          <Text className="font-body text-sm font-bold" style={{ color: INK }}>
            🎨 Use the {pk.name} background
          </Text>
        </Pressable>
        ) : (
          <Text className="text-center font-body text-sm font-semibold" style={{ color: SUB }}>
            🔒 The {pk.name} background comes with the pack.
          </Text>
        )}
      </>)
    );
  };

  // ── Physical ★ tray items (unchanged behaviour) ─────────────────────────
  const completedOn = (id: string) => {
    const d = entryFor(id)?.completed_at;
    return d ? new Date(d) : undefined;
  };
  const physicalItem = (c: Challenge) => {
    const kind = c.sticker as StickerKind;
    const done = !!completedOn(c.id);
    if (done && !claimed.has(c.id)) {
      return (
        <Pressable key={c.id} onPress={() => setSheet({ type: "challenge", id: c.id })} className="items-center hover:scale-105" style={{ width: 64 }}>
          <Envelope size={TRAY} />
          <Text className="font-body text-xs font-bold" style={{ color: scene.ink }}>
            Open me
          </Text>
        </Pressable>
      );
    }
    if (!claimed.has(c.id)) {
      return (
        <Pressable key={c.id} onPress={() => setSheet({ type: "challenge", id: c.id })} className="items-center" style={{ width: 64 }}>
          <Sticker kind={kind} size={TRAY} mystery />
          <Text className="text-center font-body text-xs font-bold leading-tight" style={{ color: scene.ink, opacity: 0.75 }} numberOfLines={2}>
            {challengeTitle(c)}
          </Text>
        </Pressable>
      );
    }
    if (onPage.has(kind)) return null;
    return (
      <Draggable key={c.id} drag={{ id: kind, from: "tray" }} hidden={drag?.id === kind} onStart={startDrag} onMove={moveDrag} onEnd={endDrag} onTap={() => setInfo(stickerName(kind))}>
        <Sticker kind={kind} size={TRAY} />
      </Draggable>
    );
  };

  const shownDaily = showAllDaily ? dailyTray : dailyTray.slice(0, 6);

  const collectionCard = (inSheet = false) => (
    <View className={inSheet ? "" : "rounded-3xl px-4 pb-4 pt-3"} style={inSheet ? undefined : glassSurface}>
      <View className="flex-row items-center justify-between">
        <Text className="font-display text-xl font-medium" style={{ color: scene.ink }}>
          Sticker Collection
        </Text>
      </View>
      <Text className="mt-0.5 font-body text-xs font-semibold" style={{ color: scene.subInk }}>
        {IS_PHONE ? "Tap a sticker to put it on this page." : "Click a sticker to put it on the open page, or drag it."}
      </Text>

      {/* Phones and narrow windows: tabs instead of one long list (2026-12-11, 2026-12-16). */}
      {TABS && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3" contentContainerStyle={{ gap: 6 }}>
          {[
            ...openPacks.map((pk) => ({ key: `pack:${pk.id}`, label: pk.name })),
            { key: "daily", label: "Daily" },
            { key: "decor", label: "Decor" },
            { key: "ms", label: "Milestones" },
            ...(noteTray.length ? [{ key: "notes", label: "Notes" }] : []),
            ...(physical.length ? [{ key: "physical", label: "Physical ★" }] : []),
          ].map((t) => {
            const on = tab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => {
                  haptic.tap();
                  setCollTab(t.key);
                }}
                className="rounded-full px-4"
                style={{ height: 36, justifyContent: "center", backgroundColor: on ? PURPLE : "rgba(255,255,255,0.75)" }}
              >
                <Text className="font-body text-sm font-bold" style={{ color: on ? "#fff" : INK }}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {show("decor") && ownedDecor.size === 0 &&
        row(
          "Decor, letters and numbers",
          null,
          <Text className="font-body text-xs" style={{ color: scene.subInk }}>
            Earned on rare special check-ins: decor, letters and numbers are yours to use again and again.{nextDecor ? ` Next up: ${unlockName(nextDecor)}.` : ""}
          </Text>
        )}

      {show("decor") && DECOR.some((d) => ownedDecor.has(d.kind)) &&
        row(
          "Decor",
          <Text className="font-body text-xs font-semibold" style={{ color: scene.subInk }}>
            Yours · use again and again
          </Text>,
          DECOR.filter((d) => ownedDecor.has(d.kind)).map((d) => decorBtn(d))
        )}

      {show("decor") && [...LETTERS, ...DIGITS].some((ch) => ownedDecor.has(`ch_${ch}` as DecorKind)) &&
        row(
          "Letters and numbers",
          <Text className="font-body text-xs font-semibold" style={{ color: scene.subInk }}>
            {[...LETTERS, ...DIGITS].filter((ch) => ownedDecor.has(`ch_${ch}` as DecorKind)).length} of 36 · earned through rare choices
          </Text>,
          [...LETTERS, ...DIGITS].filter((ch) => ownedDecor.has(`ch_${ch}` as DecorKind)).map((ch) => (
            <Pressable key={ch} onPress={() => addDecor(`ch_${ch}`)} accessibilityRole="button" accessibilityLabel={`Add ${ch}`} className="hover:scale-110">
              <ArtSticker id={`decor:ch_${ch}:x`} size={IS_PHONE ? 40 : 34} />
            </Pressable>
          ))
        )}

      {pickReady && (
        <Pressable
          onPress={() => setSheet({ type: "pack", id: (PACKS.filter(canPickFrom).pop() as Pack).id })}
          accessibilityRole="button"
          className="mt-3 self-start rounded-full px-4 py-2 hover:scale-105"
          style={{ backgroundColor: PURPLE }}
        >
          <Text className="font-body text-sm font-bold text-white">Pick a pack sticker</Text>
        </Pressable>
      )}

      {lockedBgPack &&
        row(
          `${lockedBgPack.name} pack`,
          <Pressable onPress={() => setSheet({ type: "pack", id: lockedBgPack.id })} className="hover:opacity-70">
            <Text className="font-body text-xs font-bold" style={{ color: scene.isDark ? "#E2CCF7" : PURPLE }}>
              🔒 {doneCount(lockedBgPack)} of {lockedBgPack.challenges.length} →
            </Text>
          </Pressable>,
          packStickers(lockedBgPack.id).map((s) => trayItem(s, true, () => setSheet({ type: "pack", id: lockedBgPack.id })))
        )}

      {openPacks.map((pk) => {
        if (!show(`pack:${pk.id}`)) return null;
        const have = owned(pk.id);
        const left = have.filter((s) => !onPage.has(s.id));
        if (!have.length) return <View key={pk.id}>{row(`${pk.name} pack`, null, <Text className="font-body text-xs" style={{ color: scene.subInk }}>{pickReady ? "Pick your first one." : `Your next pick comes in ${moreText({ kind: "total" }, toNextPick).replace(" more", "")}.`}</Text>)}</View>;
        // Stretchable scenery from the pack (vine row, grass): always there to use again.
        const tools = PACK_DECOR.filter((d) => d.pack === pk.id);
        if (IS_PHONE && !left.length && !tools.length) return <View key={pk.id}>{row(`${pk.name} pack`, null, <Text className="font-body text-xs" style={{ color: scene.subInk }}>All on your pages</Text>)}</View>;
        return left.length || tools.length ? <View key={pk.id}>{row(`${pk.name} pack`, placeAllBtn(left.map((s) => s.id), pk.id), <>{tools.map((d) => decorBtn(d))}{left.map((s) => trayItem(s))}</>)}</View> : null;
      })}

      {show("daily") && row(
        "Daily",
        <View className="flex-row items-center" style={{ gap: 6 }}>
          {daily.length > 0 && (
            <Pressable onPress={() => setSheet({ type: "give" })} accessibilityRole="button" className="rounded-full px-2.5 py-1 hover:scale-105" style={{ backgroundColor: "#FBEAE4" }}>
              <Text className="font-body text-xs font-bold" style={{ color: "#B5443A" }}>🎁 Give one</Text>
            </Pressable>
          )}
          {placeAllBtn(dailyTray.map((s) => s.id), "daily")}
        </View>,
        <>
          {dailyTray.length === 0 && (
            <Text className="font-body text-xs" style={{ color: scene.subInk }}>
              {daily.length ? "All on your pages" : "Check in to get today's sticker"}
            </Text>
          )}
          {shownDaily.map((s) => trayItem(s))}
          {!showAllDaily && dailyTray.length > 6 && more(dailyTray.length - 6, () => setShowAllDaily(true))}
        </>
      )}

      {show("ms") && row(
        "Milestones",
        placeAllBtn(msTray.map((s) => s.id), "milestones"),
        <>
          {msTray.map((s) => trayItem(s))}
          {nextMs && (
            <Pressable
              onPress={() => setInfo(`Next: ${nextMs.how}`)}
              style={{ width: TRAY, height: TRAY, borderRadius: TRAY, borderWidth: 1.5, borderStyle: "dashed", borderColor: scene.subInk, alignItems: "center", justifyContent: "center" }}
            >
              <Text className="font-display text-sm" style={{ color: scene.subInk }}>
                {nextMs.n}
              </Text>
            </Pressable>
          )}
        </>
      )}

      {show("notes") && noteTray.length > 0 && row("✉ Notes from friends", placeAllBtn(noteTray.map((s) => s.id), "notes"), noteTray.map((s) => trayItem(s)))}

      {show("daily") && (wrappedGifts.length > 0 || giftArts.some((a) => !onPage.has(a.id))) &&
        row(
          "🎁 Gifts from friends",
          placeAllBtn(giftArts.filter((a) => !onPage.has(a.id)).map((a) => a.id), "gifts"),
          <>
            {wrappedGifts.map((g) => (
              <Pressable key={g.id} onPress={() => setSheet({ type: "gift", id: g.id })} accessibilityRole="button" accessibilityLabel="Open a gift" className="items-center hover:scale-105" style={{ width: TRAY + 10 }}>
                <Text style={{ fontSize: TRAY * 0.7 }}>🎁</Text>
                <Text className="font-body text-xs font-bold" style={{ color: scene.ink }} numberOfLines={1}>
                  {friendNames.get(g.from_user) ?? "A friend"}
                </Text>
              </Pressable>
            ))}
            {giftArts.filter((a) => !onPage.has(a.id)).map((a) => trayItem(a))}
          </>
        )}

      {show("daily") && partyArts.some((a) => !onPage.has(a.id)) &&
        row(
          "🎄 The Christmas Sticker Party",
          placeAllBtn(partyArts.filter((a) => !onPage.has(a.id)).map((a) => a.id), "party"),
          partyArts.filter((a) => !onPage.has(a.id)).map((a) => trayItem(a))
        )}

      {show("daily") && surveyArts.some((a) => !onPage.has(a.id)) &&
        row("💜 Thank you", null, surveyArts.filter((a) => !onPage.has(a.id)).map((a) => trayItem(a)))}

      {show("physical") && physical.length > 0 && row("Physical ★", null, physical.map(physicalItem))}
    </View>
  );

  // Sticker challenges: under the book on computers; in the ⋯ menu on phones (2026-12-24).
  const challengesBlock = () => (
    <>
              {/* Physical ★ challenges */}
              {physical.length > 0 && (
                <View className="mt-5 rounded-3xl px-4 py-4" style={[glassSurface, { borderColor: "rgba(255,210,63,0.75)", borderWidth: 1.5 }]}>
                  <Text className="mb-2 font-body text-xs font-bold uppercase tracking-widest" style={{ color: scene.ink }}>
                    Physical sticker challenges ★
                  </Text>
                  {physical.map((c) => challengeRow(c))}
                </View>
              )}

              {/* Every sticker pack's challenges in one list (2026-12-16).
                  Unlocked packs fold to one line; tap a pack to open it. */}
              <View className="mt-5 rounded-3xl px-4 py-4" style={glassSurface}>
                <Text className="mb-2 font-body text-xs font-bold uppercase tracking-widest" style={{ color: scene.ink }}>
                  Sticker pack challenges
                </Text>
                <Text className="mb-3 font-body text-xs font-semibold" style={{ color: scene.ink }}>
                  Finish a pack's challenges to open it. Every 7 check-ins, pick one sticker from an open pack.
                </Text>
                {PACKS.map((pk) => {
                  const open = unlocked(pk);
                  return (
                    <View key={pk.id} className="mb-2 rounded-2xl px-3 py-2" style={{ backgroundColor: "rgba(255,255,255,0.6)" }}>
                      <Pressable
                        onPress={() => (trackPackViewed({ pack: pk.id, unlocked: open, from: "challenge_list" }), setSheet({ type: "pack", id: pk.id }))}
                        className="flex-row items-center justify-between py-1 hover:opacity-80"
                      >
                        <View className="flex-row items-center" style={{ gap: 8 }}>
                          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: pk.color }} />
                          <Text className="font-body text-sm font-bold" style={{ color: INK }}>
                            {pk.name}
                          </Text>
                        </View>
                        <Text className="font-body text-xs font-bold" style={{ color: open ? "#3E7D3A" : SUB }}>
                          {open ? `${owned(pk.id).length} of ${packStickers(pk.id).length} stickers` : `${doneCount(pk)} of ${pk.challenges.length} →`}
                        </Text>
                      </Pressable>
                      {!open && packChallengeList(pk, open)}
                    </View>
                  );
                })}
              </View>
    </>
  );

  // Phones (2026-12-24, calmer pass): under the page, just the three newest
  // stickers you haven't placed yet, plus More for the whole collection.
  const trayIds = [
    ...surveyArts.filter((a) => !onPage.has(a.id)),
    ...partyArts.filter((a) => !onPage.has(a.id)),
    ...giftArts.filter((a) => !onPage.has(a.id)),
    ...dailyTray,
    ...noteTray,
    ...msTray,
  ].slice(0, 3);
  const phoneTray = () => (
    <View
      className="flex-row items-center justify-center"
      style={{ position: "absolute", left: 0, right: 0, bottom: 14, gap: 12 }}
      pointerEvents="box-none"
    >
      {trayIds.length > 0 ? (
        <View
          className="flex-row items-center rounded-full px-4"
          style={{ height: 62, gap: 12, backgroundColor: "rgba(255,250,242,0.97)", shadowColor: "#3C1E3C", shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } }}
        >
          {trayIds.map((a) => (
            <Pressable
              key={a.id}
              onPress={() => {
                haptic.tap();
                tapToPlace(a.id);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Put ${a.name} on this page`}
            >
              <ArtSticker id={a.id} size={44} />
            </Pressable>
          ))}
          <Pressable
            onPress={() => {
              haptic.tap();
              setSheet({ type: "add" });
            }}
            accessibilityRole="button"
            accessibilityLabel="All your stickers"
            hitSlop={8}
          >
            <Text className="font-body text-sm font-bold" style={{ color: PURPLE }}>
              More
            </Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={() => {
            haptic.tap();
            setSheet({ type: "add" });
          }}
          accessibilityRole="button"
          className="flex-row items-center rounded-full px-5"
          style={{ height: 46, gap: 6, borderWidth: 1.5, borderColor: "rgba(74,52,72,0.25)", backgroundColor: "rgba(255,250,242,0.97)" }}
        >
          <Text style={{ fontSize: 17, color: INK, fontWeight: "700" }}>＋</Text>
          <Text className="font-body text-sm font-bold" style={{ color: INK }}>
            Add stickers
          </Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <Scene edges={["top", "bottom"]}>
      <View ref={rootRef} className="flex-1" onLayout={measure}>
        <BookScroll refreshControl={held ? undefined : pull} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled"
          ref={scrollRef}
          // Phones (2026-12-24): the book always scrolls; stickers take their
          // own touches now, so picking one no longer freezes the page.
          scrollEnabled={!drag && !held}
          className="flex-1"
          onScroll={measure}
          scrollEventThrottle={64}
          contentContainerStyle={{
            paddingHorizontal: full || IS_PHONE ? 8 : 20,
            paddingTop: full ? 8 : IS_PHONE ? 12 : 20,
            paddingBottom: DOCK ? DOCK_H + 24 : IS_PHONE ? 120 : 40,
            width: "100%",
            maxWidth: full ? undefined : bookArea,
            alignSelf: WIDE ? "flex-start" : "center",
            marginLeft: WIDE ? wideLeft : undefined,
          }}
        >
          {full && (
            <View className="mb-2 flex-row items-center justify-between px-1">
              <Text className="font-body text-sm font-bold" style={{ color: scene.ink }}>
                {ONE ? `Page ${spread * 2 + side + 1} of ${pageCount}` : `Pages ${spread * 2 + 1}–${spread * 2 + 2} of ${pageCount}`}
              </Text>
              <Pressable
                onPress={() => setFull(false)}
                accessibilityRole="button"
                accessibilityLabel="Leave full screen"
                hitSlop={8}
                className="rounded-full px-4 py-2"
                style={{ backgroundColor: "rgba(255,255,255,0.85)" }}
              >
                <Text className="font-body text-sm font-bold" style={{ color: INK }}>
                  ✕ Close
                </Text>
              </Pressable>
            </View>
          )}
          {!full && IS_PHONE && settings && (
            // Phone layout A (2026-12-11): the title (tap to rename) and the mailbox.
            <View className="mb-3 flex-row items-center justify-between px-2">
              {editingTitle ? (
                <TextInput
                  autoFocus
                  defaultValue={settings.title}
                  maxLength={40}
                  onSubmitEditing={(e) => {
                    updateSettings({ ...settings, title: e.nativeEvent.text.trim() || "My Sticker Book" });
                    setEditingTitle(false);
                  }}
                  onBlur={() => setEditingTitle(false)}
                  className="mr-2 flex-1 font-display text-2xl font-medium"
                  style={{ color: scene.ink }}
                />
              ) : (
                <Pressable onPress={() => setEditingTitle(true)} className="mr-2 flex-1 flex-row items-center" style={{ gap: 6 }} accessibilityLabel="Rename your sticker book">
                  <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} className="shrink font-display text-2xl font-medium" style={{ color: scene.ink }}>
                    {settings.title}
                  </Text>
                  <Text style={{ fontSize: 15, color: scene.subInk }}>✎</Text>
                </Pressable>
              )}
              {/* Small icons instead of a row of big buttons (2026-12-11). */}
              <View className="flex-row items-center" style={{ gap: 6 }}>
                {/* No Full screen on phones (2026-12-21): the page already fills the width, so it changed almost nothing. */}
                {undo.length > 0 && (
                  <SmallIcon label="Undo" onPress={undoLast}>↶</SmallIcon>
                )}
                <SmallIcon label="More: add pages, all stickers, reset" onPress={() => setSheet({ type: "menu" })}>⋯</SmallIcon>
                <MailboxButton count={unread} onPress={() => {
                  trackMailboxOpened({ unread });
                  if (user) void markMailSeen(user.id);
                  setSheet({ type: "mail" });
                }} />
              </View>
            </View>
          )}
          {!full && !IS_PHONE && (
          <View className="mb-2 flex-row items-center justify-between">
            <Pressable onPress={() => router.push("/")} className="px-2 py-2 hover:opacity-70">
              <Text className="font-body text-sm font-bold" style={{ color: scene.subInk }}>
                ← Home
              </Text>
            </Pressable>
            <View className="flex-row" style={{ gap: 8 }}>
              <Pressable onPress={() => setSheet({ type: "all" })} className="rounded-full px-3 py-1.5 hover:scale-105" style={{ backgroundColor: "rgba(255,255,255,0.7)" }}>
                <Text className="font-body text-xs font-bold" style={{ color: INK }}>
                  All stickers
                </Text>
              </Pressable>
              <MailboxButton count={unread} small onPress={() => {
                trackMailboxOpened({ unread });
                if (user) void markMailSeen(user.id);
                setSheet({ type: "mail" });
              }} />
            </View>
          </View>
          )}

          {entries === null || !settings ? (
            <View className="items-center py-10">
              <ActivityIndicator color="#E97451" />
            </View>
          ) : (
            <>
              {/* Title: tap to rename */}
              {full || IS_PHONE ? null : editingTitle ? (
                <TextInput
                  autoFocus
                  defaultValue={settings.title}
                  maxLength={40}
                  onSubmitEditing={(e) => {
                    updateSettings({ ...settings, title: e.nativeEvent.text.trim() || "My Sticker Book" });
                    setEditingTitle(false);
                  }}
                  onBlur={(e) => {
                    const t = (e.nativeEvent as unknown as { text?: string }).text;
                    if (t !== undefined) updateSettings({ ...settings, title: t.trim() || "My Sticker Book" });
                    setEditingTitle(false);
                  }}
                  className="font-display text-3xl font-medium"
                  style={{ color: scene.ink, borderBottomWidth: 1, borderColor: "rgba(107,91,68,0.3)", paddingVertical: 2 }}
                />
              ) : (
                <Pressable onPress={() => setEditingTitle(true)} className="flex-row items-center gap-2 self-start">
                  <Text className="font-display text-3xl font-medium" style={{ color: scene.ink }}>
                    {settings.title}
                  </Text>
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.6)", alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontSize: 12, color: SUB }}>✎</Text>
                  </View>
                </Pressable>
              )}

              <View className="mb-2 mt-3 flex-row flex-wrap items-center justify-between" style={full || IS_PHONE ? { display: "none" } : { rowGap: 8 }}>
                <View className="flex-row flex-wrap items-center" style={{ gap: 8 }}>
                  {Platform.OS !== "web" && (
                    <Pressable
                      onPress={() => {
                        haptic.tap();
                        setSelected(null);
                        setFull(true);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Full screen"
                      className="rounded-full px-3 py-1.5"
                      style={{ backgroundColor: "rgba(255,255,255,0.7)" }}
                    >
                      <Text className="font-body text-xs font-bold" style={{ color: INK }}>
                        ⤢ Full screen
                      </Text>
                    </Pressable>
                  )}
                  <Text className="font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                    Pages {spread * 2 + 1}–{spread * 2 + 2} of {pageCount}
                  </Text>
                  {pageCount < MAX_PAGES && spread === SPREADS - 1 && settings && (
                    <Pressable
                      onPress={() => {
                        const bgs = [...settings.bgs];
                        while (bgs.length < SPREADS + 1) bgs.push("blank");
                        trackPagesAdded({ pages: pageCount + 2 });
            updateSettings({ ...settings, pages: pageCount + 2, bgs });
                        setSpread(SPREADS);
                      }}
                      className="rounded-full px-3 py-1.5 hover:scale-105"
                      style={{ backgroundColor: "rgba(255,255,255,0.7)" }}
                    >
                      <Text className="font-body text-xs font-bold" style={{ color: INK }}>
                        + Add pages
                      </Text>
                    </Pressable>
                  )}
                  {placed.some((p) => Math.floor(p.page / 2) === spread) && (
                    <Pressable
                      onPress={() => {
                        if (!confirmClear) {
                          setConfirmClear(true);
                          setTimeout(() => setConfirmClear(false), 4000);
                          return;
                        }
                        persist(placed.filter((p) => Math.floor(p.page / 2) !== spread));
                        setSelected(null);
                        setConfirmClear(false);
                      }}
                      className="rounded-full px-3 py-1.5 hover:scale-105"
                      style={{ backgroundColor: confirmClear ? "#E8826F" : "rgba(255,255,255,0.7)" }}
                    >
                      <Text className="font-body text-xs font-bold" style={{ color: confirmClear ? "#fff" : INK }}>
                        {confirmClear ? "Tap again to clear" : "↺ Reset pages"}
                      </Text>
                    </Pressable>
                  )}
                </View>
                <View className="flex-row" style={{ gap: 6 }}>
                  <Pressable onPress={() => setSheet({ type: "arrange" })} className="rounded-full px-3 py-1.5 hover:scale-105" style={{ backgroundColor: "rgba(255,255,255,0.7)" }}>
                    <Text className="font-body text-xs font-bold" style={{ color: INK }}>
                      ⇄ Arrange pages
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => setSheet({ type: "bg" })} className="rounded-full px-3 py-1.5 hover:scale-105" style={{ backgroundColor: "rgba(255,255,255,0.7)" }}>
                    <Text className="font-body text-xs font-bold" style={{ color: INK }}>
                      🎨 Background
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* The open book: two facing pages (one on phones) */}
              <View
                style={{
                  alignSelf: "center",
                  padding: 6,
                  paddingBottom: 8,
                  borderRadius: 20,
                  backgroundColor: "#C9A2D8",
                  shadowColor: "#3C1E32",
                  shadowOpacity: 0.22,
                  shadowRadius: 20,
                  shadowOffset: { width: 0, height: 12 },
                }}
              >
                <GestureDetector gesture={pageTwoFinger}>
                <View ref={spreadRef} onLayout={measure} className="flex-row" style={{ gap: 2 }} {...swipe.panHandlers}>
                  {ONE ? renderPage(side) : renderPage(0)}
                  {!ONE && renderPage(1)}
                  {!ONE && <View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: pageW - 1, width: 4, backgroundColor: "rgba(80,50,30,0.18)" }} />}
                  {renderPlaced()}
                </View>
                </GestureDetector>
              </View>

              {/* Public or private, one under each page, outside the book so
                  stickers never cover it (2026-12-10). */}
              {settings && !full && !ONE && (
                <View className="mt-2 flex-row" style={{ gap: 2, alignSelf: "center" }}>
                  {[0, 1].map((side) => {
                    const n = spread * 2 + side;
                    const priv = isPrivate(n);
                    return (
                      <View key={side} style={{ width: pageW + (side ? 0 : 6), alignItems: "center" }}>
                        <Pressable
                          onPress={() => togglePrivate(n)}
                          accessibilityRole="button"
                          accessibilityLabel={priv ? `Page ${n + 1} is private. Make it public` : `Page ${n + 1} is public. Make it private`}
                          hitSlop={6}
                          className="items-center justify-center rounded-full hover:opacity-80"
                          style={{ width: 30, height: 30, backgroundColor: priv ? "rgba(74,52,72,0.85)" : "rgba(255,255,255,0.75)" }}
                        >
                          <Text style={{ fontSize: 15 }}>{priv ? "🔒" : "👀"}</Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Phones (2026-12-11): one slim row under the page: private/public,
                  page number, arrows. Swiping turns pages too. */}
              {ONE && settings && (() => {
                const n = spread * 2 + side;
                const priv = isPrivate(n);
                const small = (dir: "left" | "right", on: boolean, go: () => void) => (
                  <Pressable
                    onPress={go}
                    disabled={!on}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={dir === "left" ? "Previous page" : "Next page"}
                    style={{ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: on ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.35)" }}
                  >
                    <Chevron dir={dir} color={on ? INK : "rgba(46,36,22,0.3)"} />
                  </Pressable>
                );
                return (
                  <View className="mt-2 flex-row items-center justify-between px-1">
                    {/* Private or public lives in the ⋯ menu on phones (2026-12-21);
                        a small lock shows here only when the page is private. */}
                    <View style={{ width: 44 }}>{priv && <Text accessibilityLabel={`Page ${n + 1} is private`} style={{ fontSize: 16 }}>🔒</Text>}</View>
                    <View className="flex-row items-center" style={{ gap: 10 }}>
                      {small("left", n > 0, () => turn(-1))}
                      <Text className="font-body text-sm font-bold" style={{ color: scene.ink, minWidth: 64, textAlign: "center" }}>
                        {n + 1} of {pageCount}
                      </Text>
                      {small("right", n < pageCount - 1, () => turn(1))}
                    </View>
                    <View style={{ width: 44 }} />
                  </View>
                );
              })()}

              {/* Page turner (computer) */}
              {ONE ? null : IS_PHONE && full ? (
                <View className="mt-3 items-center">
                  <View className="flex-row items-center" style={{ gap: 5 }}>
                    {Array.from({ length: SPREADS }).map((_, i) => (
                      <View key={i} style={{ width: i === spread ? 18 : 7, height: 7, borderRadius: 99, backgroundColor: i === spread ? PURPLE : "rgba(255,255,255,0.6)" }} />
                    ))}
                  </View>
                  {!selected && (
                    <Text className="mt-1.5 font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                      Swipe to turn · pinch a sticker to resize it
                    </Text>
                  )}
                </View>
              ) : (
              <View className="mt-3 flex-row items-center justify-between px-1">
                <Pressable
                  onPress={() => setSpread(Math.max(0, spread - 1))}
                  disabled={spread === 0}
                  accessibilityLabel="Previous pages"
                  className="hover:scale-105"
                  style={{
                    width: ARROW,
                    height: ARROW,
                    borderRadius: ARROW / 2,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: spread === 0 ? "rgba(255,255,255,0.35)" : PURPLE,
                    shadowColor: "#3C1E32",
                    shadowOpacity: spread === 0 ? 0 : 0.18,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 3 },
                  }}
                >
                  <Chevron dir="left" color={spread === 0 ? "rgba(46,36,22,0.3)" : "#fff"} />
                </Pressable>
                <View className="flex-row items-center" style={{ gap: 5 }}>
                  {Array.from({ length: SPREADS }).map((_, i) => (
                    <View key={i} style={{ width: i === spread ? 18 : 7, height: 7, borderRadius: 99, backgroundColor: i === spread ? PURPLE : "rgba(107,91,68,0.3)" }} />
                  ))}
                </View>
                <Pressable
                  onPress={() => setSpread(Math.min(SPREADS - 1, spread + 1))}
                  disabled={spread === SPREADS - 1}
                  accessibilityLabel="Next pages"
                  className="hover:scale-105"
                  style={{
                    width: ARROW,
                    height: ARROW,
                    borderRadius: ARROW / 2,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: spread === SPREADS - 1 ? "rgba(255,255,255,0.35)" : PURPLE,
                    shadowColor: "#3C1E32",
                    shadowOpacity: spread === SPREADS - 1 ? 0 : 0.18,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 3 },
                  }}
                >
                  <Chevron dir="right" color={spread === SPREADS - 1 ? "rgba(46,36,22,0.3)" : "#fff"} />
                </Pressable>
              </View>
              )}

              {/* Phones (2026-12-24): a picked sticker's buttons float above it on the page. */}
              {IS_PHONE ? null : selected && placed.some((p) => p.id === selected) ? (
                <View nativeID="sticker-tools" className="mb-1 flex-row items-center justify-center" style={{ gap: 8 }}>
                  <Text className="font-body text-xs font-semibold" style={{ color: scene.ink }} numberOfLines={1}>
                    {stickerById(selected)?.name ?? stickerName(selected as StickerKind)}
                  </Text>
                  {canGive(selected) && (
                    <Pressable onPress={() => setSheet({ type: "give", sticker: selected })} className="rounded-full px-3 py-1.5 hover:opacity-80" style={{ backgroundColor: "#FBEAE4" }}>
                      <Text className="font-body text-xs font-bold" style={{ color: "#B5443A" }}>Give to a friend</Text>
                    </Pressable>
                  )}
                  {[
                    { label: "−", size: -0.15 },
                    { label: "+", size: 0.15 },
                  ].map((b) => (
                    <Pressable
                      key={b.label}
                      accessibilityLabel={b.size < 0 ? "Make smaller" : "Make bigger"}
                      onPress={() => {
                        haptic.tap();
                        if (selected) setSize(selected, b.size);
                      }}
                      className="hover:scale-105"
                      style={{ width: IS_PHONE ? 42 : 32, height: IS_PHONE ? 42 : 32, borderRadius: 21, backgroundColor: "rgba(255,255,255,0.9)", alignItems: "center", justifyContent: "center" }}
                    >
                      <Text style={{ fontSize: 18, fontWeight: "700", color: INK, marginTop: -2 }}>{b.label}</Text>
                    </Pressable>
                  ))}
                  {[
                    { label: "↺", by: -15 },
                    { label: "↻", by: 15 },
                  ].map((b) => (
                    <Pressable
                      key={b.label}
                      onPress={() => {
                        const p = placed.find((x) => x.id === selected);
                        if (p) setRot(p.id, p.rot + b.by, true);
                      }}
                      className="hover:scale-105"
                      style={{ width: IS_PHONE ? 42 : 32, height: IS_PHONE ? 42 : 32, borderRadius: 21, backgroundColor: "rgba(255,255,255,0.9)", alignItems: "center", justifyContent: "center" }}
                    >
                      <Text style={{ fontSize: 16, color: INK }}>{b.label}</Text>
                    </Pressable>
                  ))}
                  {/* Decor on computers: wider/narrower, copy, remove (2026-12-15). */}
                  {selected && isDecor(selected) && (
                    <>
                      {[...DECOR, ...PACK_DECOR].find((d) => selected.startsWith(`decor:${d.kind}:`))?.stretch &&
                        [
                          { label: "↔", by: 0.4, a11y: "Wider" },
                          { label: "→←", by: -0.4, a11y: "Narrower" },
                        ].map((b) => (
                          <Pressable
                            key={b.a11y}
                            accessibilityLabel={b.a11y}
                            onPress={() => setWide(selected, b.by)}
                            className="hover:scale-105"
                            style={{ minWidth: 32, height: 32, paddingHorizontal: 8, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.9)", alignItems: "center", justifyContent: "center" }}
                          >
                            <Text style={{ fontSize: 13, fontWeight: "700", color: INK }}>{b.label}</Text>
                          </Pressable>
                        ))}
                      <Pressable onPress={() => copyDecor(selected)} className="rounded-full px-3 py-1.5 hover:opacity-80" style={{ backgroundColor: "rgba(255,255,255,0.9)" }}>
                        <Text className="font-body text-xs font-bold" style={{ color: INK }}>Copy</Text>
                      </Pressable>
                      <Pressable onPress={() => removePlaced(selected)} className="rounded-full px-3 py-1.5 hover:opacity-80" style={{ backgroundColor: "#FCE6E1" }}>
                        <Text className="font-body text-xs font-bold" style={{ color: "#B0503F" }}>Remove</Text>
                      </Pressable>
                    </>
                  )}
                  <Pressable onPress={() => setSelected(null)} className="rounded-full px-3 py-1.5 hover:opacity-80" style={{ backgroundColor: PURPLE }}>
                    <Text className="font-body text-xs font-bold text-white">Done</Text>
                  </Pressable>
                </View>
              ) : (
                <Text className="mb-1 min-h-[16px] text-center font-body text-xs font-semibold" style={{ color: scene.ink }}>
                  {info ?? ""}
                </Text>
              )}

              {!full && (<>
              {/* Sticker Collection: inline on computers; on phones it opens
                  from "+ Add stickers" so the page gets the screen (2026-12-15). */}
              {IS_PHONE ? null : WIDE || DOCK ? null : (
                collectionCard()
              )}

              {!IS_PHONE && challengesBlock()}
              </>)}
            </>
          )}
        </BookScroll>

        {/* Wide computer screens (2026-12-15): the collection sits beside the
            book and scrolls on its own, so a sticker never has to be dragged
            up past the fold. */}
        {WIDE && settings && (
          <View style={{ position: "absolute", top: 20, bottom: 20, right: 24, width: WIDE_PANEL }}>
            <ScrollView contentContainerStyle={{ paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
              {collectionCard()}
            </ScrollView>
          </View>
        )}
        {DOCK && settings && (
          <View style={{ position: "absolute", left: 8, right: 8, bottom: 8, height: DOCK_H, borderRadius: 24, overflow: "hidden" }}>
            <ScrollView contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
              {collectionCard()}
            </ScrollView>
          </View>
        )}

        {IS_PHONE && !full && settings && !sheet && phoneTray()}

        {renderSheet()}

        {justUnlocked && !sheet && (
          <Popup
            art={
              <View className="flex-row flex-wrap justify-center" style={{ gap: 4, maxWidth: 240 }}>
                {packStickers(justUnlocked.id)
                  .slice(0, 8)
                  .map((s) => (
                    <ArtSticker key={s.id} id={s.id} size={48} />
                  ))}
              </View>
            }
            title={`${justUnlocked.name} unlocked`}
            action="Use this background"
            onAction={() => {
              if (settings) {
                const bgs = [...settings.bgs];
                bgs[spread] = justUnlocked.id;
                updateSettings({ ...settings, bgs });
              }
              setJustUnlocked(null);
            }}
            secondary="Later"
            onSecondary={() => setJustUnlocked(null)}
          >
            <PopupText>{pickReady ? "The background is yours. Now pick one of its stickers to keep." : "The background is yours. You pick its stickers one at a time."}</PopupText>
          </Popup>
        )}

        {openedNote && (
          <Popup
            art={<NoteCard info={noteInfo(openedNote)} size={150} full />}
            title={`A note from ${noteInfo(openedNote)?.from ?? "a friend"}`}
            action={onPage.has(openedNote) ? "Done" : "Stick it in my book"}
            onAction={() => {
              if (!onPage.has(openedNote)) {
                haptic.press();
                trackStickerPlaced({ kind: "note", from: "note" });
                persist([...placed, { id: openedNote, page: spread * 2 + (ONE ? side : 0), x: 0.5, y: 0.45, rot: -3 }]);
              }
              setOpenedNote(null);
            }}
            secondary="Later"
            onSecondary={() => setOpenedNote(null)}
          >
            {!onPage.has(openedNote) && <PopupText>It's a sticker now. You'll find it in your collection.</PopupText>}
          </Popup>
        )}

        {showIntro && entries && !justUnlocked && (
          <Popup
            art={
              <>
                <View style={{ transform: [{ rotate: "-10deg" }] }}>
                  <ArtSticker id={(daily[0] ?? stickerById("ms:first"))?.id ?? "ms:first"} size={64} />
                </View>
                <View style={{ marginHorizontal: 4 }}>
                  <ArtSticker id="pack:farm:barn" size={80} />
                </View>
                <View style={{ transform: [{ rotate: "10deg" }] }}>
                  <ArtSticker id="ms:streak7" size={64} />
                </View>
              </>
            }
            title="Your sticker book"
            action="Start decorating"
            onAction={() => {
              setShowIntro(false);
              if (user) void markIntroSeen(user.id);
            }}
          >
            <PopupText>Every day you check in, you get a new sticker. Drag it onto any page.</PopupText>
            <PopupText>Pick a background for each pair of pages. Your stickers stay put.</PopupText>
            <PopupText>Finish challenges to open sticker packs. Every 7 check-ins, pick one pack sticker to keep.</PopupText>
          </Popup>
        )}

        {/* The sticker being dragged follows the pointer */}
        {drag && (
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              zIndex: 60,
              transform: [
                ...ghost.getTranslateTransform(),
                { rotate: `${drag.from === "page" ? (placed.find((p) => p.id === drag.id)?.rot ?? 0) : -6}deg` },
                { scale: 1.05 },
              ],
            }}
          >
            <ArtSticker id={drag.id} size={Math.round(placedSize * dragK.current)} wide={placed.find((p) => p.id === drag.id)?.w} bare />
          </Animated.View>
        )}
      </View>
    </Scene>
    </GestureHandlerRootView>
  );
}

/**
 * The round handle on a selected sticker: drag it around to turn the sticker.
 * The angle follows the line from the sticker's centre to your finger.
 */
function RotateHandle({
  center,
  startRot,
  onTurn,
  onDone,
  resize,
}: {
  center: () => { x: number; y: number };
  startRot: number;
  onTurn: (rot: number) => void;
  onDone: (rot: number) => void;
  /** Drag to resize instead of turn: startRot is the size, and the value
   *  follows how far the finger is from the sticker's middle (2026-12-09). */
  resize?: boolean;
}) {
  const ref = useRef<any>(null);
  const cb = useRef({ center, startRot, onTurn, onDone });
  cb.current = { center, startRot, onTurn, onDone };
  const g = useRef<{ c: { x: number; y: number }; a0: number; d0: number; r0: number; last: number } | null>(null);
  const angle = (c: { x: number; y: number }, x: number, y: number) => (Math.atan2(y - c.y, x - c.x) * 180) / Math.PI;
  const dist = (c: { x: number; y: number }, x: number, y: number) => Math.max(8, Math.hypot(x - c.x, y - c.y));
  const begin = (x: number, y: number) => {
    const c = cb.current.center();
    g.current = { c, a0: angle(c, x, y), d0: dist(c, x, y), r0: cb.current.startRot, last: cb.current.startRot };
  };
  const turn = (x: number, y: number) => {
    if (!g.current) return;
    const r = resize
      ? Math.min(2.5, Math.max(0.2, g.current.r0 * (dist(g.current.c, x, y) / g.current.d0)))
      : g.current.r0 + angle(g.current.c, x, y) - g.current.a0;
    g.current.last = r;
    cb.current.onTurn(r);
  };
  const end = () => {
    if (g.current) cb.current.onDone(g.current.last);
    g.current = null;
  };

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const el = ref.current as unknown as HTMLElement | null;
    if (!el?.addEventListener) return;
    let pid: number | null = null;
    const down = (e: PointerEvent) => {
      e.stopPropagation(); // don't start dragging the sticker
      e.preventDefault();
      pid = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // older browsers
      }
      begin(e.clientX, e.clientY);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      e.stopPropagation();
      e.preventDefault();
      turn(e.clientX, e.clientY);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      e.stopPropagation();
      pid = null;
      end();
    };
    const touchMove = (e: TouchEvent) => {
      if (pid !== null) e.preventDefault();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("touchmove", touchMove, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("touchmove", touchMove);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => begin(e.nativeEvent.pageX, e.nativeEvent.pageY),
        onPanResponderMove: (_e, s) => turn(s.moveX, s.moveY),
        onPanResponderRelease: end,
        onPanResponderTerminate: end,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  return (
    <View
      ref={ref}
      {...(Platform.OS === "web" ? {} : responder.panHandlers)}
      style={[
        {
          position: "absolute",
          ...(resize ? { bottom: -18 } : { top: -18 }),
          right: -18,
          width: IS_PHONE ? 36 : 30,
          height: IS_PHONE ? 36 : 30,
          borderRadius: 18,
          backgroundColor: resize ? "#E97451" : "#8E5CB8",
          borderWidth: 2,
          borderColor: "#fff",
          alignItems: "center",
          justifyContent: "center",
        },
        Platform.OS === "web" ? ({ cursor: resize ? "nwse-resize" : "grab", touchAction: "none" } as object) : null,
      ]}
    >
      <Text style={{ color: "#fff", fontSize: 14, fontWeight: "800", marginTop: -1 }}>{resize ? "⤡" : "⟳"}</Text>
    </View>
  );
}

/**
 * Something you can press and drag; a tap without moving counts as a tap.
 * On the web this listens to pointer events directly (mouse and finger
 * alike) with touch-action off, so a phone browser drags the sticker
 * instead of scrolling the page. In the native app it uses PanResponder.
 */
/** Phones (2026-12-21, second pass): tap a sticker to pick it, then drag it.
 *  A sticker that isn't picked never moves, so a swipe over it scrolls the
 *  book. Guessing from how long the finger rested felt random. */

/** Set by the screen: stops its scroll view from moving while a sticker is held. */
let lockScroll: (on: boolean) => void = () => {};

function Draggable({
  drag,
  hidden,
  onStart,
  onMove,
  onEnd,
  onTap,
  onPinch,
  armed,
  style,
  children,
}: {
  drag: Drag;
  /** Phones: this sticker is picked, so a finger on it moves it right away. */
  armed?: boolean;
  hidden?: boolean;
  onStart: (d: Drag, x: number, y: number) => void;
  onMove: (x: number, y: number) => void;
  onEnd: (d: Drag, x: number, y: number) => void;
  onTap?: () => void;
  /** Phones: two fingers pinch to resize and twist to turn. ratio is distance
   *  now / at start; deg is the twist since the start. */
  onPinch?: (ratio: number, done: boolean, deg: number) => void;
  style?: object;
  children: React.ReactNode;
}) {
  const moved = useRef(false);
  const cb = useRef({ onStart, onMove, onEnd, onTap, onPinch, drag, armed });
  cb.current = { onStart, onMove, onEnd, onTap, onPinch, drag, armed };
  const pinch = useRef<{ d0: number; a0: number; last: number; deg: number } | null>(null);
  const scrolling = useRef(false);
  const ref = useRef<any>(null);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const el = ref.current as unknown as HTMLElement | null;
    if (!el?.addEventListener) return;
    let start: { x: number; y: number } | null = null;
    let pid: number | null = null;
    let moving = false;
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      start = { x: e.clientX, y: e.clientY };
      pid = e.pointerId;
      moving = false;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // older browsers
      }
      e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      if (!start || e.pointerId !== pid) return;
      if (!moving && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4) {
        moving = true;
        cb.current.onStart(cb.current.drag, e.clientX, e.clientY);
      }
      if (moving) {
        cb.current.onMove(e.clientX, e.clientY);
        e.preventDefault();
      }
    };
    const up = (e: PointerEvent) => {
      if (!start || e.pointerId !== pid) return;
      if (moving) cb.current.onEnd(cb.current.drag, e.clientX, e.clientY);
      else if (e.type === "pointerup") cb.current.onTap?.();
      start = null;
      pid = null;
      moving = false;
    };
    // Some phone browsers still try to scroll unless touchmove is cancelled too.
    const touchMove = (e: TouchEvent) => {
      if (start) e.preventDefault();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("touchmove", touchMove, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("touchmove", touchMove);
    };
  }, []);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => !!cb.current.armed,
        // Not picked: let the book scroll take the touch over.
        onPanResponderTerminationRequest: () => !cb.current.armed,
        // No capture, so the size and turn dots inside a picked sticker get their own touches.
        onStartShouldSetPanResponderCapture: () => false,
        onPanResponderGrant: () => {
          moved.current = false;
          scrolling.current = false;
          if (cb.current.armed) lockScroll(true);
        },
        onPanResponderMove: (e, g) => {
          const t = e.nativeEvent.touches;
          if (t && t.length >= 2) lockScroll(true);
          if (scrolling.current) return;
          if (cb.current.onPinch && t && t.length >= 2) {
            // A second finger: put down any drag first, so the sticker you see
            // is the one that grows and turns (2026-12-19).
            if (moved.current) {
              cb.current.onEnd(cb.current.drag, g.moveX, g.moveY);
              moved.current = false;
            }
            const m = twoTouch(t);
            if (!pinch.current) pinch.current = { d0: m.d, a0: m.a, last: 1, deg: 0 };
            pinch.current.last = m.d / pinch.current.d0;
            pinch.current.deg = angleDiff(m.a, pinch.current.a0);
            cb.current.onPinch(pinch.current.last, false, pinch.current.deg);
            return;
          }
          if (pinch.current) return;
          if (!moved.current && Math.hypot(g.dx, g.dy) > 4) {
            if (!cb.current.armed) {
              scrolling.current = true;
              return;
            }
            moved.current = true;
            // Hold the page still while a sticker is dragged (2026-12-09).
            lockScroll(true);
            cb.current.onStart(cb.current.drag, g.moveX, g.moveY);
          }
          if (moved.current) cb.current.onMove(g.moveX, g.moveY);
        },
        onPanResponderRelease: (_e, g) => {
          lockScroll(false);
          if (pinch.current) {
            cb.current.onPinch?.(pinch.current.last, true, pinch.current.deg);
            pinch.current = null;
            return;
          }
          if (moved.current) cb.current.onEnd(cb.current.drag, g.moveX, g.moveY);
          else if (!scrolling.current) cb.current.onTap?.();
        },
        onPanResponderTerminate: (_e, g) => {
          lockScroll(false);
          if (moved.current) cb.current.onEnd(cb.current.drag, g.moveX, g.moveY);
        },
      }),
    []
  );

  return (
    <View
      ref={ref}
      {...(Platform.OS === "web" ? {} : responder.panHandlers)}
      style={[
        style,
        { opacity: hidden ? 0 : 1 },
        Platform.OS === "web" ? ({ cursor: "grab", touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" } as object) : null,
      ]}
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

export default withPullRefresh(StickerBook);

/** What a note sticker shows: the words, who sent it, and the day. */
function noteInfoFor(n: Note, from?: string) {
  const d = new Date(n.created_at);
  return { body: n.body, from: from ?? "A friend", date: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) };
}

/** Page-turn arrows: a bit smaller on phones, where swiping also works (2026-12-09). */
const ARROW = PHONE_LAYOUT ? 40 : 64;

const IS_PHONE = PHONE_LAYOUT;
// Phones scroll the book with the gesture system's ScrollView, so a finger on a
// sticker moves the sticker and a finger on the page scrolls (2026-12-24).
const BookScroll = (IS_PHONE ? GHScrollView : ScrollView) as typeof ScrollView;
/** Phones show one page at a time (2026-12-11). */
const ONE = IS_PHONE;

/** Computer only (2026-12-15): a sticker's name in a small tag while the
 *  mouse is over it. */
function HoverName({ name, children }: { name?: string; children: React.ReactNode }) {
  // The name shows only while the pointer is on the sticker (2026-12-27).
  // Leave events get lost when a sticker moves or another one is dragged, so
  // names used to stay up on stickers nobody was pointing at. Now any pointer
  // move outside the sticker, a press, or the window losing focus hides it.
  const [on, setOn] = useState(false);
  const ref = useRef<any>(null);
  useEffect(() => {
    if (!on || Platform.OS !== "web") return;
    const el = ref.current as unknown as HTMLElement | null;
    const off = () => setOn(false);
    const move = (e: PointerEvent) => {
      if (!el || !(e.target instanceof Node) || !el.contains(e.target)) setOn(false);
    };
    document.addEventListener("pointermove", move, true);
    document.addEventListener("pointerdown", off, true);
    window.addEventListener("blur", off);
    document.addEventListener("scroll", off, true);
    return () => {
      document.removeEventListener("pointermove", move, true);
      document.removeEventListener("pointerdown", off, true);
      window.removeEventListener("blur", off);
      document.removeEventListener("scroll", off, true);
    };
  }, [on]);
  useEffect(() => {
    if (!name) setOn(false);
  }, [name]);
  if (IS_PHONE || !name) return <>{children}</>;
  return (
    <View
      ref={ref}
      {...({ onPointerEnter: (e: { buttons?: number }) => !e.buttons && setOn(true), onPointerLeave: () => setOn(false) } as object)}
    >
      {children}
      {on && (
        <View
          pointerEvents="none"
          style={{ position: "absolute", bottom: "100%", left: "50%", transform: [{ translateX: -60 }], width: 120, alignItems: "center", zIndex: 50 }}
        >
          <Text numberOfLines={1} style={{ backgroundColor: "rgba(46,36,22,0.88)", color: "#FFF6E9", fontSize: 11, fontWeight: "700", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: "hidden" }}>
            {name}
          </Text>
        </View>
      )}
    </View>
  );
}

function SmallIcon({ label, onPress, children }: { label: string; onPress: () => void; children: string }) {
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,250,242,0.92)", alignItems: "center", justifyContent: "center" }}
    >
      <Text style={{ fontSize: 16, color: INK, fontWeight: "800" }}>{children}</Text>
    </Pressable>
  );
}

function RoundButton({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: "rgba(255,250,242,0.92)", alignItems: "center", justifyContent: "center" }}
    >
      {children}
    </Pressable>
  );
}

/** The mailbox: friends' notes live here, with a count of new ones. */
function MailboxButton({ count, onPress, small }: { count: number; onPress: () => void; small?: boolean }) {
  const s = small ? 34 : 46;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={count ? `Mailbox, ${count} new` : "Mailbox"}
      hitSlop={6}
      className="hover:scale-105"
      style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: "rgba(255,250,242,0.92)", alignItems: "center", justifyContent: "center" }}
    >
      <MailboxIcon size={Math.round(s * 0.7)} />
      {count > 0 && (
        <View
          style={{
            position: "absolute",
            top: -4,
            right: -4,
            minWidth: 20,
            height: 20,
            paddingHorizontal: 4,
            borderRadius: 10,
            backgroundColor: "#E8826F",
            borderWidth: 2,
            borderColor: "#FFFAF2",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: "#fff", fontSize: 11, fontWeight: "800" }}>{count}</Text>
        </View>
      )}
    </Pressable>
  );
}

// ── Two-finger helpers (2026-12-19) ─────────────────────────────────────────
type Touchish = { pageX: number; pageY: number };
function twoTouch(t: ArrayLike<Touchish>) {
  const dx = t[1].pageX - t[0].pageX;
  const dy = t[1].pageY - t[0].pageY;
  return { d: Math.max(10, Math.hypot(dx, dy)), a: (Math.atan2(dy, dx) * 180) / Math.PI };
}
function angleDiff(a: number, b: number) {
  return ((a - b + 540) % 360) - 180;
}

/** Phones: covers the page under the stickers while one is picked. Two fingers
 *  anywhere pinch to size and twist to turn it; one tap puts it down. */
function PinchPad({
  onPinch,
  onPan,
  onTap,
}: {
  onPinch: (ratio: number, done: boolean, deg: number) => void;
  onPan: (dx: number, dy: number, done: boolean) => void;
  onTap: () => void;
}) {
  const cb = useRef({ onPinch, onPan, onTap });
  cb.current = { onPinch, onPan, onTap };
  const panned = useRef(false);
  const st = useRef<{ d0: number; a0: number; last: number; deg: number } | null>(null);
  const moved = useRef(false);
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          moved.current = false;
          panned.current = false;
          st.current = null;
        },
        onPanResponderMove: (e, g) => {
          const t = e.nativeEvent.touches;
          if (Math.hypot(g.dx, g.dy) > 6) moved.current = true;
          // One finger anywhere on the page slides the picked sticker, so a
          // small one doesn't have to be hit exactly (2026-12-21).
          if (!t || t.length < 2) {
            if (moved.current && !st.current) {
              panned.current = true;
              cb.current.onPan(g.dx, g.dy, false);
            }
            return;
          }
          if (panned.current) {
            cb.current.onPan(g.dx, g.dy, true);
            panned.current = false;
          }
          const m = twoTouch(t);
          if (!st.current) st.current = { d0: m.d, a0: m.a, last: 1, deg: 0 };
          st.current.last = m.d / st.current.d0;
          st.current.deg = angleDiff(m.a, st.current.a0);
          cb.current.onPinch(st.current.last, false, st.current.deg);
        },
        onPanResponderRelease: (_e, g) => {
          if (st.current) cb.current.onPinch(st.current.last, true, st.current.deg);
          else if (panned.current) cb.current.onPan(g.dx, g.dy, true);
          else if (!moved.current) cb.current.onTap();
          st.current = null;
          panned.current = false;
        },
        onPanResponderTerminate: (_e, g) => {
          if (st.current) cb.current.onPinch(st.current.last, true, st.current.deg);
          else if (panned.current) cb.current.onPan(g.dx, g.dy, true);
          st.current = null;
          panned.current = false;
        },
      }),
    []
  );
  return <View {...responder.panHandlers} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />;
}
