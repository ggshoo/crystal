import { useRouter } from "expo-router";
import { PHONE_LAYOUT } from "@/lib/phoneLayout";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { usePullRefresh, withPullRefresh } from "@/lib/pullRefresh";

import { FadeIn } from "@/components/FadeIn";
import { DayLines, SeasonGrid, summaryLine, wordOf } from "@/components/Analytics";
import { Feelings } from "@/components/Feelings";
import { Patterns } from "@/components/Patterns";
import { WhatHelps } from "@/components/WhatHelps";
import { WeekByWeek } from "@/components/WeekByWeek";
import { glassSurface } from "@/components/Glass";
import { Scene } from "@/components/Scene";
import { shadeHex, tintOnWhite } from "@/lib/color";
import { findPrimary } from "@/lib/emotions";
import { entryToDraft, fetchAllEntries, formatEntryDate, HistoryEntry } from "@/lib/history";
import { currentScene, Scene as SceneData } from "@/lib/scene";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "@/store/useAuthStore";
import { useReflectionStore } from "@/store/useReflectionStore";

/** The mood color for an entry (deep uses its emotion color; quick maps its
 *  primary; "just checking in" quicks have no color). */
function entryColor(entry: HistoryEntry): string | null {
  if (entry.emotion?.primary_color) return entry.emotion.primary_color;
  if (entry.quick_emotion_primary) {
    return findPrimary(entry.quick_emotion_primary)?.color ?? null;
  }
  return null;
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/**
 * History — list of past daily reflections.
 *
 * Tap a row to expand inline and see the journal answers (if any).
 * Today's entry sits at top.
 */
function HistoryScreen() {
  const pull = usePullRefresh();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const authInitialized = useAuthStore((s) => s.initialized);

  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  // History opens on this week (2026-12-02). Month view is one tap away and
  // can step back through past months.
  const [view, setView] = useState<"week" | "month">("week");
  const [monthOffset, setMonthOffset] = useState(0);
  // Weeks back from this one, paged with the arrows (2026-12-10).
  const [weekOffset, setWeekOffset] = useState(0);
  // Hovering a day previews it; clicking opens that day's entry below.
  const [hoverDay, setHoverDay] = useState<string | null>(null);
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  // The list of check-ins stays tucked away until asked for, or until a
  // day is picked (2026-12-09).
  const [showList, setShowList] = useState(false);
  // On phones a picked day opens in a sheet instead (2026-12-09).
  const listOpen = showList || (!!pickedDay && !IS_PHONE);
  // Clear history (2026-11-29): a quiet link at the bottom, confirmed inline.
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);

  const clearHistory = async () => {
    if (!user || clearing) return;
    setClearing(true);
    setClearError(null);
    // Journal entries are removed with their check-in (on delete cascade).
    const { error } = await supabase
      .from("daily_checkins")
      .delete()
      .eq("user_id", user.id);
    setClearing(false);
    if (error) {
      setClearError(error.message);
      return;
    }
    setConfirmClear(false);
    setEntries([]);
  };
  const scene = currentScene();

  // Edit any entry (2026-12-09): "feelings" reruns the check-in with this
  // entry's answers filled in; "journal" opens just its journal.
  const editEntry = (e: HistoryEntry, part: "feelings" | "journal") => {
    useReflectionStore.setState({ draft: entryToDraft(e, part === "journal") });
    router.push(part === "journal" ? "/journal" : "/check-in/mind");
  };

  useEffect(() => {
    if (!authInitialized || !user) return;
    let cancelled = false;
    (async () => {
      const result = await fetchAllEntries(user.id);
      if (!cancelled) setEntries(result);
    })();
    return () => {
      cancelled = true;
    };
  }, [authInitialized, user]);

  const entryByDay = new Map<string, HistoryEntry>();
  for (const e of entries ?? []) {
    const k = dayKey(new Date(e.occurred_at));
    if (!entryByDay.has(k)) entryByDay.set(k, e);
  }
  const hoverEntry = hoverDay ? entryByDay.get(hoverDay) : undefined;
  const dayHandlers: DayHandlers = {
    activeDay: hoverDay ?? pickedDay,
    onHoverDay: setHoverDay,
    onPickDay: (k) => {
      const e = entryByDay.get(k);
      if (!e) return;
      const same = pickedDay === k;
      setPickedDay(same ? null : k);
      setExpanded(same ? null : e.id);
      setHoverDay(null);
    },
  };

  // Entries for the period on screen (newest first, as fetched). A picked
  // day narrows the list to just that day, opened.
  const [rangeStart, rangeEnd] =
    view === "week" ? weekRange(weekOffset) : monthRange(monthOffset);

  // The week before the one on screen, for the Feelings card.
  const [beforeStart, beforeEnd] = weekRange(weekOffset + 1);
  const weekBefore = (entries ?? []).filter((e) => {
    const t = new Date(e.occurred_at);
    return t >= beforeStart && t < beforeEnd;
  });

  const shown = (entries ?? []).filter((e) => {
    if (pickedDay) return dayKey(new Date(e.occurred_at)) === pickedDay;
    const t = new Date(e.occurred_at).getTime();
    return t >= rangeStart.getTime() && t < rangeEnd.getTime();
  });

  return (
    <Scene edges={["top", "bottom"]}>
      <ScrollView refreshControl={pull}
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 24,
          paddingBottom: 56,
          width: "100%",
          maxWidth: 640,
          alignSelf: "center",
        }}
      >
        <FadeIn delay={0}>
          <View className="mb-6 flex-row items-center justify-between">
            <Pressable
              onPress={() => router.push("/")}
              className="px-2 py-2 web:transition-all web:duration-300 hover:opacity-70"
            >
              <Text
                className="font-body text-sm font-bold"
                style={{ color: scene.subInk }}
              >
                ← Home
              </Text>
            </Pressable>
          </View>
        </FadeIn>

        <FadeIn delay={80}>
          <View className="mb-5 flex-row items-end justify-between">
            <Text
              className="font-display text-4xl font-medium tracking-tight"
              style={{ color: scene.ink }}
            >
              Patterns
            </Text>
            <ViewToggle
              view={view}
              onChange={(v) => {
                setView(v);
                setPickedDay(null);
                setExpanded(null);
              }}
              scene={scene}
            />
          </View>
        </FadeIn>

        {/* Analytics (2026-12-08): a few words, then the calendar,
            Mind/Body/Heart by day, week by week (month), and patterns */}
        {/* The summary line is the calendar card's title now (2026-12-11). */}
        {/* Patterns right under the title (2026-12-11): the reason to keep going. */}
        {entries !== null && entries.length > 0 && !pickedDay && (
          <FadeIn delay={120}>
            <Patterns entries={entries} scene={scene} />
            {/* What helps you (2026-12-31): things to try, from your own words first. */}
            <WhatHelps entries={entries} scene={scene} />
          </FadeIn>
        )}

        {entries !== null && entries.length > 0 && (
          <FadeIn delay={160}>
            {view === "week" ? (
              <WeekStrip
                entries={entries}
                scene={scene}
                title={!pickedDay && shown.length > 0 ? summaryLine(shown, view) : undefined}

                offset={weekOffset}
                onOffset={(n) => {
                  setWeekOffset(n);
                  setPickedDay(null);
                }}
                {...dayHandlers}
              />
            ) : (
              <MonthGrid
                entries={entries}
                scene={scene}
                title={!pickedDay && shown.length > 0 ? summaryLine(shown, view) : undefined}

                offset={monthOffset}
                onOffset={(n) => {
                  setMonthOffset(n);
                  setPickedDay(null);
                }}
                {...dayHandlers}
              />
            )}
            {hoverEntry && hoverEntry.id !== expanded && (
              <DayPeek entry={hoverEntry} scene={scene} />
            )}
          </FadeIn>
        )}

        {entries !== null && entries.length > 0 && !pickedDay && shown.length > 0 && (
          <FadeIn delay={200}>
            {/* Order (2026-12-09): summary, days, Mind/Body/Heart, patterns, feelings. */}
            <DayLines
              days={periodDays(rangeStart, rangeEnd)}
              entries={shown}
              scene={scene}
            />
            <Feelings entries={shown} scene={scene} weekBefore={view === "week" ? { entries: weekBefore, ago: weekOffset } : undefined} />
            {view === "month" && <WeekByWeek entries={entries} start={rangeStart} end={rangeEnd} scene={scene} />}
            <SeasonGrid entries={entries} scene={scene} />
          </FadeIn>
        )}

        {entries === null && (
          <FadeIn delay={300}>
            <View className="items-center py-10">
              <ActivityIndicator color="#E97451" />
              <Text
                className="mt-4 font-body text-sm font-semibold"
                style={{ color: scene.subInk }}
              >
                Loading your reflections…
              </Text>
            </View>
          </FadeIn>
        )}

        {entries !== null && entries.length === 0 && (
          <FadeIn delay={300}>
            <View className="items-center py-10">
              <Text
                className="font-body text-base font-semibold"
                style={{ color: scene.subInk }}
              >
                No reflections yet.
              </Text>
            </View>
          </FadeIn>
        )}

        {pickedDay && !IS_PHONE && (
          <Pressable
            onPress={() => {
              setPickedDay(null);
              setExpanded(null);
            }}
            className="mb-3 self-start px-1 py-1 hover:opacity-70"
          >
            <Text className="font-body text-xs font-bold" style={{ color: scene.subInk }}>
              ← all of this {view}
            </Text>
          </Pressable>
        )}

        {entries !== null && shown.length > 0 && !pickedDay && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setShowList((v) => !v);
              setExpanded(null);
            }}
            hitSlop={6}
            className="mb-4 mt-2 self-center rounded-full px-5 py-2.5 hover:opacity-80"
            style={{ backgroundColor: "rgba(255,255,255,0.3)", borderWidth: 1, borderColor: "rgba(255,255,255,0.6)" }}
          >
            <Text className="font-body text-sm font-bold" style={{ color: scene.ink }}>
              {showList ? "Hide check-ins" : `See check-ins (${shown.length})`}
            </Text>
          </Pressable>
        )}

        {entries !== null && entries.length > 0 && shown.length === 0 && (
          <Text
            className="py-6 text-center font-body text-sm font-semibold"
            style={{ color: scene.subInk }}
          >
            {view === "week" ? (weekOffset === 0 ? "Nothing yet this week." : "No check-ins that week.") : "Nothing this month."}
          </Text>
        )}

        {entries !== null &&
          listOpen &&
          shown.map((e, i) => (
            <FadeIn key={e.id} delay={200 + i * 40}>
              <EntryCard
                entry={e}
                expanded={expanded === e.id}
                onEdit={(part) => editEntry(e, part)}
                onToggle={() =>
                  setExpanded((prev) => (prev === e.id ? null : e.id))
                }
              />
            </FadeIn>
          ))}

        {entries !== null && entries.length > 0 && (
          <View className="mt-10 items-center">
            {!confirmClear ? (
              <Pressable
                onPress={() => setConfirmClear(true)}
                className="px-3 py-2 web:transition-all web:duration-300 hover:opacity-70"
              >
                <Text
                  className="font-body text-xs font-semibold underline"
                  style={{ color: scene.subInk, opacity: 0.8 }}
                >
                  Clear history
                </Text>
              </Pressable>
            ) : (
              <View className="items-center">
                <Text
                  className="mb-3 text-center font-body text-sm font-semibold"
                  style={{ color: scene.ink }}
                >
                  Delete all {entries.length}{" "}
                  {entries.length === 1 ? "reflection" : "reflections"}? This
                  can't be undone.
                </Text>
                <View className="flex-row gap-6">
                  <Pressable onPress={clearHistory} disabled={clearing}>
                    <Text
                      className="font-body text-sm font-bold"
                      style={{ color: "#D9534F" }}
                    >
                      {clearing ? "Deleting…" : "Delete"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setConfirmClear(false)}
                    disabled={clearing}
                  >
                    <Text
                      className="font-body text-sm font-bold"
                      style={{ color: scene.subInk }}
                    >
                      Cancel
                    </Text>
                  </Pressable>
                </View>
                {clearError && (
                  <Text
                    className="mt-3 font-body text-xs font-semibold"
                    style={{ color: scene.subInk }}
                  >
                    {clearError}
                  </Text>
                )}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Phone: tap a day and its check-ins slide up in a sheet. */}
      {IS_PHONE && (
        <DaySheet
          open={!!pickedDay}
          entries={pickedDay ? shown : []}
          onClose={() => {
            setPickedDay(null);
            setExpanded(null);
          }}
          onEdit={(e, part) => {
            setPickedDay(null);
            setExpanded(null);
            editEntry(e, part);
          }}
        />
      )}
    </Scene>
  );
}

// ── Calendar views ────────────────────────────────────────────────────────

/** Each day from start up to today (or the period end). */
function periodDays(start: Date, end: Date): Date[] {
  const out: Date[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(start);
  while (d < end && d <= today) {
    out.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  // A week always shows all 7 days so the line keeps its place.
  return end.getTime() - start.getTime() <= 8 * 86_400_000 ? Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)) : out;
}

/** Sunday 00:00 of this week, and the Sunday after. */
/** Sunday-to-Sunday week, `offset` weeks back from this one. */
function weekRange(offset = 0): [Date, Date] {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay() - offset * 7);
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  return [start, end];
}

