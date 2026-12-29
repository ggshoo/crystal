/**
 * Crystal — Sticker Parties (2026-12-16).
 *
 * One-time events friends join. The first is The Christmas Sticker Party,
 * Dec 26 to 28, 2026. Nobody but admins sees a party until an admin presses
 * Launch. Admins can also pretend it's another day, to test each step.
 *
 * Product notes: the "crystal/STICKER_PARTIES.md" doc in the Build project.
 */

import { type CabinColor, isCabinColor } from "@/lib/cabinArt";
import { type FondueDip, type FondueItem, fondueTail } from "@/lib/fondue";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { stickerDayOf } from "@/lib/book";
import { supabase } from "@/lib/supabase";

export const PARTY_ID = "christmas-2026";

/** Friends who must say yes before you get in: 3 people with you (2026-12-20). */
export const FRIENDS_NEEDED = 2;

export type Party = {
  id: string;
  name: string;
  invite_on: string; // yyyy-mm-dd
  wrap_by: string;
  /** The day Secret Santa pairings are drawn (043). */
  santa_on?: string | null;
  starts_on: string;
  ends_on: string;
  booth_days: Record<string, number>;
  launched_at: string | null;
  /** When set, the doors close at this moment instead of the night after ends_on (071). */
  closes_at?: string | null;
  /** While true, the after-party shows "coming soon" and no finale movie (071). */
  finale_held?: boolean | null;
};

/** Every place at the party. `day` comes from the party row (surprise booths). */
export type Booth =
  | "gifts"
  | "santa"
  | "soup"
  | "gluhwein"
  | "fondue"
  | "cheese"
  | "cabin"
  | "match"
  | "wish"
  | "center"
  | "booth"
  | "craft"
  | "trivia"
  | "rink"
  | "fries"
  | "ski";

export const BOOTH_NAME: Record<Booth, string> = {
  gifts: "Gift Tree",
  santa: "Secret Santa",
  soup: "Varick Soup Kitchen",
  gluhwein: "Glühwein Station",
  fondue: "Fondue Fountain",
  cheese: "Vermont Raclette",
  cabin: "Collectors' Cabin",
  match: "Toy Workshop",
  wish: "St. Christmas Cathedral",
  center: "Community Center",
  booth: "Sticker Booth",
  craft: "Christmas Sticker Craft",
  trivia: "Trivia Tent",
  rink: "Skating Pond",
  fries: "Belgian Frites",
  ski: "Snow Day Slopes",
};

/** Short names for the map only, where each booth gets one plain line. Inside a
 *  booth the title is the full name (2026-12-21). */
export const BOOTH_SHORT: Record<Booth, string> = {
  ...BOOTH_NAME,
  soup: "Soup Kitchen",
  gluhwein: "Glühwein",
  cheese: "Raclette",
  cabin: "Cabin",
  wish: "Cathedral",
  craft: "Sticker Craft",
  fries: "Frites",
  ski: "Slopes",
};

/** The two plazas, flipped between on the map. Center first, then the ring. */
export const PLAZAS: { name: string; center: Booth; ring: Booth[] }[] = [
  { name: "Market Square", center: "gifts", ring: ["santa", "soup", "gluhwein", "fondue", "cheese", "cabin"] },
  { name: "Village Green", center: "rink", ring: ["match", "wish", "center", "booth", "craft", "trivia", "ski"] },
];

/** Party card: one sticker per booth (9), then the prize. */
export const CARD_SLOTS: { slot: string; name: string; booth: Booth; how: string }[] = [
  { slot: "gifts", name: "Gingerbread", booth: "gifts", how: "Open your gift" },
  { slot: "santa", name: "Santa's Note", booth: "santa", how: "Read your note" },
  { slot: "wish", name: "Candle", booth: "wish", how: "Light a candle for a friend" },
  { slot: "soup", name: "Soup Bowl", booth: "soup", how: "Serve a bowl to a friend" },
  { slot: "rink", name: "Ice Skates", booth: "rink", how: "Score 300 in Rink Run" },
  { slot: "gluhwein", name: "Prost Mug", booth: "gluhwein", how: "Clink mugs with a friend" },
  { slot: "cheese", name: "Raclette", booth: "cheese", how: "Serve 10 raclette orders in one run" },
  { slot: "match", name: "Nutcracker", booth: "match", how: "Win Ornament Match" },
  { slot: "booth", name: "Sticker Booth", booth: "booth", how: "Take a sticker strip" },
];
export const PRIZE_NAME = "I Went to the 1st Christmas Party, 2026";

// ─── Dates ──────────────────────────────────────────────────────────────────

const pretendKey = "crystal.party.pretend";

/** Admins only: a pretend "today" (yyyy-mm-dd) to test each step. */
export async function getPretend(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(pretendKey);
  } catch {
    return null;
  }
}
export async function setPretend(day: string | null): Promise<void> {
  try {
    if (day) await AsyncStorage.setItem(pretendKey, day);
    else await AsyncStorage.removeItem(pretendKey);
  } catch {
    // best effort
  }
}

