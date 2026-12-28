import AsyncStorage from "@react-native-async-storage/async-storage";

import { type DailyPick, mergePackPicks } from "@/lib/book";
import { type BookSettings, loadSettings, normalizePlaced, type Placed, saveSettings, SETTINGS_ID } from "@/lib/stickerBook";
import { supabase } from "@/lib/supabase";

/**
 * Friends, notes, shared sticker pages and leaderboard stats (2026-12-03).
 * Backed by migration 011. Every call fails soft (empty result) so the app
 * still works if the tables aren't there yet.
 */

export type Friend = { id: string; name: string; code: string | null; status: "pending" | "accepted"; incoming: boolean };
export type Person = { id: string; name: string; code: string | null };

/** "#K7Q2MX", or "" before migration 013 has run. */
export const tag = (code: string | null | undefined) => (code ? `#${code}` : "");
export type Note = { id: string; from_user: string; to_user: string; body: string; created_at: string; read_at: string | null };
export type Stats = {
  user_id: string;
  total_checkins: number;
  longest_streak: number;
  current_streak: number;
  /** Last day (YYYY-MM-DD) the current streak lives on without a new check-in. */
  streak_alive_until?: string | null;
  updated_at?: string | null;
};

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Days after `day` (a Date) by `n`, as YYYY-MM-DD in this device's time. */
export function aliveUntil(lastCheckIn: Date, seeds: number): string {
  const d = new Date(lastCheckIn);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + 1 + Math.max(0, seeds));
  return ymd(d);
}

/**
 * The streak to show for someone (2026-12-17). A saved streak is only as fresh
 * as the last time they opened the app, so once its last alive day has
 * passed, it shows 0. Rows saved before this have no alive day: those use the
 * day they were saved, plus one day of grace.
 */
export function liveStreak(s: Pick<Stats, "current_streak" | "streak_alive_until" | "updated_at">, now = new Date()): number {
  const n = s.current_streak ?? 0;
  if (!n) return 0;
  let until = s.streak_alive_until ?? null;
  if (!until && s.updated_at) {
    const d = new Date(s.updated_at);
    d.setDate(d.getDate() + 1);
    until = ymd(d);
  }
  if (!until) return n;
  return ymd(now) > until ? 0 : n;
}

export async function myFriends(): Promise<Friend[]> {
  const { data, error } = await supabase.rpc("my_friends");
  if (error || !data) return [];
  return (data as { friend_id: string; display_name: string | null; status: Friend["status"]; incoming: boolean; friend_code?: string | null }[]).map((r) => ({
    id: r.friend_id,
    name: r.display_name || "A friend",
    code: r.friend_code ?? null,
    status: r.status,
    incoming: r.incoming,
  }));
}

export async function sendFriendRequest(target: string, note?: string): Promise<string> {
  // With a note (migration 059): up to 8 words. Without one, the old call.
  const { data, error } = note?.trim()
    ? await supabase.rpc("send_friend_request", { target, note: note.trim() })
    : await supabase.rpc("send_friend_request", { target });
  return error ? "error" : (data as string);
}

export async function acceptFriend(me: string, other: string): Promise<boolean> {
  const { error } = await supabase
    .from("friendships")
    .update({ status: "accepted" })
    .eq("requester", other)
    .eq("addressee", me);
  return !error;
}

/** Block someone: ends the friendship and hides each of you from the other (044). */
export async function blockUser(target: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("block_user", { target });
  return !error && data === "blocked";
}

/** Report someone to Gigi. Goes through the feedback function, so it emails her. */
export async function reportUser(target: string, name: string | null, code: string | null, reason: string): Promise<boolean> {
  const { submitFeedback } = await import("@/lib/feedback");
  const who = `${name ?? "Someone"}${code ? ` #${code}` : ""} (user ${target})`;
  const r = await submitFeedback("feedback", `REPORT about ${who}:\n\n${reason.trim() || "(no reason given)"}`);
  return r.ok;
}

