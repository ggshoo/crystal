import type { HistoryEntry } from "@/lib/history";
import { supabase } from "@/lib/supabase";

/**
 * Challenges (2026-12-03). The only way to earn a physical sticker.
 *
 * - The first challenge ("first-streak-7") counts days you've already
 *   checked in: if you've ever done 7 in a row, joining completes it.
 * - Every other challenge counts only from the day you join.
 * - reward: physical (yellow ★, mailed to you), shareable (pink ★, mailed to
 *   someone you choose, with a note), digital (sticker book only).
 */

export type Challenge = {
  id: string;
  title: string;
  description: string;
  kind: "streak" | "total";
  goal: number;
  reward: "physical" | "shareable" | "digital";
  /** Hidden prize (like the party top 3), only seen by winners (migration 050). */
  award?: boolean;
  sticker: string;
  counts_history: boolean;
  starts_at: string;
  ends_at: string | null;
};

export type Entry = { challenge_id: string; joined_at: string; completed_at: string | null };

export type MailRequest = {
  id: string;
  challenge_id: string | null;
  sticker: string;
  kind: "self" | "gift";
  recipient_name: string;
  note: string | null;
  status: MailStatus;
  created_at: string;
  confirmed_at?: string | null;
  sent_at?: string | null;
  on_the_way_at?: string | null;
  delivered_at?: string | null;
  not_arrived_at?: string | null;
};

/** Steps of a mailed sticker (migration 039). "to_send" is Ordered, "sent" is Mailed. */
export type MailStatus = "to_send" | "confirmed" | "sent" | "on_the_way" | "delivered" | "not_arrived";

export async function fetchChallenges(): Promise<Challenge[]> {
  const { data, error } = await supabase.from("challenges").select("*").order("created_at");
  if (error || !data) return [];
  const now = Date.now();
  return (data as Challenge[]).filter(
    (c) => new Date(c.starts_at).getTime() <= now && (!c.ends_at || new Date(c.ends_at).getTime() > now)
  );
}

export async function fetchEntries(me: string): Promise<Entry[]> {
  const { data, error } = await supabase
    .from("challenge_entries")
    .select("challenge_id,joined_at,completed_at")
    .eq("user_id", me);
  return error || !data ? [] : (data as Entry[]);
}

export async function joinChallenge(me: string, id: string): Promise<boolean> {
  const { error } = await supabase.from("challenge_entries").insert({ user_id: me, challenge_id: id });
  return !error;
}

/** Asks the server to mark a challenge done; it checks the real check-ins (migration 014). */
export async function markCompleted(_me: string, id: string): Promise<void> {
  let tz = "UTC";
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    // keep UTC
  }
  await supabase.rpc("complete_challenge", { cid: id, tz }).then(() => undefined, () => undefined);
}

/**
 * Mark every joined challenge these check-ins finish, and return the ones that
 * just became done. Runs right after a check-in and when home opens
 * (2026-12-21), so a win is announced without opening the sticker book.
 */
export async function finishChallenges(
  me: string,
  checkins: HistoryEntry[]
): Promise<{ challenges: Challenge[]; entries: Entry[]; won: Challenge[] }> {
  const [challenges, before] = await Promise.all([fetchChallenges(), fetchEntries(me)]);
  const ready = challenges.filter((c) => {
    const e = before.find((x) => x.challenge_id === c.id);
    return !!e && !e.completed_at && progress(c, e, checkins).done;
  });
  if (!ready.length) return { challenges, entries: before, won: [] };
  await Promise.all(ready.map((c) => markCompleted(me, c.id)));
  // The server has the last word, so read back what it marked.
  const entries = await fetchEntries(me);
  const won = ready.filter((c) => entries.some((e) => e.challenge_id === c.id && e.completed_at));
  return { challenges, entries, won };
}

export async function myMail(me: string): Promise<MailRequest[]> {
  const { data, error } = await supabase
    .from("mail_requests")
    .select("id,challenge_id,sticker,kind,recipient_name,note,status,created_at,confirmed_at,sent_at,on_the_way_at,delivered_at,not_arrived_at")
    .eq("user_id", me)
    .order("created_at", { ascending: false });
  return error || !data ? [] : (data as MailRequest[]);
}

/** The person says their sticker arrived (or not yet). Server checks it's theirs and mailed. */
export async function reportArrival(id: string, arrived: boolean): Promise<boolean> {
  const { data, error } = await supabase.rpc("mail_report_arrival", { mid: id, arrived });
  return !error && data === "ok";
}

// ─── Admin (migration 039) ──────────────────────────────────────────────────