/** First of the month `offset` months back, and the first of the next. */
function monthRange(offset: number): [Date, Date] {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - offset, 1);
  const end = new Date(now.getFullYear(), now.getMonth() - offset + 1, 1);
  return [start, end];
}

function colorsByDay(entries: HistoryEntry[]) {
  const map = new Map<string, string | null>();
  for (const e of entries) map.set(dayKey(new Date(e.occurred_at)), entryColor(e));
  return map;
}

/** One day square. Mood color if checked in; faint if missed. */
type DayHandlers = {
  onHoverDay: (key: string | null) => void;
  onPickDay: (key: string) => void;
  activeDay: string | null;
};

function DayCell({
  date,
  colors,
  scene,
  size,
  showNumber,
  onHoverDay,
  onPickDay,
  activeDay,
}: {
  date: Date;
  colors: Map<string, string | null>;
  scene: SceneData;
  size: number;
  showNumber?: boolean;
} & DayHandlers) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const k = dayKey(date);
  const isFuture = date.getTime() > today.getTime();
  const isToday = k === dayKey(today);
  const has = colors.has(k);
  const color = has ? colors.get(k) : null;
  const fill = isFuture
    ? "rgba(255,255,255,0.08)"
    : color
      ? color
      : has
        ? "rgba(255,255,255,0.72)"
        : "rgba(255,255,255,0.22)";
  const active = activeDay === k && has;
  return (
    <Pressable
      disabled={!has}
      onPress={() => onPickDay(k)}
      onHoverIn={() => has && onHoverDay(k)}
      onHoverOut={() => onHoverDay(null)}
      accessibilityLabel={date.toDateString()}
      className="web:transition-all web:duration-200 hover:scale-110"
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        transform: [{ scale: active ? 1.1 : 1 }],
        backgroundColor: fill,
        borderWidth: isToday ? 2 : 1,
        borderColor: isToday
          ? scene.ink
          : color
            ? shadeHex(color, 28)
            : "rgba(255,255,255,0.4)",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {showNumber && (
        <Text
          className="font-body text-xs font-semibold"
          style={{ color: color ? "#2E2416" : scene.subInk, opacity: isFuture ? 0.5 : 1 }}
        >
          {date.getDate()}
        </Text>
      )}
    </Pressable>
  );
}

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