const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (s: string, n: number) => {
  const d = fromYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};

export type Phase = "hidden" | "before" | "invite" | "open" | "after" | "over";

/**
 * Where we are, by the person's own local day.
 * - invite: from invite_on until the day before the party
 * - open: the party days (day 1..n)
 * - after: the week after (finale, the Mayor's questions)
 */
export function phaseOf(p: Party, today: string, now: Date | null = null): { phase: Phase; day: number; days: number } {
  const days = Math.round((fromYmd(p.ends_on).getTime() - fromYmd(p.starts_on).getTime()) / 86400000) + 1;
  if (today < p.invite_on) return { phase: "before", day: 0, days };
  if (today < p.starts_on) return { phase: "invite", day: 0, days };
  // A set closing time wins over the date (071): Christmas stayed open until Dec 29, 2 PM Pacific.
  const closes = now && p.closes_at ? new Date(p.closes_at) : null;
  const open = closes ? now!.getTime() < closes.getTime() : today <= p.ends_on;
  if (open) {
    const day = Math.round((fromYmd(today).getTime() - fromYmd(p.starts_on).getTime()) / 86400000) + 1;
    return { phase: "open", day: Math.min(day, days), days };
  }
  if (today <= addDays(p.ends_on, 8)) return { phase: "after", day: days + 1, days };
  return { phase: "over", day: days + 1, days };
}

/** The day of the party a booth opens (1 unless it's a surprise booth). */
/** True if the booth is on the market map now. Frites was taken off (2026-12-26); the Slopes came back with a new game (2026-12-27). */
export const onMap = (b: Booth) => PLAZAS.some((pl) => pl.center === b || pl.ring.includes(b));
export const boothDay = (p: Party, b: Booth) => p.booth_days?.[b] ?? 1;
export const boothOpen = (p: Party, b: Booth, day: number) => onMap(b) && day >= boothDay(p, b);

/** Whole days from today until the party starts (0 on the day). */
export const daysUntil = (p: Party, today: string) => Math.max(0, Math.round((fromYmd(p.starts_on).getTime() - fromYmd(today).getTime()) / 86400000));
export const countdownText = (n: number) => (n === 0 ? "Today!" : n === 1 ? "1 day to go" : `${n} days to go`);

export const fmtDay = (s: string) => fromYmd(s).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
export const fmtShort = (s: string) => fromYmd(s).toLocaleDateString(undefined, { month: "short", day: "numeric" });

// ─── Loading ────────────────────────────────────────────────────────────────

export type PartyState = {
  party: Party;
  admin: boolean;
  /** Today as the party sees it (an admin's pretend day, if set). */
  today: string;
  pretend: string | null;
  phase: Phase;
  day: number;
  days: number;
};

/** The current party, or null if there's none this person can see. */
export async function loadParty(): Promise<PartyState | null> {
  const [{ data, error }, adminRes, pretend] = await Promise.all([
    supabase.from("parties").select("*").eq("id", PARTY_ID).maybeSingle(),
    supabase.rpc("is_admin"),
    getPretend(),
  ]);
  if (error || !data) return null;
  const party = data as Party;
  const admin = !!adminRes.data;
  const real = ymd(new Date());
  const today = admin && pretend ? pretend : real;
  // An admin's pretend day ignores the closing time, so any day can be tested.
  const ph = phaseOf(party, today, admin && pretend ? null : new Date());
  return { party, admin, today, pretend: admin ? pretend : null, ...ph };
}

export async function isAdmin(): Promise<boolean> {
  const { data } = await supabase.rpc("is_admin");
  return !!data;
}

export async function setLaunched(on: boolean): Promise<string | null | false> {
  const { data, error } = await supabase.rpc("party_set_launched", { p_party: PARTY_ID, p_on: on });
  if (error) return false;
  return (data as string | null) ?? null;
}

export type AdminStats = { guests: number; invites: number; wrapped: number; events: number; players: number; answers: number };
export async function adminStats(): Promise<AdminStats | null> {
  const { data, error } = await supabase.rpc("party_admin_stats", { p_party: PARTY_ID });
  if (error || !data) return null;
  const r = (data as AdminStats[])[0];
  return r ? { guests: +r.guests, invites: +r.invites, wrapped: +r.wrapped, events: +r.events, players: +r.players, answers: +r.answers } : null;
}

// ─── Guests ─────────────────────────────────────────────────────────────────

export type Guest = { user_id: string; rsvp_at: string; wish: string | null; guide_seen: boolean };

/** Me and my friends who said yes. */
export async function guests(): Promise<Guest[]> {
  const { data, error } = await supabase.from("party_guests").select("user_id, rsvp_at, wish, guide_seen").eq("party_id", PARTY_ID);
  if (error || !data) return [];
  return data as Guest[];
}