export type AdminMail = MailRequest & {
  sender_name: string | null;
  sender_email: string | null;
  address_line1: string;
  address_line2: string | null;
  city: string;
  region: string | null;
  postal_code: string;
  country: string;
};

export async function adminMail(): Promise<AdminMail[] | null> {
  const { data, error } = await supabase.rpc("admin_mail_requests");
  return error || !data ? null : (data as AdminMail[]);
}

export async function adminSetMailStatus(id: string, status: MailStatus): Promise<boolean> {
  const { data, error } = await supabase.rpc("admin_set_mail_status", { mid: id, new_status: status });
  return !error && data === "ok";
}

export type Address = {
  recipient_name: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  region?: string;
  postal_code: string;
  country: string;
};

export async function requestMail(
  me: string,
  c: Challenge,
  kind: "self" | "gift",
  address: Address,
  note?: string,
  recipientEmail?: string,
  /** A sticker from their book to mail instead of the challenge's (2026-12-26). */
  sticker?: string
): Promise<string | null> {
  const { error } = await supabase.from("mail_requests").insert({
    user_id: me,
    challenge_id: c.id,
    sticker: sticker ?? c.sticker,
    kind,
    ...address,
    note: kind === "gift" ? (note?.trim() || "Thinking of you") : null,
    // Optional (migration 018): lets us tell them it's on its way.
    ...(kind === "gift" && recipientEmail?.trim() ? { recipient_email: recipientEmail.trim() } : {}),
  });
  return error ? error.message : null;
}

/**
 * Give your prize (migration 054): the friend gets the sticker they picked
 * with a note, and the winner gets a surprise sticker. One call writes both.
 */
export async function givePrize(
  c: Challenge,
  friend: Address,
  me: Address,
  note: string,
  friendEmail: string,
  sticker?: string
): Promise<string | null> {
  const { error } = await supabase.rpc("claim_prize_gift", {
    p_challenge: c.id,
    p_sticker: sticker ?? c.sticker,
    p_note: note,
    p_friend_email: friendEmail,
    p_friend: friend,
    p_me: me,
  });
  return error ? error.message : null;
}

// ─── Progress ───────────────────────────────────────────────────────────────

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Sorted unique check-in days (local midnight), optionally from a date. */
function days(entries: HistoryEntry[], from?: Date): Date[] {
  const start = from ? new Date(from) : null;
  start?.setHours(0, 0, 0, 0);
  const seen = new Map<string, Date>();
  for (const e of entries) {
    const d = new Date(e.occurred_at);
    d.setHours(0, 0, 0, 0);
    if (start && d < start) continue;
    seen.set(dayKey(d), d);
  }
  return [...seen.values()].sort((a, b) => a.getTime() - b.getTime());
}

/** Longest and current run of consecutive days. */
function runs(ds: Date[]): { longest: number; current: number } {
  let longest = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const d of ds) {
    const next = prev ? new Date(prev) : null;
    next?.setDate(next.getDate() + 1);
    run = next && dayKey(next) === dayKey(d) ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  // current only counts if the last day is today or yesterday
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const alive = prev && (dayKey(prev) === dayKey(today) || dayKey(prev) === dayKey(yesterday));
  return { longest, current: alive ? run : 0 };
}

/** How far along a challenge is: value toward goal, and whether it's done. */
export function progress(c: Challenge, entry: Entry | undefined, checkins: HistoryEntry[]) {
  if (entry?.completed_at) return { value: c.goal, done: true };
  if (!entry) {
    // Not joined: only the history-counting challenge previews progress.
    if (!c.counts_history) return { value: 0, done: false };
  }
  const from = c.counts_history ? undefined : new Date(entry!.joined_at);
  const ds = days(checkins, from);
  if (c.kind === "total") return { value: Math.min(c.goal, ds.length), done: ds.length >= c.goal };
  // Streak challenges count the longest run so far (2026-12-15), so a missed
  // day doesn't wipe out progress already made.
  const r = runs(ds);
  const done = r.longest >= c.goal;
  return { value: done ? c.goal : r.longest, done };
}

// ─── Names shown in the app (2026-12-16) ────────────────────────────────────
// Built from the goal so the name says what it takes ("7-day streak", not
// "First week"). The rows in the challenges table keep their old text.

export function challengeTitle(c: Challenge): string {
  return c.kind === "streak" ? `${c.goal}-day streak` : `${c.goal} check-ins`;
}

export function challengeLine(c: Challenge): string {
  const what = c.kind === "streak" ? `Check in ${c.goal} days in a row` : `Check in ${c.goal} times`;
  const when = c.counts_history ? "." : " after you join.";
  const gift = c.reward === "shareable" ? " Mail the sticker to a friend." : "";
  return what + when + gift;
}