/** Small preview shown while hovering a day: feeling and the first answer. */
function DayPeek({ entry, scene }: { entry: HistoryEntry; scene: SceneData }) {
  const color = entryColor(entry);
  const j = entry.journal;
  const firstAnswer =
    j &&
    [j.reflection, j.why_feeling, j.body_sensations, j.what_is_hard, j.what_is_life_giving, j.what_do_you_need].find(
      (v) => v && v.trim()
    );
  return (
    <View
      pointerEvents="none"
      className="-mt-3 mb-5 rounded-2xl px-4 py-3"
      style={{
        backgroundColor: "rgba(255,255,255,0.55)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.7)",
      }}
    >
      <Text className="font-body text-[10px] font-bold uppercase tracking-widest" style={{ color: "#6B5B44" }}>
        {formatEntryDate(entry.occurred_at)}
      </Text>
      <View className="mt-1 flex-row items-center">
        {color && (
          <View className="mr-2 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
        )}
        <Text className="font-body text-sm font-bold capitalize" style={{ color: "#2E2416" }}>
          {entry.emotion?.specific_name ?? entry.quick_emotion_primary ?? "Checked in"}
        </Text>
        {entry.mind_score != null && (
          <Text className="ml-3 font-body text-xs" style={{ color: "#6B5B44" }}>
            Mind {entry.mind_score} · Body {entry.body_score} · Heart {entry.heart_score}
          </Text>
        )}
      </View>
      {firstAnswer ? (
        <Text numberOfLines={2} className="mt-1 font-body text-sm leading-relaxed" style={{ color: "#2E2416" }}>
          {firstAnswer}
        </Text>
      ) : (
        <Text className="mt-1 font-body text-xs italic" style={{ color: "#6B5B44" }}>
          No journal this day
        </Text>
      )}
      <Text className="mt-1 font-body text-[10px] font-semibold" style={{ color: "#6B5B44" }}>
        Click to open
      </Text>
    </View>
  );
}