export async function rsvp(me: string): Promise<boolean> {
  const { error } = await supabase.from("party_guests").insert({ party_id: PARTY_ID, user_id: me });
  return !error || error.code === "23505";
}

export async function setWish(me: string, wish: string): Promise<boolean> {
  const { error } = await supabase
    .from("party_guests")
    .update({ wish: wish.trim().slice(0, 80) || null })
    .eq("party_id", PARTY_ID)
    .eq("user_id", me);
  return !error;
}

export async function markGuideSeen(me: string): Promise<void> {
  await supabase.from("party_guests").update({ guide_seen: true }).eq("party_id", PARTY_ID).eq("user_id", me);
}

export const DEFAULT_INVITE = "Come join me at The Christmas Sticker Party! I'll be there!";

export async function sendInvites(me: string, to: string[], message: string): Promise<number> {
  const rows = to.map((t) => ({ party_id: PARTY_ID, from_user: me, to_user: t, message: message.trim().slice(0, 200) || DEFAULT_INVITE }));
  if (!rows.length) return 0;
  const { error } = await supabase.from("party_invites").upsert(rows, { onConflict: "party_id,from_user,to_user", ignoreDuplicates: true });
  return error ? 0 : rows.length;
}

export type Invite = { id: string; from_user: string; message: string | null; created_at: string };
export async function invitesForMe(me: string): Promise<Invite[]> {
  const { data } = await supabase
    .from("party_invites")
    .select("id, from_user, message, created_at")
    .eq("party_id", PARTY_ID)
    .eq("to_user", me)
    .order("created_at", { ascending: false });
  return (data as Invite[]) ?? [];
}
/** Nudge a friend who hasn't said yes. Once a day per friend (migration 043). */
export async function remindFriend(to: string, message: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("party_remind", { p_party: PARTY_ID, p_to: to, p_message: message });
  return !error && data !== false;
}

export async function invitesFromMe(me: string): Promise<string[]> {
  const { data } = await supabase.from("party_invites").select("to_user").eq("party_id", PARTY_ID).eq("from_user", me);
  return ((data as { to_user: string }[]) ?? []).map((r) => r.to_user);
}

// ─── Secret Santa ───────────────────────────────────────────────────────────

export type Santa = { receiver: string; receiver_name: string | null; receiver_wish: string | null; sticker: string | null; note: string | null; wrapped_at: string | null };

/** The day Secret Santa is drawn. */
export const santaOn = (p: Party) => p.santa_on ?? "2026-12-23";

/** My pairing (drawn from santa_on, once 2 of my friends have said yes). Null until then. */
export async function mySanta(st?: PartyState | null): Promise<Santa | null> {
  // Hidden before the draw day, for admins too unless they pretend it's that day
  // (the server lets admins draw any time, so ask only from the draw day).
  if (st && st.today < santaOn(st.party)) return null;
  const { data, error } = await supabase.rpc("party_my_santa", { p_party: PARTY_ID });
  if (error || !data) return null;
  return (data as Santa[])[0] ?? null;
}

export async function wrapGift(sticker: string, note: string): Promise<string | null> {
  const { error } = await supabase.rpc("party_wrap", { p_party: PARTY_ID, p_sticker: sticker, p_note: note });
  return error ? error.message : null;
}

export type SantaGift = { giver: string; giver_name: string | null; sticker: string; note: string | null; opened_at: string | null; thanked_at: string | null };
export async function myGifts(): Promise<SantaGift[]> {
  const { data } = await supabase.rpc("party_my_gifts", { p_party: PARTY_ID });
  return (data as SantaGift[]) ?? [];
}
export async function openGift(giver: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("party_open_gift", { p_party: PARTY_ID, p_giver: giver });
  return error ? null : (data as string);
}
/** Say thank you, with an optional note up to 140 characters (061). */
export async function thankSanta(giver: string, note?: string): Promise<void> {
  const { error } = await supabase.rpc("party_thank", { p_party: PARTY_ID, p_giver: giver, p_note: note?.trim() || null });
  if (error) await supabase.rpc("party_thank", { p_party: PARTY_ID, p_giver: giver });
}
/** The thank you for the gift I gave, if any (061). */
export type MyThanks = { receiver_name: string; thanked_at: string | null; note: string | null; opened_at: string | null };
export async function myThanks(): Promise<MyThanks | null> {
  const { data, error } = await supabase.rpc("party_my_thanks", { p_party: PARTY_ID });
  return error || !data ? null : (data as MyThanks);
}

// ─── Who's been here, every booth (2026-12-27, migration 062) ────────────────
export type BoothLogRow = { first_name: string | null; what: string; at: string; mine: boolean; art: { stickers?: string[]; item?: string; color?: string | null; ornament?: string } | null };
export async function boothLog(booth: Booth): Promise<BoothLogRow[] | null> {
  const { data, error } = await supabase.rpc("party_booth_log", { p_party: PARTY_ID, p_booth: booth });
  return error || !data ? null : (data as BoothLogRow[]);
}