/** Decline a request, cancel yours, or remove a friend. */
export async function removeFriend(me: string, other: string): Promise<boolean> {
  const { error } = await supabase
    .from("friendships")
    .delete()
    .or(`and(requester.eq.${me},addressee.eq.${other}),and(requester.eq.${other},addressee.eq.${me})`);
  return !error;
}

export async function searchPeople(q: string): Promise<Person[]> {
  const { data, error } = await supabase.rpc("search_people", { q });
  if (error || !data) return [];
  return (data as { id: string; display_name: string; friend_code?: string | null }[]).map((r) => ({ id: r.id, name: r.display_name, code: r.friend_code ?? null }));
}

/** Everyone on Crystal who hasn't hidden themselves. */
export async function listPeople(): Promise<Person[]> {
  const { data, error } = await supabase.rpc("list_people");
  if (error || !data) return [];
  return (data as { id: string; display_name: string; friend_code?: string | null }[]).map((r) => ({ id: r.id, name: r.display_name, code: r.friend_code ?? null }));
}

/** My own friend ID, for others to search by. */
export async function myCode(me: string): Promise<string | null> {
  const { data } = await supabase.from("profiles").select("friend_code").eq("id", me).maybeSingle();
  return (data as { friend_code?: string | null } | null)?.friend_code ?? null;
}

export async function inviteName(inviter: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("invite_name", { inviter });
  return error ? null : ((data as string | null) ?? null);
}

export async function getDiscoverable(me: string): Promise<boolean> {
  const { data } = await supabase.from("profiles").select("discoverable").eq("id", me).maybeSingle();
  return !!(data as { discoverable?: boolean } | null)?.discoverable;
}

export async function setDiscoverable(me: string, on: boolean): Promise<boolean> {
  const { error } = await supabase.from("profiles").update({ discoverable: on }).eq("id", me);
  return !error;
}

// ─── Stats ──────────────────────────────────────────────────────────────────

export async function publishStats(me: string, s: Omit<Stats, "user_id" | "updated_at">): Promise<void> {
  const row = { user_id: me, ...s, updated_at: new Date().toISOString() };
  const { error } = await supabase.from("user_stats").upsert(row);
  // Before migration 025 the alive day column doesn't exist: save the rest.
  if (error && "streak_alive_until" in row) {
    const { streak_alive_until: _skip, ...rest } = row;
    await supabase.from("user_stats").upsert(rest).then(() => undefined, () => undefined);
  }
}

/** Stats for me and my friends (RLS limits it to those). */
export async function friendStats(): Promise<Stats[]> {
  const { data, error } = await supabase.from("user_stats").select("user_id,total_checkins,longest_streak,current_streak,streak_alive_until,updated_at");
  if (!error && data) return data as Stats[];
  // Before migration 025 the alive day doesn't exist yet.
  const old = await supabase.from("user_stats").select("user_id,total_checkins,longest_streak,current_streak,updated_at");
  return old.error || !old.data ? [] : (old.data as Stats[]);
}

// ─── Sticker pages ──────────────────────────────────────────────────────────

export async function pushPage(me: string, placed: Placed[], settings?: BookSettings | null): Promise<void> {
  const list: unknown[] = settings ? [...placed, { id: SETTINGS_ID, page: -1, x: 0, y: 0, rot: 0, ...settings }] : placed;
  await supabase
    .from("sticker_pages")
    .upsert({ user_id: me, placed: list, updated_at: new Date().toISOString() })
    .then(() => undefined, () => undefined);
}