function ViewToggle({
  view,
  onChange,
  scene,
}: {
  view: "week" | "month";
  onChange: (v: "week" | "month") => void;
  scene: SceneData;
}) {
  return (
    <View
      className="flex-row rounded-full p-1"
      style={{ backgroundColor: "rgba(255,255,255,0.22)" }}
    >
      {(["week", "month"] as const).map((v) => (
        <Pressable
          key={v}
          onPress={() => onChange(v)}
          className="rounded-full px-3 py-1"
          style={{ backgroundColor: view === v ? "rgba(255,255,255,0.7)" : "transparent" }}
        >
          <Text
            className="font-body text-xs font-bold capitalize"
            style={{ color: view === v ? "#2E2416" : scene.subInk }}
          >
            {v}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function WeekStrip({
  entries,
  scene,
  title,
  offset,
  onOffset,
  ...handlers
}: { entries: HistoryEntry[]; scene: SceneData; title?: string; offset: number; onOffset: (n: number) => void } & DayHandlers) {
  const colors = colorsByDay(entries);
  const words = new Map(entries.map((e) => [dayKey(new Date(e.occurred_at)), wordOf(e) ?? ""] as [string, string]));
  const [start, end] = weekRange(offset);
  const oldest = entries.length ? new Date(entries[entries.length - 1].occurred_at) : new Date();
  const canGoBack = start.getTime() > oldest.getTime();
  const last = new Date(end.getTime() - 86_400_000);
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const label = offset === 0 ? "This week" : offset === 1 ? "Last week" : `${fmt(start)} – ${fmt(last)}`;
  return (
    <View className="mb-4 rounded-3xl px-3 py-4" style={glassSurface}>
    <CardHead title={title} label={label} scene={scene} back={{ a11y: "Previous week", enabled: canGoBack, on: () => onOffset(offset + 1) }} next={{ a11y: "Next week", enabled: offset > 0, on: () => onOffset(offset - 1) }} />
    <View className="flex-row justify-between">
      {Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return (
          <View key={i} className="items-center">
            <Text
              className="mb-1 font-body text-[10px] font-bold"
              style={{ color: scene.subInk }}
            >
              {WEEKDAYS[i]}
            </Text>
            <DayCell date={d} colors={colors} scene={scene} size={40} showNumber {...handlers} />
            <Text
              className="mt-1 text-center font-body text-[9.5px] font-semibold"
              style={{ color: scene.ink, width: 46 }}
              numberOfLines={1}
            >
              {words.get(dayKey(d)) ?? ""}
            </Text>
          </View>
        );
      })}
    </View>
    </View>
  );
}

/** Top of the calendar card (2026-12-11): the period's one-line summary as
 *  the title, the period name under it, small arrows on the right. */
function CardHead({
  title,
  label,
  scene,
  back,
  next,
}: {
  title?: string;
  label: string;
  scene: SceneData;
  back: { a11y: string; enabled: boolean; on: () => void };
  next: { a11y: string; enabled: boolean; on: () => void };
}) {
  return (
    <View className="mb-4 flex-row items-center justify-between px-1" style={{ gap: 10 }}>
      <View className="flex-1">
        {title ? (
          <>
            <Text className="font-display text-2xl font-medium" style={{ color: scene.ink }}>
              {title}
            </Text>
            <Text className="mt-0.5 font-body text-xs font-bold uppercase tracking-widest" style={{ color: scene.subInk }}>
              {label}
            </Text>
          </>
        ) : (
          <Text className="font-display text-2xl font-medium" style={{ color: scene.ink }}>
            {label}
          </Text>
        )}
      </View>
      <View className="flex-row" style={{ gap: 8 }}>
        <Arrow dir="‹" label={back.a11y} enabled={back.enabled} onPress={back.on} />
        <Arrow dir="›" label={next.a11y} enabled={next.enabled} onPress={next.on} />
      </View>
    </View>
  );
}

// Arrows sit beside the month name as small glass buttons, so they read on
// any sky (at the far edges they could vanish behind the sun or moon).
function Arrow({ dir, label: a11y, enabled, onPress }: { dir: string; label: string; enabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      className="h-9 w-9 items-center justify-center rounded-full web:transition-all web:duration-200 hover:scale-110"
      style={{
        backgroundColor: "rgba(255,255,255,0.72)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.9)",
        opacity: enabled ? 1 : 0.3,
      }}
    >
      <Text className="font-body text-lg font-bold" style={{ color: "#2E2416", lineHeight: 20 }}>
        {dir}
      </Text>
    </Pressable>
  );
}

function MonthGrid({
  entries,
  scene,
  title,
  offset,
  onOffset,
  ...handlers
}: {
  entries: HistoryEntry[];
  scene: SceneData;
  title?: string;
  offset: number;
  onOffset: (n: number) => void;
} & DayHandlers) {
  const colors = colorsByDay(entries);
  const [first, next] = monthRange(offset);
  const days = Math.round((next.getTime() - first.getTime()) / 86_400_000);
  const lead = first.getDay();
  const cells: (Date | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: days }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1)),
  ];
  while (cells.length % 7) cells.push(null);
  // Don't page back past the oldest entry's month.
  const oldest = entries.length ? new Date(entries[entries.length - 1].occurred_at) : new Date();
  const canGoBack = first.getTime() > new Date(oldest.getFullYear(), oldest.getMonth(), 1).getTime();
  const label = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });


  return (
    <View className="mb-4 rounded-3xl px-3 py-4" style={glassSurface}>
      <CardHead title={title} label={label} scene={scene} back={{ a11y: "Previous month", enabled: canGoBack, on: () => onOffset(offset + 1) }} next={{ a11y: "Next month", enabled: offset > 0, on: () => onOffset(offset - 1) }} />
      <View className="mb-1 flex-row justify-between">
        {WEEKDAYS.map((w, i) => (
          <View key={i} style={{ width: 34 }} className="items-center">
            <Text className="font-body text-[10px] font-bold" style={{ color: scene.subInk }}>
              {w}
            </Text>
          </View>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} className="mb-1.5 flex-row justify-between">
          {cells.slice(r * 7, r * 7 + 7).map((d, i) =>
            d ? (
              <DayCell key={i} date={d} colors={colors} scene={scene} size={34} showNumber {...handlers} />
            ) : (
              <View key={i} style={{ width: 34, height: 34 }} />
            )
          )}
        </View>
      ))}
    </View>
  );
}