// ─── Who gave and who bought (2026-12-27, migration 061) ────────────────────
export type SoupDonor = { first_name: string; method: "sticker" | "points"; refill: boolean; stickers: string[]; cents: number; at: string; mine: boolean };
export async function soupDonors(): Promise<SoupDonor[] | null> {
  const { data, error } = await supabase.rpc("party_soup_donors", { p_party: PARTY_ID });
  return error || !data ? null : (data as SoupDonor[]);
}
export type CabinBuyer = { first_name: string; item: string; color: string | null; at: string; mine: boolean };
export async function cabinBuyers(): Promise<CabinBuyer[] | null> {
  const { data, error } = await supabase.rpc("party_cabin_buyers", { p_party: PARTY_ID });
  return error || !data ? null : (data as CabinBuyer[]);
}

// ─── At the party ───────────────────────────────────────────────────────────

export type PartyEvent = { id: string; user_id: string; kind: string; booth: string | null; target: string | null; data: Record<string, unknown>; created_at: string };

export async function addEvent(me: string, kind: string, booth: Booth | null, target?: string | null, data?: Record<string, unknown>): Promise<boolean> {
  const { error } = await supabase.from("party_events").insert({ party_id: PARTY_ID, user_id: me, kind, booth, target: target ?? null, data: data ?? {} });
  return !error;
}

/** Things my friends and I did, newest first. */
export async function events(limit = 200): Promise<PartyEvent[]> {
  const { data } = await supabase
    .from("party_events")
    .select("id, user_id, kind, booth, target, data, created_at")
    .eq("party_id", PARTY_ID)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data as PartyEvent[]) ?? [];
}

export type Game = "rink" | "match" | "cheese" | "trivia" | "ski" | "fries";
export async function submitScore(game: Game, level: "" | "easy" | "hard", result: number): Promise<{ best: number; points_earned: number; points_total: number } | null> {
  const { data, error } = await supabase.rpc("party_submit_score", { p_party: PARTY_ID, p_game: game, p_level: level, p_result: result });
  if (error || !data) return null;
  const r = (data as { best: number; points_earned: number; points_total: number }[])[0];
  return r ? { best: +r.best, points_earned: +r.points_earned, points_total: +r.points_total } : null;
}

export type LeaderRow = { rank: number; first_name: string; best: number; mine: boolean; friend: boolean; grape_color: string | null; grape_sticker: string | null };
export async function leaderboard(game: Game, level: "" | "easy" | "hard" = ""): Promise<LeaderRow[]> {
  const { data } = await supabase.rpc("party_leaderboard", { p_party: PARTY_ID, p_game: game, p_level: level });
  return ((data as LeaderRow[]) ?? []).map((r) => ({ ...r, rank: +r.rank, best: +r.best }));
}

/** Mayor Vienka's 50 starting points, once per guest (2026-12-26, migration 048). Returns 50 the first time, else 0. */
export async function welcomePoints(): Promise<number> {
  const { data, error } = await supabase.rpc("party_welcome_points", { p_party: PARTY_ID });
  return error ? 0 : Number(data) || 0;
}
export async function myPoints(): Promise<number> {
  const { data } = await supabase.from("party_points").select("delta").eq("party_id", PARTY_ID);
  return ((data as { delta: number }[]) ?? []).reduce((a, r) => a + r.delta, 0);
}
/** Pay 10 points to play a game (2026-12-19, migration 032). Returns the new
 *  balance, or the server's error text ("not enough points"). */
export async function startGame(game: "rink" | "match" | "cheese" | "ski" | "fries"): Promise<number | string> {
  const { data, error } = await supabase.rpc("party_start_game", { p_party: PARTY_ID, p_game: game });
  return error ? error.message : Number(data);
}
export async function startTrivia(level: "easy" | "hard"): Promise<number | string> {
  const { data, error } = await supabase.rpc("party_start_trivia", { p_party: PARTY_ID, p_level: level });
  return error ? error.message : Number(data);
}
// ─── Varick Soup Kitchen donations (2026-12-17, migration 027) ────────────