/** My book from the server: placed stickers plus the synced settings, if any. */
export async function fetchBook(userId: string): Promise<{ placed: Placed[]; settings: Partial<BookSettings> | null } | null> {
  const { data, error } = await supabase.from("sticker_pages").select("placed").eq("user_id", userId).maybeSingle();
  if (error || !data) return null;
  const raw = (data as { placed: unknown }).placed;
  const s = Array.isArray(raw) ? (raw.find((p) => (p as { id?: string } | null)?.id === SETTINGS_ID) as Partial<BookSettings> | undefined) : undefined;
  return { placed: normalizePlaced(raw), settings: s ? { title: s.title, bgs: s.bgs, earned: s.earned, done: s.done, pages: s.pages, privatePages: s.privatePages, share: s.share, picks: s.picks, opened: s.opened, packPicks: s.packPicks } : null };
}

export async function fetchPage(userId: string): Promise<Placed[] | null> {
  return (await fetchFriendBook(userId))?.placed ?? null;
}

/**
 * A friend's book, from the server (migration 014). It leaves out pages they
 * kept private or didn't share with me, so locked pages stay locked.
 */
export async function fetchFriendBook(userId: string): Promise<{ placed: Placed[]; settings: Partial<BookSettings> | null } | null> {
  const { data, error } = await supabase.rpc("friend_book", { owner: userId });
  if (error || !Array.isArray(data)) return null;
  const s = (data as { id?: string }[]).find((p) => p?.id === SETTINGS_ID) as Partial<BookSettings> | undefined;
  return { placed: normalizePlaced(data), settings: s ? { title: s.title, bgs: s.bgs, earned: s.earned, done: s.done, pages: s.pages, privatePages: s.privatePages, share: s.share } : null };
}

// ─── Notes ──────────────────────────────────────────────────────────────────

/** How many notes I've sent (for pack challenges). */
export async function notesSentCount(me: string, since?: Date, until?: Date): Promise<number> {
  let q = supabase.from("notes").select("id", { count: "exact", head: true }).eq("from_user", me);
  if (since) q = q.gte("created_at", since.toISOString());
  if (until) q = q.lt("created_at", until.toISOString());
  const { count, error } = await q;
  return error ? 0 : (count ?? 0);
}

export async function sendNote(me: string, to: string, body: string): Promise<boolean> {
  const { error } = await supabase.from("notes").insert({ from_user: me, to_user: to, body: body.trim() });
  return !error;
}

export async function notesForMe(me: string): Promise<Note[]> {
  const { data, error } = await supabase
    .from("notes")
    .select("id,from_user,to_user,body,created_at,read_at")
    .eq("to_user", me)
    .order("created_at", { ascending: false })
    .limit(50);
  return error || !data ? [] : (data as Note[]);
}

export async function markNotesRead(ids: string[]): Promise<void> {
  if (!ids.length) return;
  await supabase
    .from("notes")
    .update({ read_at: new Date().toISOString() })
    .in("id", ids)
    .then(() => undefined, () => undefined);
}

// ─── Invites ────────────────────────────────────────────────────────────────

const PENDING_INVITE = "crystal.pendingInvite";

/** Friends I had before a date (accepted now, asked before then). For the old pack rules (2026-12-26). */
export async function friendsBefore(me: string, until: Date): Promise<number> {
  const { count, error } = await supabase
    .from("friendships")
    .select("id", { count: "exact", head: true })
    .eq("status", "accepted")
    .or(`requester.eq.${me},addressee.eq.${me}`)
    .lt("created_at", until.toISOString());
  return error ? 0 : (count ?? 0);
}

/** Remember an invite opened before signing in, to finish it after. */
export async function savePendingInvite(path: string) {
  try {
    await AsyncStorage.setItem(PENDING_INVITE, path);
  } catch {
    // best effort
  }
}

export async function takePendingInvite(): Promise<string | null> {
  try {
    const v = await AsyncStorage.getItem(PENDING_INVITE);
    if (v) await AsyncStorage.removeItem(PENDING_INVITE);
    return v;
  } catch {
    return null;
  }
}

export function inviteLink(me: string): string {
  const origin =
    typeof window !== "undefined" && window.location?.origin ? window.location.origin : "https://crystal.gigihsu.com";
  return `${origin}/invite/${me}`;
}


// ─── Pages one friend can see (2026-12-10) ─────────────────────────────────