function EntryCard({
  entry,
  expanded,
  onToggle,
  onEdit,
}: {
  entry: HistoryEntry;
  expanded: boolean;
  onToggle: () => void;
  onEdit: (part: "feelings" | "journal") => void;
}) {
  const isQuick = entry.capture_mode === "quick";
  const quickEmotion = isQuick
    ? findPrimary(entry.quick_emotion_primary ?? undefined)
    : undefined;
  // The actual mood color (null for a "just checking in" quick with no
  // emotion). Drives the color-forward card tint.
  const moodColor =
    entry.emotion?.primary_color ?? quickEmotion?.color ?? null;
  const themeColor = moodColor ?? "#E97451";
  const cardBg = moodColor ? tintOnWhite(moodColor, 0.2) : "#FFFDF6";
  const cardBorder = moodColor ? moodColor + "66" : "#EFE3CC";
  const dateLabel = formatEntryDate(entry.occurred_at);

  return (
    <Pressable
      onPress={onToggle}
      className="mb-3 rounded-tile p-5 web:transition-all web:duration-300 hover:scale-[1.01] hover:shadow-2xl"
      style={{
        backgroundColor: cardBg,
        borderWidth: 1,
        borderColor: cardBorder,
        shadowColor: "#2D2520",
        shadowOpacity: 0.06,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 2 },
      }}
    >
      {/* Date + mode/scores row */}
      <View className="mb-3 flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Text className="font-body text-xs font-semibold uppercase tracking-widest text-muted dark:text-muted-dark">
            {dateLabel}
          </Text>
          {isQuick && (
            <View className="rounded-chip bg-accent/15 px-2 py-0.5">
              <Text className="font-body text-[10px] font-semibold uppercase tracking-widest text-accent dark:text-accent-dark">
                Quick
              </Text>
            </View>
          )}
        </View>

        {/* Mind/Body/Heart only render for Deep Reflections. Quick Captures
            don't collect these fields (they're null in the row). */}
        {!isQuick && (
          <View className="flex-row gap-4">
            <Text className="font-body text-xs text-muted dark:text-muted-dark">
              <Text className="font-body font-semibold text-ink dark:text-ink-dark">Mind</Text>{" "}
              {entry.mind_score ?? "—"}
            </Text>
            <Text className="font-body text-xs text-muted dark:text-muted-dark">
              <Text className="font-body font-semibold text-ink dark:text-ink-dark">Body</Text>{" "}
              {entry.body_score ?? "—"}
            </Text>
            <Text className="font-body text-xs text-muted dark:text-muted-dark">
              <Text className="font-body font-semibold text-ink dark:text-ink-dark">Heart</Text>{" "}
              {entry.heart_score ?? "—"}
            </Text>
          </View>
        )}
      </View>

      {/* Emotion path — Deep vs Quick shape differently. */}
      {entry.emotion && (
        <View className="flex-row items-center">
          <View
            className="mr-2 h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: themeColor }}
          />
          <Text className="font-body text-sm capitalize text-muted dark:text-muted-dark">
            {entry.emotion.primary_name} → {entry.emotion.secondary_name} →{" "}
            <Text className="font-body font-bold text-ink dark:text-ink-dark">
              {entry.emotion.specific_name}
            </Text>
            {entry.plutchik_emotion && (
              <>
                <Text className="font-body text-muted dark:text-muted-dark">; </Text>
                <Text className="font-body font-bold text-ink dark:text-ink-dark">
                  {entry.plutchik_emotion}
                </Text>
              </>
            )}
          </Text>
        </View>
      )}

      {isQuick && quickEmotion && (
        <View className="flex-row items-center">
          <View
            className="mr-2 h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: quickEmotion.color }}
          />
          <Text className="font-body text-sm capitalize text-ink dark:text-ink-dark font-medium">
            {quickEmotion.name}
          </Text>
        </View>
      )}

      {isQuick && !quickEmotion && (
        <Text className="font-body text-sm italic text-muted dark:text-muted-dark">
          just checking in
        </Text>
      )}

      {isQuick && entry.quick_note && (
        <Text className="font-body mt-2 text-sm leading-relaxed text-ink dark:text-ink-dark">
          "{entry.quick_note}"
        </Text>
      )}

      {/* Expanded journal */}
      {expanded && entry.journal && (
        <View className="mt-5 border-t border-ink/10 dark:border-ink-dark/15 pt-4">
          <JournalRow label="What's coming up?" value={entry.journal.reflection} />
          <JournalRow
            label="Why are you feeling this way?"
            value={entry.journal.why_feeling}
          />
          <JournalRow
            label="How are you experiencing this in your body?"
            value={entry.journal.body_sensations}
          />
          <JournalRow
            label="Are you struggling with anything?"
            value={entry.journal.what_is_hard}
          />
          <JournalRow
            label="What is life-giving?"
            value={entry.journal.what_is_life_giving}
          />
          <JournalRow
            label="What can you do, in your control, to provide what you need?"
            value={entry.journal.what_do_you_need}
          />
        </View>
      )}

      {expanded && !entry.journal && (
        <View className="mt-5 border-t border-ink/10 dark:border-ink-dark/15 pt-4">
          <Text className="font-body text-sm italic text-muted dark:text-muted-dark">
            No journal entry for this day.
          </Text>
        </View>
      )}

      {expanded && (
        <View className="mt-4 flex-row flex-wrap" style={{ gap: 8 }}>
          <EditChip label="Edit feelings" color={themeColor} onPress={() => onEdit("feelings")} />
          {!isQuick && (
            <EditChip
              label={entry.journal ? "Edit journal" : "Add journal"}
              color={themeColor}
              onPress={() => onEdit("journal")}
            />
          )}
        </View>
      )}
    </Pressable>
  );
}