/** Plain words for the server's donation error codes. Never shows raw errors. */
export function donationError(raw: string | null | undefined): string {
  const m = (raw ?? "").toLowerCase();
  if (m.includes("not_enough_points") || m.includes("not enough points")) return "You need 50 points first. Play a game at the market to earn more.";
  if (m.includes("already_donated_points") || m.includes("already donated points")) return "You already turned 50 points into a donation. Thank you!";
  if (m.includes("refill_daily_limit")) return "You already traded two stickers for points today. Come back tomorrow.";
  if (m.includes("refill_has_points")) return "This is only for when you're out of points. You still have enough to play a game.";
  if (m.includes("refill_two_different")) return "Pick two different stickers.";
  if (m.includes("daily_sticker_donation_limit")) return "You already donated a sticker today. Come back tomorrow to donate another.";
  if (m.includes("already_donated_sticker") || m.includes("already donated")) return "That day's sticker was already donated.";
  if (m.includes("sticker_given_away")) return "That sticker was given to a friend, so it can't be donated.";
  if (m.includes("sticker_not_owned") || m.includes("invalid_sticker") || m.includes("not owned")) return "That sticker is no longer in your collection.";
  if (m.includes("donate_first")) return "Make a donation first, then you can make a soup bowl.";
  if (m.includes("not_guest") || m.includes("not a guest")) return "Say yes to the party invite first.";
  if (m.includes("party_closed") || m.includes("party is closed")) return "The Soup Kitchen is closed right now.";
  if (m.includes("sign_in_required")) return "Please sign in to donate.";
  if (m.includes("schema cache") || m.includes("could not find the function")) return "Donations aren't open yet. Please try again a little later.";
  if (m.includes("network") || m.includes("fetch")) return "We couldn't reach the kitchen. Check your connection and try again.";
  return "Something went wrong with that donation. Please try again.";
}

export type SoupState = {
  points: number;
  pointsDonated: boolean;
  stickerDonatedToday: boolean;
  /** Used today's out-of-points refill (two stickers for 50 points, 042). */
  refilledToday: boolean;
  donatedAny: boolean;
  /** Days ("YYYY-MM-DD") whose daily sticker I donated. */
  donatedDays: Set<string>;
  communityCents: number;
  craftedToday: boolean;
};

/** What the Soup Kitchen shows, for the signed-in guest, from the server. */
export async function soupState(): Promise<SoupState | null> {
  const { data, error } = await supabase.rpc("party_soup_state", { p_party: PARTY_ID });
  if (error || !data) return null;
  const d = data as { points: number; points_donated: boolean; sticker_donated_today?: boolean; refilled_today?: boolean; donated_any: boolean; donated_days: string[]; community_cents: number; crafted_today: boolean };
  return {
    points: Number(d.points ?? 0),
    pointsDonated: !!d.points_donated,
    stickerDonatedToday: !!d.sticker_donated_today,
    refilledToday: !!d.refilled_today,
    donatedAny: !!d.donated_any,
    donatedDays: new Set(d.donated_days ?? []),
    communityCents: Number(d.community_cents ?? 0),
    craftedToday: !!d.crafted_today,
  };
}

/** Days of the daily stickers I've donated, from any party. They leave my book. */
export async function donatedStickerDays(): Promise<Set<string>> {
  const me = (await supabase.auth.getUser()).data.user?.id;
  if (!me) return new Set();
  const { data, error } = await supabase.from("party_donations").select("sticker").eq("user_id", me).eq("method", "sticker");
  if (error || !data) return new Set();
  return new Set((data as { sticker: string | null }[]).map((r) => (r.sticker ? stickerDayOf(r.sticker) : null)).filter((x): x is string => !!x));
}

/** The top 3 by points won in games, and where I stand (2026-12-26, migration 052). */
export type TopScorers = { top: { rank: number; first_name: string; pts: number; mine: boolean }[]; myRank: number | null; myPts: number; thirdPts: number | null; players: number };
export async function topScorers(): Promise<TopScorers | null> {
  const { data, error } = await supabase.rpc("party_top_scorers", { p_party: PARTY_ID });
  if (error || !data) return null;
  const d = data as { top: TopScorers["top"]; my_rank: number | null; my_pts: number; third_pts: number | null; players: number };
  return { top: d.top ?? [], myRank: d.my_rank ?? null, myPts: Number(d.my_pts ?? 0), thirdPts: d.third_pts ?? null, players: Number(d.players ?? 0) };
}

/** Today's market activity: the latest 5, first names, actions only (2026-12-26, migration 053). */
export type Activity = { first_name: string; what: string; at: string; mine: boolean };
export async function activityToday(): Promise<Activity[]> {
  const { data, error } = await supabase.rpc("party_activity_today", { p_party: PARTY_ID });
  return error || !data ? [] : (data as Activity[]);
}
/** Whether my activity shows on the market board (on unless turned off). */
export async function myActivityShown(): Promise<boolean> {
  const me = (await supabase.auth.getUser()).data.user?.id;
  if (!me) return true;
  const { data } = await supabase.from("profiles").select("party_activity").eq("id", me).maybeSingle();
  return (data as { party_activity?: boolean } | null)?.party_activity ?? true;
}
export async function setMyActivityShown(on: boolean): Promise<boolean> {
  const me = (await supabase.auth.getUser()).data.user?.id;
  if (!me) return false;
  const { error } = await supabase.from("profiles").update({ party_activity: on }).eq("id", me);
  return !error;
}