/** Pages a viewer may see in someone's book, from that book's settings. */
export function visiblePages(settings: Partial<BookSettings> | null | undefined, viewer: string, total: number): number[] {
  const all = Array.from({ length: total }, (_, i) => i);
  const custom = settings?.share?.[viewer];
  if (custom) return all.filter((n) => custom.includes(n));
  const priv = new Set(settings?.privatePages ?? []);
  return all.filter((n) => !priv.has(n));
}

/** My settings as I last saved them here, falling back to the server copy. */
async function mySettings(me: string): Promise<{ settings: BookSettings; placed: Placed[] }> {
  const st = await loadSettings(me);
  const book = await fetchBook(me);
  return {
    settings: {
      ...st,
      pages: st.pages ?? book?.settings?.pages,
      privatePages: st.privatePages ?? book?.settings?.privatePages,
      share: st.share ?? book?.settings?.share,
      picks: { ...(book?.settings?.picks ?? {}), ...(st.picks ?? {}) },
      gifts: { ...(book?.settings?.gifts ?? {}), ...(st.gifts ?? {}) },
      // Packs can't be worked out again from check-ins any more, so a device
      // that hasn't opened the book yet must not save over them (2026-12-21).
      earned: [...new Set([...(book?.settings?.earned ?? []), ...st.earned])],
      done: [...new Set([...(book?.settings?.done ?? []), ...st.done])],
      opened: st.opened || book?.settings?.opened ? [...new Set([...(book?.settings?.opened ?? []), ...(st.opened ?? [])])] : undefined,
      packPicks: mergePackPicks(book?.settings?.packPicks, st.packPicks),
    },
    placed: book?.placed ?? [],
  };
}

export async function pagesForFriend(me: string, friend: string): Promise<{ visible: number[]; total: number; custom: boolean }> {
  const { settings } = await mySettings(me);
  const total = Math.max(4, settings.pages ?? 4);
  return { visible: visiblePages(settings, friend, total), total, custom: !!settings.share?.[friend] };
}

/** Set exactly which pages a friend sees; null goes back to public/private. */
export async function setPagesForFriend(me: string, friend: string, pages: number[] | null): Promise<void> {
  const { settings, placed } = await mySettings(me);
  const share = { ...(settings.share ?? {}) };
  if (pages === null) delete share[friend];
  else share[friend] = [...pages].sort((a, b) => a - b);
  const next = { ...settings, share };
  await saveSettings(me, next);
  await pushPage(me, placed, next);
}

// ─── Daily reward choices (2026-12-15) ──────────────────────────────────────

/** Today's kept sticker, if one was picked. */
export async function dailyPick(me: string, day: string): Promise<DailyPick | undefined> {
  const { settings } = await mySettings(me);
  return settings.picks?.[day];
}

/** Holiday gifts opened so far (2026-12-15). */
export async function openedGifts(me: string): Promise<Record<string, string>> {
  const { settings } = await mySettings(me);
  return settings.gifts ?? {};
}

/** Open a holiday gift. Saved with the book so it syncs. */
export async function openGift(me: string, id: string): Promise<Record<string, string>> {
  const { settings, placed } = await mySettings(me);
  const gifts = { ...(settings.gifts ?? {}), [id]: settings.gifts?.[id] ?? new Date().toISOString() };
  const next = { ...settings, gifts };
  await saveSettings(me, next);
  await pushPage(me, placed, next);
  return gifts;
}

/** Every day's pick, for working out which decor has been earned. */
export async function allPicks(me: string): Promise<Record<string, DailyPick>> {
  const { settings } = await mySettings(me);
  return settings.picks ?? {};
}

/** Save a rare daily reward choice with the book so it syncs. */
export async function setDailyPick(me: string, day: string, pick: DailyPick): Promise<void> {
  const { settings, placed } = await mySettings(me);
  const next = { ...settings, picks: { ...(settings.picks ?? {}), [day]: pick } };
  await saveSettings(me, next);
  await pushPage(me, placed, next);
}