const IS_PHONE = PHONE_LAYOUT;

function DaySheet({
  open,
  entries,
  onClose,
  onEdit,
}: {
  open: boolean;
  entries: HistoryEntry[];
  onClose: () => void;
  onEdit: (e: HistoryEntry, part: "feelings" | "journal") => void;
}) {
  const pull = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderRelease: (_e, g) => {
        if (g.dy > 60) onClose();
      },
    })
  )[0];
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(30,24,40,0.3)" }} />
      <View style={{ maxHeight: "82%", backgroundColor: "#FFF9EE", borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 18, paddingBottom: 34 }}>
        <View {...pull.panHandlers} style={{ alignItems: "center", paddingVertical: 12 }}>
          <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: "rgba(107,91,68,0.25)" }} />
        </View>
        <ScrollView>
          {entries.map((e) => (
            <EntryCard key={e.id} entry={e} expanded onToggle={() => {}} onEdit={(part) => onEdit(e, part)} />
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

function EditChip({ label, color, onPress }: { label: string; color: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={6}
      className="rounded-full px-4 py-2 hover:opacity-80"
      style={{ borderWidth: 1.5, borderColor: color, backgroundColor: "rgba(255,255,255,0.6)" }}
    >
      <Text className="font-body text-sm font-bold" style={{ color: "#2E2416" }}>
        ✎ {label}
      </Text>
    </Pressable>
  );
}

function JournalRow({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  if (!value) return null;
  return (
    <View className="mb-3">
      <Text className="font-body mb-1 text-[11px] font-semibold uppercase tracking-widest text-muted dark:text-muted-dark">
        {label}
      </Text>
      <Text className="font-body text-sm leading-relaxed text-ink dark:text-ink-dark">{value}</Text>
    </View>
  );
}

export default withPullRefresh(HistoryScreen);