/** Every sticker I've given at the Soup Kitchen. They leave my book for good (2026-12-26). */
export async function donatedStickerIds(): Promise<Set<string>> {
  const me = (await supabase.auth.getUser()).data.user?.id;
  if (!me) return new Set();
  const { data, error } = await supabase.from("party_donations").select("sticker").eq("user_id", me).eq("method", "sticker");
  if (error || !data) return new Set();
  return new Set((data as { sticker: string | null }[]).map((r) => r.sticker).filter((x): x is string => !!x));
}

export async function communityDonations(): Promise<number> {
  const { data } = await supabase.rpc("party_community_donations", { p_party: PARTY_ID });
  return Number(data ?? 0);
}

type DonateResult = { ok: true; totalCents: number } | { ok: false; message: string };

export async function donatePoints(): Promise<DonateResult> {
  const { data, error } = await supabase.rpc("party_donate_points", { p_party: PARTY_ID });
  return error ? { ok: false, message: donationError(error.message) } : { ok: true, totalCents: Number(data) };
}
export async function donateSticker(sticker: string): Promise<DonateResult> {
  // Any sticker (2026-12-26, migration 051). Before 051 runs, daily stickers
  // still work through the old function.
  let { data, error } = await supabase.rpc("party_donate_any_sticker", { p_party: PARTY_ID, p_sticker: sticker });
  if (error && /could not find|does not exist|PGRST202/i.test(`${error.message} ${error.code ?? ""}`) && stickerDayOf(sticker)) {
    ({ data, error } = await supabase.rpc("party_donate_sticker", { p_party: PARTY_ID, p_sticker: sticker }));
  }
  return error ? { ok: false, message: donationError(error.message) } : { ok: true, totalCents: Number(data) };
}
/** Out of points (under 10): give two daily stickers for 50 points, once a market day. No money. */
export async function refillPoints(a: string, b: string): Promise<DonateResult> {
  const { data, error } = await supabase.rpc("party_refill_points", { p_party: PARTY_ID, p_sticker_a: a, p_sticker_b: b });
  return error ? { ok: false, message: donationError(error.message) } : { ok: true, totalCents: Number(data) };
}
/** "made", "already" (one a market day), or a plain-words error. */
export async function makeSoupSticker(): Promise<"made" | "already" | { message: string }> {
  const { data, error } = await supabase.rpc("party_make_soup_sticker", { p_party: PARTY_ID });
  if (error) return { message: donationError(error.message) };
  return data ? "made" : "already";
}
export type TreeOrnament = { id: string; ornament: string; first_name: string; user_id: string };
export async function treeOrnaments(): Promise<TreeOrnament[]> {
  const { data } = await supabase.rpc("party_tree_ornaments", { p_party: PARTY_ID });
  return (data as TreeOrnament[]) ?? [];
}
export async function hangOrnament(ornament: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("party_hang_ornament", { p_party: PARTY_ID, p_ornament: ornament });
  return error ? null : String(data);
}
export async function myTrades(): Promise<string[]> {
  const { data } = await supabase.from("party_points").select("reason").eq("party_id", PARTY_ID).like("reason", "trade:%");
  return ((data as { reason: string }[]) ?? []).map((r) => r.reason.slice(6));
}
/** The color I picked for each collectible at the Collectors' Cabin. It's saved
 *  as a party event just before the trade, so the newest one counts. */
export async function myCabinColors(): Promise<Record<string, CabinColor>> {
  const me = (await supabase.auth.getUser()).data.user?.id;
  if (!me) return {};
  const { data } = await supabase.from("party_events")
    .select("data").eq("party_id", PARTY_ID).eq("user_id", me).eq("kind", "cabin_color")
    .order("created_at", { ascending: true });
  const out: Record<string, CabinColor> = {};
  for (const r of (data ?? []) as { data: { item?: string; color?: string } }[]) if (r.data?.item && isCabinColor(r.data.color)) out[r.data.item] = r.data.color;
  return out;
}
export async function trade(item: string, cost: number): Promise<number | string> {
  const { data, error } = await supabase.rpc("party_trade", { p_party: PARTY_ID, p_item: item, p_cost: cost });
  return error ? error.message : (data as number);
}

export async function myCard(): Promise<Set<string>> {
  const { data } = await supabase.from("party_card").select("slot").eq("party_id", PARTY_ID);
  return new Set(((data as { slot: string }[]) ?? []).map((r) => r.slot));
}
export async function earn(slot: string): Promise<number | null> {
  const { data, error } = await supabase.rpc("party_earn", { p_party: PARTY_ID, p_slot: slot });
  return error ? null : (data as number);
}