// ─── "You got mail" goes away once the mailbox is checked ──────────────────

const mailSeenKey = (me: string) => `crystal.mailSeenAt.${me}`;
export async function markMailSeen(me: string): Promise<void> {
  try {
    await AsyncStorage.setItem(mailSeenKey(me), new Date().toISOString());
  } catch {
    // best effort
  }
}
export async function mailSeenAt(me: string): Promise<number> {
  try {
    const v = await AsyncStorage.getItem(mailSeenKey(me));
    return v ? new Date(v).getTime() : 0;
  } catch {
    return 0;
  }
}

// ─── Giving a sticker to a friend (2026-12-16, migration 019; any kind since 070) ────

export type StickerGift = { id: string; from_user: string; to_user: string; sticker: string; created_at: string; opened_at: string | null; note?: string | null };

/** Gifts I've received, newest first. */
export async function giftsForMe(me: string): Promise<StickerGift[]> {
  const q = (cols: string) =>
    supabase.from("sticker_gifts").select(cols).eq("to_user", me).order("created_at", { ascending: false });
  // The note column comes with migration 020; read without it if it isn't there yet.
  let { data, error } = await q("id,from_user,to_user,sticker,created_at,opened_at,note");
  if (error) ({ data, error } = await q("id,from_user,to_user,sticker,created_at,opened_at"));
  return error || !data ? [] : (data as unknown as StickerGift[]);
}

/** Daily stickers I've given away (they leave my collection). */
export async function giftsFromMe(me: string): Promise<StickerGift[]> {
  const { data, error } = await supabase
    .from("sticker_gifts")
    .select("id,from_user,to_user,sticker,created_at,opened_at")
    .eq("from_user", me);
  return error || !data ? [] : (data as StickerGift[]);
}

/** Give one of my stickers to a friend (not notes, milestones or decor). Returns an error message, or null. */
export async function giveSticker(me: string, to: string, sticker: string, note?: string): Promise<string | null> {
  const clean = note?.trim().slice(0, 140);
  const { error } = await supabase.from("sticker_gifts").insert({ from_user: me, to_user: to, sticker, ...(clean ? { note: clean } : {}) });
  if (!error) return null;
  if (error.code === "23505") return "You've already given that sticker.";
  return "That didn't send. Please try again.";
}

/** Unwrap a gift I received. */
export async function openStickerGift(id: string): Promise<void> {
  await supabase.from("sticker_gifts").update({ opened_at: new Date().toISOString() }).eq("id", id).then(() => undefined, () => undefined);
}

/** The sticker id a received gift uses in my book: "gift:<gift id>:<daily id>". */
export const giftStickerId = (g: Pick<StickerGift, "id" | "sticker">) => `gift:${g.id}:${g.sticker}`;

/** Friends who changed their name in the last 14 days (migration 055). */
export type NameChange = { id: string; name: string; was: string; at: string };
export async function friendNameChanges(): Promise<NameChange[]> {
  const { data, error } = await supabase.rpc("friend_name_changes");
  if (error || !data) return [];
  return (data as { friend_id: string; display_name: string; previous_name: string; changed_at: string }[]).map((r) => ({
    id: r.friend_id,
    name: r.display_name,
    was: r.previous_name,
    at: r.changed_at,
  }));
}

/** Notes on friend requests waiting for you (migration 059). */
export async function friendRequestNotes(): Promise<Map<string, string>> {
  const { data, error } = await supabase.rpc("friend_request_notes");
  if (error || !data) return new Map();
  return new Map((data as { friend_id: string; message: string }[]).map((r) => [r.friend_id, r.message]));
}
/** A friend request note: at most 8 words and 60 characters. */
export const NOTE_WORDS = 8;
export const trimNote = (t: string) => t.replace(/\s+/g, " ").split(" ").slice(0, NOTE_WORDS).join(" ").slice(0, 60);