export type Standing = { place: number; user_id: string; first_name: string; score: number; stickers: number; game_bonus: number; mine: boolean; friend: boolean; grape_color: string | null; grape_sticker: string | null };
export async function standings(): Promise<Standing[]> {
  const { data } = await supabase.rpc("party_standings", { p_party: PARTY_ID });
  return ((data as Standing[]) ?? []).map((r) => ({ ...r, place: +r.place, score: +r.score, stickers: +r.stickers, game_bonus: +r.game_bonus }));
}

export async function answerMayor(me: string, a: { rating: number | null; booth: string | null; theme: string | null; idea: string }): Promise<boolean> {
  const { error } = await supabase
    .from("party_mayor")
    .insert({ party_id: PARTY_ID, user_id: me, rating: a.rating, booth: a.booth, theme: a.theme, idea: a.idea.trim().slice(0, 200) || null });
  return !error || error.code === "23505";
}

// ─── Small local flags (per device) ─────────────────────────────────────────

const flagKey = (me: string, k: string) => `crystal.party.${PARTY_ID}.${me}.${k}`;
export async function getFlag(me: string, k: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(flagKey(me, k))) === "1";
  } catch {
    return false;
  }
}
export async function setFlag(me: string, k: string, on = true): Promise<void> {
  try {
    if (on) await AsyncStorage.setItem(flagKey(me, k), "1");
    else await AsyncStorage.removeItem(flagKey(me, k));
  } catch {
    // best effort
  }
}

/** The optional look a person keeps on for the rest of today's market visit. */
export type MarketLook = { outfit: string[]; expressionPrimary: string; plutchikEmotion?: string };
const marketLookKey = (me: string) => `crystal.party.${PARTY_ID}.${me}.market-look.${ymd(new Date())}`;

export async function getMarketLook(me: string): Promise<MarketLook | null> {
  try {
    const raw = await AsyncStorage.getItem(marketLookKey(me));
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<MarketLook>;
    if (!Array.isArray(value.outfit) || typeof value.expressionPrimary !== "string") return null;
    return { outfit: value.outfit.filter((x): x is string => typeof x === "string").slice(0, 2), expressionPrimary: value.expressionPrimary, plutchikEmotion: typeof value.plutchikEmotion === "string" ? value.plutchikEmotion : undefined };
  } catch {
    return null;
  }
}

export async function setMarketLook(me: string, look: MarketLook | null): Promise<void> {
  try {
    if (look) await AsyncStorage.setItem(marketLookKey(me), JSON.stringify(look));
    else await AsyncStorage.removeItem(marketLookKey(me));
  } catch {
    // best effort; the booth still works if local storage is unavailable
  }
}

export async function hasCustomStickerToday(): Promise<boolean> {
  const { data, error } = await supabase.rpc("party_has_custom_sticker", { p_party: PARTY_ID });
  return !error && !!data;
}

export async function makeCustomSticker(data: Record<string, unknown>): Promise<boolean | null> {
  const { data: result, error } = await supabase.rpc("party_make_custom_sticker", { p_party: PARTY_ID, p_data: data });
  return error ? null : !!result;
}

// ─── Party stickers in the sticker book ─────────────────────────────────────

/** Which party sticker each card slot gives. */
export const SLOT_STICKER: Record<string, string> = {
  gifts: "gingerbread",
  santa: "santa-note",
  wish: "candle",
  soup: "soup-bowl",
  rink: "skate-star",
  gluhwein: "prost-mug",
  cheese: "golden-melt",
  match: "nutcracker",
  booth: "snapshot",
  prize: "prize",
  trivia: "trivia-star",
  fondue: "fondue-stick",
};
export const partyStickerId = (slug: string) => `party:${PARTY_ID}:${slug}`;

export async function getPhotoStripEvent(id: string): Promise<PartyEvent | null> {
  const { data } = await supabase.from("party_events")
    .select("id, user_id, kind, booth, target, data, created_at")
    .eq("id", id).eq("party_id", PARTY_ID).eq("kind", "booth_strip").maybeSingle();
  return data as PartyEvent | null;
}

async function mySnapshotId(): Promise<string> {
  const me = (await supabase.auth.getUser()).data.user?.id;
  if (!me) return partyStickerId("snapshot");
  const { data } = await supabase.from("party_events")
    .select("id, data").eq("party_id", PARTY_ID).eq("user_id", me).eq("kind", "booth_strip")
    .order("created_at", { ascending: false }).limit(10);
  // Old strips saved whole frames, new ones save shots (2026-12-20).
  const strip = (data ?? []).find((row) => row.data && (row.data.frames || row.data.shots));
  return strip?.id ? `${partyStickerId("snapshot")}:${strip.id}` : partyStickerId("snapshot");
}

// ─── Fondue sticks (2026-12-19, migration 033) ──────────────────────────────
/** Today's fondue stick, if I made one. */
export async function fondueToday(): Promise<{ items: FondueItem[]; dip: FondueDip; fondue_day: string } | null> {
  const { data, error } = await supabase.rpc("party_fondue_today", { p_party: PARTY_ID });
  return error || !data ? null : (data as { items: FondueItem[]; dip: FondueDip; fondue_day: string });
}
/** Make today's stick. Returns its sticker id, "already" if one was made today, or an error message. */
export async function makeFondue(items: FondueItem[], dip: FondueDip): Promise<{ id: string } | "already" | { message: string }> {
  const { data, error } = await supabase.rpc("party_make_fondue", { p_party: PARTY_ID, p_items: items, p_dip: dip });
  if (error) return { message: "The fountain is busy. Try again." };
  if (!data) return "already";
  return { id: `${partyStickerId("fondue-stick")}:${fondueTail(items, dip, String(data))}` };
}
/** Every fondue stick I've made, as sticker ids. */
async function myFondueIds(): Promise<string[]> {
  const me = (await supabase.auth.getUser()).data.user?.id;
  if (!me) return [];
  const { data } = await supabase.from("party_events")
    .select("data").eq("party_id", PARTY_ID).eq("user_id", me).eq("kind", "fondue_stick")
    .order("created_at", { ascending: true });
  return ((data ?? []) as { data: { items?: FondueItem[]; dip?: FondueDip; fondue_day?: string } }[])
    .filter((r) => r.data?.items?.length && r.data.dip && r.data.fondue_day)
    .map((r) => `${partyStickerId("fondue-stick")}:${fondueTail(r.data.items!, r.data.dip!, r.data.fondue_day!)}`);
}

/** Snow Day Slopes (2026-12-27): did I finish a run? Saved as a 'ski_finish' event. */
export async function skiedDown(): Promise<boolean> {
  const me = (await supabase.auth.getUser()).data.user?.id;
  if (!me) return false;
  const { data } = await supabase.from("party_events").select("id").eq("party_id", PARTY_ID).eq("user_id", me).eq("kind", "ski_finish").limit(1);
  return !!data?.length;
}

/** The Ski Lift Pass (2026-12-27, migration 065): free rides at Snow Day Slopes. */
export async function hasLiftPass(): Promise<boolean> {
  const me = (await supabase.auth.getUser()).data.user?.id;
  if (!me) return false;
  const { data } = await supabase.from("party_events").select("id").eq("party_id", PARTY_ID).eq("user_id", me).eq("kind", "lift_pass").limit(1);
  return !!data?.length;
}
export async function claimLiftPass(): Promise<boolean> {
  const { error } = await supabase.rpc("party_claim_lift_pass", { p_party: PARTY_ID });
  return !error;
}

/** Every party sticker I've earned: card slots, the prize and Collectors' Cabin trades. */
export async function myPartyStickers(): Promise<string[]> {
  const [card, trades, sticks, colors] = await Promise.all([myCard(), myTrades(), myFondueIds(), myCabinColors()]);
  let ids = [...card].map((s) => SLOT_STICKER[s]).filter(Boolean).map(partyStickerId);
  const snapshot = ids.indexOf(partyStickerId("snapshot"));
  if (snapshot !== -1) ids[snapshot] = await mySnapshotId();
  // Each fondue stick you built is its own sticker (2026-12-19).
  if (sticks.length) ids = [...ids.filter((x) => x !== partyStickerId("fondue-stick")), ...sticks];
  // The color you picked for a collectible is part of its id (2026-12-21).
  for (const t of trades) ids.push(partyStickerId(`cabin-${t}`) + (colors[t] ? `:${colors[t]}` : ""));
  // Finished a run at Snow Day Slopes: the après-ski beer (2026-12-27).
  if (await skiedDown()) ids.push(partyStickerId("ski-beer"));
  if (await hasLiftPass()) ids.push(partyStickerId("lift-pass"));
  return ids;
}

/** What each game has paid you today and how many plays (migration 056). */
export async function gameToday(): Promise<Record<string, { plays: number; points: number }> | null> {
  const { data, error } = await supabase.rpc("party_game_today", { p_party: PARTY_ID });
  if (error || !data) return null;
  return Object.fromEntries((data as { game: string; plays: number; points: number }[]).map((r) => [r.game, { plays: r.plays, points: r.points }]));
}

/** Ornaments on the big Gift Tree with their spots (migration 057). x and y
 *  are null for ornaments hung before spots existed. */
export type TreeHang = { id: string; ornament: string; x: number | null; y: number | null; first_name: string; user_id: string; today: boolean };
export async function treeHangs(): Promise<TreeHang[] | null> {
  const { data, error } = await supabase.rpc("party_tree_hangs_list", { p_party: PARTY_ID });
  if (error) return null;
  return (data as TreeHang[]) ?? [];
}
export async function hangOnTree(ornament: string, x: number, y: number): Promise<boolean> {
  const { error } = await supabase.rpc("party_hang_on_tree", { p_party: PARTY_ID, p_ornament: ornament, p_x: x, p_y: y });
  return !error;
}
