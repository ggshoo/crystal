// Crystal email reminders (2026-12-15). Supabase Edge Function (Deno).
//
// Runs every hour (pg_cron, see EMAIL_REMINDERS.md). For each person whose
// local time is 3 PM and who hasn't checked in today, sends one short email
// only if a streak would end today or a milestone is one check-in away.
// GET ?unsub=<token> turns reminders off.
//
// Secrets: RESEND_API_KEY. Optional: CRON_SECRET (else read from Vault), REMINDER_FROM, APP_URL.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";

const SB = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
// From a person, not a brand (2026-12-19): Gmail sorts mail that looks like a
// note from someone into Primary, and mail that looks like an ad into Promotions.
const FROM = Deno.env.get("REMINDER_FROM_PERSON") ?? "Gigi at Crystal <hello@crystal.gigihsu.com>";
// Plain look shared by every email: no colored boxes, no big buttons, one text link.
const BODY = "font-family:-apple-system,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;color:#222;max-width:520px";
const LINK = "color:#6B3FA0";
const FOOT = "font-size:12px;color:#888;margin:22px 0 0";
const APP = Deno.env.get("APP_URL") ?? "https://crystal.gigihsu.com";
const SEND_HOUR = 15;

const STREAK_MS: Record<number, string> = { 3: "Three in a row", 5: "Five in a row", 7: "One week", 10: "Ten days", 14: "Two weeks", 21: "Three weeks", 30: "One month", 50: "Fifty days", 75: "Seventy-five days", 100: "One hundred days", 180: "Half a year", 365: "One whole year" };
const TOTAL_MS: Record<number, string> = { 10: "Ten check-ins", 25: "Twenty-five check-ins", 50: "Fifty check-ins", 100: "One hundred check-ins" };

const dayIn = (t: Date, tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
const hourIn = (t: Date, tz: string) => Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(t));
const addDay = (d: string, n: number) => {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

/** Same rules as the app's streak care: saved seeds and R&R days. */
function streakOf(times: Date[], tz: string, now: Date, giftDays: string[] = []) {
  const earliestHour = new Map<string, number>();
  for (const t of times) {
    const d = dayIn(t, tz);
    const h = hourIn(t, tz);
    if (!earliestHour.has(d) || h < earliestHour.get(d)!) earliestHour.set(d, h);
  }
  const today = dayIn(now, tz);
  const days = [...earliestHour.keys()].sort();
  if (!days.length) return { streak: 0, seeds: 0, total: 0, today: false };
  // R&R days (2026-12-15): one per 7 check-ins in total, hold up to 2.
  let run = 0, inRow = 0, seeds = 0, rains = 0, total = 0, bestBefore = 0;
  for (let d = days[0]; d <= today; d = addDay(d, 1)) {
    // A gift seed (Christmas package) lands the day it was opened; it may go one over the limit.
    if (giftDays.includes(d)) seeds = Math.min(3, seeds + 1);
    if (earliestHour.has(d)) {
      run++; inRow++; total++;
      if (inRow % 7 === 0 && seeds < 2) seeds++;
      if (total % 7 === 0) rains = Math.min(2, rains + 1);
      continue;
    }
    if (d === today || run === 0) continue;
    const nextH = earliestHour.get(addDay(d, 1));
    if (rains > 0 && nextH != null && nextH < 12) { rains--; continue; }
    if (seeds > 0) { seeds--; continue; }
    bestBefore = Math.max(bestBefore, run);
    run = 0; inRow = 0;
  }
  return { streak: run, seeds, total: days.length, today: earliestHour.has(today), record: run >= 3 && run >= bestBefore };
}

const MAIL_NAME: Record<string, string> = {
  "mail-rocket": "Little rocket", "mail-teacup": "Warm teacup", "mail-cactus": "Brave cactus",
  "mail-onigiri": "Rice ball", "mail-mushroom": "Forest mushroom", "mail-snail": "Slow snail",
  "mail-boat": "Paper boat", "mail-cat": "Sleepy cat", "share-heart": "Thinking of you",
};
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const joinNames = (names: string[]) =>
  names.length <= 1 ? names.join("") : names.length === 2 ? `${names[0]} and ${names[1]}` : `${names[0]}, ${names[1]} and ${names.length - 2} more`;

// Short lines from public-domain writers, one per day in rotation.
const LINES: { text: string; by: string }[] = [
  { text: "\u201cHope\u201d is the thing with feathers \u2013<br>That perches in the soul \u2013", by: "Emily Dickinson" },
  { text: "Not knowing when the dawn will come,<br>I open every door;", by: "Emily Dickinson" },
  { text: "If I can stop one heart from breaking,<br>I shall not live in vain;", by: "Emily Dickinson" },
  { text: "They also serve who only stand and wait.", by: "John Milton" },
  { text: "Accuse not Nature, she hath done her part;<br>Do thou but thine", by: "John Milton, <i>Paradise Lost</i>" },
  { text: "With thee conversing I forget all time,<br>All seasons, and their change", by: "John Milton, <i>Paradise Lost</i>" },
  { text: "What do we live for, if it is not to make life less difficult to each other?", by: "George Eliot, <i>Middlemarch</i>" },
  { text: "The growing good of the world is partly dependent on unhistoric acts.", by: "George Eliot, <i>Middlemarch</i>" },
];
const lineFor = (day: string) => LINES[Math.floor(Date.parse(day) / 86_400_000) % LINES.length];
const firstName = (n: string | null) => (n ?? "").trim().split(/\s+/)[0] || null;

function email(name: string | null, subject: string, extra: string | null, day: string, unsub: string | null, button = "Check in", kind?: string) {
  // ?ref=reminder&kind=... lets the app count visits from emails (2026-12-16).
  const link = kind ? `${APP}/?ref=reminder&kind=${kind}` : APP;
  const first = firstName(name);
  const hi = first ? `Hi ${first},` : "Hi,";
  const l = lineFor(day);
  const plainLine = l.text.replace(/<br>/g, " / ").replace(/<[^>]+>/g, "");
  const plainBy = l.by.replace(/<[^>]+>/g, "");
  const html = `<div style="${BODY}">
<p style="margin:0 0 12px">${hi}</p>
<p style="margin:0 0 12px">${subject}${extra ? ` ${extra}` : ""}</p>
<p style="margin:0 0 12px;font-style:italic;color:#444">${l.text}<br><span style="font-style:normal;font-size:13px;color:#777">${l.by}</span></p>
<p style="margin:0 0 12px"><a href="${link}" style="${LINK}">${button}</a></p>
<p style="margin:0">Gigi</p>
${unsub ? `<p style="${FOOT}"><a href="${unsub}" style="color:#888">Stop these emails</a></p>` : ""}</div>`;
  const plainExtra = extra ? "\n" + extra.replace(/<br>/g, "\n").replace(/<[^>]+>/g, "") : "";
  const text = `${hi}\n\n${subject}${plainExtra}\n\n${plainLine}\n(${plainBy})\n\n${button}: ${link}\n\nGigi${unsub ? `\n\nStop these emails: ${unsub}` : ""}`;
  return { subject, html, text };
}

async function send(to: string, e: { subject: string; html: string; text: string }, unsub?: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], subject: e.subject, html: e.html, text: e.text, ...(unsub ? { headers: { "List-Unsubscribe": `<${unsub}>` } } : {}) }),
  });
  return r;
}

/** Days (in their time zone) the person opened a gift with a seed inside. */
async function giftSeedDays(userId: string, tz: string): Promise<string[]> {
  const { data } = await SB.from("sticker_pages").select("placed").eq("user_id", userId).maybeSingle();
  const book = ((data?.placed ?? []) as { id?: string; gifts?: Record<string, string> }[]).find((p) => p?.id === "__book");
  return Object.entries(book?.gifts ?? {})
    .filter(([id]) => id.startsWith("xmas-"))
    .map(([, at]) => new Date(at))
    .filter((d) => !Number.isNaN(d.getTime()))
    .map((d) => dayIn(d, tz));
}

/** Unread notes not yet mentioned in an email (last 7 days), with sender first names. */
async function unreadNotes(userId: string) {
  const { data } = await SB.from("notes").select("id, from_user").eq("to_user", userId).is("read_at", null).is("emailed_at", null)
    .gte("created_at", new Date(Date.now() - 7 * 86_400_000).toISOString());
  const rows = (data ?? []) as { id: string; from_user: string }[];
  if (!rows.length) return { ids: [] as string[], line: null as string | null };
  const senders = [...new Set(rows.map((r) => r.from_user))];
  const { data: profs } = await SB.from("profiles").select("id, display_name").in("id", senders);
  const names = senders.map((id) => firstName((profs ?? []).find((p: { id: string }) => p.id === id)?.display_name ?? null) ?? "a friend");
  const line = rows.length === 1 ? `You have a note from ${esc(names[0])} \u{1F48C}` : `You have ${rows.length} notes from ${esc(joinNames(names))} \u{1F48C}`;
  return { ids: rows.map((r) => r.id), line };
}

/** Mailed stickers just marked sent: tell the sender, and the recipient if we have their email. */
async function mailNotices(now: Date) {
  const { data } = await SB.rpc("mail_to_notify");
  let n = 0;
  for (const m of (data ?? []) as { id: string; sender_email: string; sender_name: string | null; kind: string; sticker: string; recipient_name: string; recipient_email: string | null; note: string | null }[]) {
    const day = dayIn(now, "America/New_York");
    const sticker = MAIL_NAME[m.sticker] ?? "Crystal";
    const sender = firstName(m.sender_name);
    let ok = true;
    if (m.sender_email) {
      const e = m.kind === "gift"
        ? email(m.sender_name, `Your sticker to ${esc(m.recipient_name)} is on its way.`, `Your ${sticker} sticker is in the mail${m.recipient_email ? `, and we've let ${esc(m.recipient_name.split(" ")[0])} know it's coming` : ""} \u{1F48C}`, day, null, "Open Crystal", "mail_sent")
        : email(m.sender_name, "Your sticker is on its way.", `Your ${sticker} sticker is in the mail. Keep an eye on your mailbox \u{1F48C}`, day, null, "Open Crystal", "mail_sent");
      ok = (await send(m.sender_email, e)).ok;
    }
    if (ok && m.kind === "gift" && m.recipient_email) {
      const from = sender ? esc(sender) : "A friend";
      const e = email(m.recipient_name, `${from} sent you a sticker.`, `A ${sticker} sticker is in the mail to you${m.note ? `, with a note: \u201c${esc(m.note)}\u201d` : ""}.<br><span style="font-size:13px">${from} earned it by checking in on Crystal, a place for a minute with your feelings each day.</span>`, day, null, "See Crystal", "gift_recipient");
      await send(m.recipient_email, e);
    }
    if (ok) {
      await SB.from("mail_requests").update({ notified_at: new Date().toISOString() }).eq("id", m.id);
      n++;
    }
  }
  return n;
}

/** New addresses for a physical sticker (2026-12-19, migration 039): email every admin
 *  the address so Gigi can mail it, then mark it. One email per request. */
async function adminMailNotices() {
  const { data: rows } = await SB.rpc("mail_admin_to_notify");
  const list = (rows ?? []) as { id: string; kind: string; sticker: string; sender_name: string | null; recipient_name: string; address_line1: string; address_line2: string | null; city: string; region: string | null; postal_code: string; country: string; note: string | null }[];
  if (!list.length) return 0;
  const { data: admins } = await SB.rpc("admin_emails");
  const to = ((admins ?? []) as { email: string }[]).map((a) => a.email).filter(Boolean);
  if (!to.length) return 0;
  let n = 0;
  for (const m of list) {
    const sticker = MAIL_NAME[m.sticker] ?? m.sticker;
    const who = m.sender_name?.trim() || "Someone";
    const lines = [
      m.recipient_name,
      m.address_line1,
      m.address_line2,
      [m.city, m.region].filter(Boolean).join(", ") + " " + m.postal_code,
      m.country,
    ].filter((x) => x && x.trim()) as string[];
    const subject = m.kind === "gift" ? `${who} wants a sticker mailed to a friend` : `${who} added an address for their sticker`;
    const noteLine = m.kind === "gift" && m.note ? `<p style="margin:0 0 12px">Note to include: \u201c${esc(m.note)}\u201d</p>` : "";
    const html = `<div style="${BODY}">
<p style="margin:0 0 12px">${esc(subject)}. Sticker: ${esc(sticker)}.</p>
<p style="margin:0 0 12px">${lines.map(esc).join("<br>")}</p>
${noteLine}<p style="margin:0 0 12px"><a href="${APP}/admin" style="${LINK}">Open Admin to move it along</a></p></div>`;
    const text = `${subject}. Sticker: ${sticker}.\n\n${lines.join("\n")}\n${m.kind === "gift" && m.note ? `\nNote to include: "${m.note}"\n` : ""}\nOpen Admin: ${APP}/admin`;
    let ok = true;
    for (const addr of to) ok = (await send(addr, { subject, html, text })).ok && ok;
    if (ok) {
      await SB.from("mail_requests").update({ admin_emailed_at: new Date().toISOString() }).eq("id", m.id);
      n++;
    }
  }
  return n;
}

/** Pick the message: milestone first, then streak. Null means no email today. */
function pick(s: ReturnType<typeof streakOf>) {
  const ms = STREAK_MS[s.streak + 1] ?? TOTAL_MS[s.total + 1];
  const seedNote = s.seeds ? "And if today gets away from you, a saved seed has you covered." : null;
  if (ms) return { kind: "milestone", subject: "Don't forget to check in.", extra: `One more and your ${ms} sticker is yours \u2728` };
  if (s.streak >= 2) {
    return { kind: "streak", subject: s.record ? `Don't lose your record ${s.streak}-day streak.` : `Don't lose your ${s.streak}-day streak.`, extra: seedNote };
  }
  return null;
}

// ─── Sticker Party emails (2026-12-16) ──────────────────────────────────────
// A party email takes the place of that day's 3 PM reminder, so it's still one
// email a day at most. Nothing goes out for the party on Dec 24 or 25.
type Party = { id: string; name: string; invite_on: string; wrap_by: string; santa_on?: string | null; starts_on: string; ends_on: string; launched_at: string | null };
/** Friends who must say yes before you get in: 3 people with you (2026-12-20). */
const FRIENDS_NEEDED = 2;
const fmtDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
type PartyMail = { subject: string; extra: string; button: string; path: string; kind: string };

function partyEmail(name: string | null, m: PartyMail, unsub: string | null) {
  const link = `${APP}${m.path}${m.path.includes("?") ? "&" : "?"}ref=party&kind=${m.kind}`;
  const first = firstName(name);
  const hi = first ? `Hi ${first},` : "Hi,";
  const html = `<div style="${BODY}">
<p style="margin:0 0 12px">${hi}</p>
<p style="margin:0 0 12px">${m.extra}</p>
<p style="margin:0 0 12px"><a href="${link}" style="${LINK}">${m.button}</a></p>
<p style="margin:0">Gigi</p>
${unsub ? `<p style="${FOOT}"><a href="${unsub}" style="color:#888">Stop these emails</a></p>` : ""}</div>`;
  const text = `${hi}\n\n${m.extra.replace(/<br>/g, "\n").replace(/<[^>]+>/g, "")}\n\n${m.button}: ${link}\n\nGigi${unsub ? `\n\nStop these emails: ${unsub}` : ""}`;
  return { subject: m.subject, html, text };
}

async function currentParty(): Promise<Party | null> {
  const { data } = await SB.from("parties").select("*").not("launched_at", "is", null).order("starts_on", { ascending: false }).limit(1);
  return ((data ?? [])[0] as Party) ?? null;
}

async function friendIds(userId: string): Promise<string[]> {
  const { data } = await SB.from("friendships").select("requester, addressee").eq("status", "accepted").or(`requester.eq.${userId},addressee.eq.${userId}`);
  return (data ?? []).map((r: { requester: string; addressee: string }) => (r.requester === userId ? r.addressee : r.requester));
}

/** The party email for this person today, or null. */
async function partyMailFor(party: Party, userId: string, today: string, checkedInToday: boolean): Promise<{ mail: PartyMail; santa?: boolean; invites?: string[] } | null> {
  if (today.endsWith("-12-24") || today.endsWith("-12-25")) return null;
  if (today < party.invite_on || today > party.ends_on) return null;
  const { data: g } = await SB.from("party_guests").select("user_id, santa_emailed_at").eq("party_id", party.id);
  const guests = (g ?? []) as { user_id: string; santa_emailed_at: string | null }[];
  const me = guests.find((x) => x.user_id === userId);
  const friends = new Set(await friendIds(userId));
  const going = guests.filter((x) => friends.has(x.user_id)).map((x) => x.user_id);
  const names = async (ids: string[]) => {
    if (!ids.length) return [] as string[];
    const { data } = await SB.from("profiles").select("id, display_name").in("id", ids.slice(0, 3));
    return (data ?? []).map((r: { display_name: string | null }) => esc(firstName(r.display_name) ?? "A friend"));
  };
  const dates = "Sat, Dec 26 to Mon, Dec 28";
  if (today === party.invite_on && !me) {
    const n = await names(going);
    return { mail: { subject: "Come to my Christmas sticker party?", extra: `I'm hosting a Christmas Sticker Party in Crystal, ${dates}. There are games, gifts and a Secret Santa swap.${n.length ? ` ${joinNames(n)} ${n.length === 1 ? "is" : "are"} already going.` : ""}`, button: "See the invitation", path: "/party/invite", kind: "party_invite" } };
  }
  // A friend invited or reminded me in the app (2026-12-20): one email per
  // invite or reminder, from the last day and a half.
  if (!me && today < party.ends_on) {
    const since = new Date(Date.now() - 36 * 3600_000).toISOString();
    const { data: inv } = await SB.from("party_invites").select("id, from_user, message, created_at, reminded_at, emailed_at").eq("party_id", party.id).eq("to_user", userId);
    const fresh = ((inv ?? []) as { id: string; from_user: string; message: string | null; created_at: string; reminded_at: string | null; emailed_at: string | null }[])
      .filter((i) => {
        const at = i.reminded_at && i.reminded_at > i.created_at ? i.reminded_at : i.created_at;
        return at >= since && (!i.emailed_at || i.emailed_at < at);
      })
      .sort((a, b) => (b.reminded_at ?? b.created_at).localeCompare(a.reminded_at ?? a.created_at));
    if (fresh.length) {
      const n = await names([...new Set(fresh.map((i) => i.from_user))]);
      const top = fresh[0];
      const said = top.message ? ` ${n[0] ?? "A friend"} says: "${esc(top.message)}"` : "";
      return {
        mail: { subject: `${joinNames(n)} ${n.length === 1 ? "wants" : "want"} you at the party`, extra: `${joinNames(n)} invited you to the Christmas Sticker Party in Crystal, ${dates}.${said} It takes 3 friends together to get in, so your yes helps.`, button: "See the invitation", path: "/party/invite", kind: "party_invited" },
        invites: fresh.map((i) => i.id),
      };
    }
  }
  if (today === addDay(party.invite_on, 2) && !me && going.length) {
    const n = await names(going);
    return { mail: { subject: `${joinNames(n)} ${n.length === 1 ? "is" : "are"} going. Are you?`, extra: `They said yes to the Christmas Sticker Party in Crystal, ${dates}. It takes 3 friends together to get in, so I hope you'll come too.`, button: "See the invitation", path: "/party/invite", kind: "party_nudge" } };
  }
  // Secret Santa is drawn on santa_on (Dec 23), not before (2026-12-20).
  const santaOn = party.santa_on ?? party.wrap_by;
  if (me && !me.santa_emailed_at && going.length >= FRIENDS_NEEDED && today >= santaOn && today < party.starts_on) {
    return { mail: { subject: "Secret Santa names are drawn", extra: `Enough friends said yes, so the Secret Santa swap is on. See who you drew, then pick a sticker to wrap for them and add a short note by ${fmtDate(party.wrap_by)}.`, button: "See who you drew", path: "/party/wrap", kind: "party_santa" }, santa: true };
  }
  // Said yes but not enough friends going yet (2026-12-20): a nudge to invite
  // or remind friends, a few times before and during the party.
  const shortDays = [addDay(party.invite_on, 2), addDay(party.invite_on, 4), party.starts_on, addDay(party.starts_on, 1)];
  if (me && going.length < FRIENDS_NEEDED && shortDays.includes(today)) {
    const need = FRIENDS_NEEDED - going.length;
    const n = await names(going);
    const have = n.length ? ` ${joinNames(n)} said yes, so you're close.` : "";
    const open = today >= party.starts_on;
    return {
      mail: {
        subject: need === 1 ? "One more friend and you're in" : "Two more friends and you're in",
        extra: `${open ? "The Christmas Sticker Party is open" : `You said yes to the Christmas Sticker Party, ${dates}`}. You get in once 2 friends say yes.${have} Remind friends who haven't said yes, or send your Crystal link to someone new.`,
        button: "Invite friends",
        path: "/party/forward",
        kind: "party_short",
      },
    };
  }
  if (me && today === party.starts_on && !checkedInToday) {
    return { mail: { subject: "The party's open", extra: "The Christmas Sticker Party is open today. Check in first, then walk right in. Your friends are already there.", button: "Check in", path: "/", kind: "party_open" } };
  }
  // Day 2 (2026-12-26, Gigi): tell everyone about the top 3 prize and where the board is.
  if (me && today === addDay(party.starts_on, 1) && today < party.ends_on) {
    return { mail: { subject: "The top 3 win a real sticker", extra: "The 3 guests with the most game points when the market closes each get a real sticker in the mail. Tap your points (the ⭐ at the top of the market) to see the Top 3 board.", button: "See the Top 3", path: "/party/b/center", kind: "party_top3" } };
  }
  if (me && today === party.ends_on) {
    const { count } = await SB.from("party_card").select("slot", { count: "exact", head: true }).eq("party_id", party.id).eq("user_id", userId).neq("slot", "prize");
    return { mail: { subject: "Last day of the party", extra: `Today is the last day. Your party card is ${count ?? 0} of 9. Fondue just opened, and points and the card close at midnight, your time.`, button: "Back to the party", path: "/party", kind: "party_last" } };
  }
  return null;
}

const PARTY_SAMPLES: PartyMail[] = [
  { subject: "The top 3 win a real sticker", extra: "The 3 guests with the most game points when the market closes each get a real sticker in the mail. Tap your points (the ⭐ at the top of the market) to see the Top 3 board.", button: "See the Top 3", path: "/party/b/center", kind: "party_top3" },
  { subject: "Come to my Christmas sticker party?", extra: "I'm hosting a Christmas Sticker Party in Crystal, Sat, Dec 26 to Mon, Dec 28. There are games, gifts and a Secret Santa swap. Ana and Sam are already going.", button: "See the invitation", path: "/party/invite", kind: "party_invite" },
  { subject: "Ana wants you at the party", extra: 'Ana invited you to the Christmas Sticker Party in Crystal, Sat, Dec 26 to Mon, Dec 28. Ana says: "Come join me at The Christmas Sticker Party! I\'ll be there!" It takes 3 friends together to get in, so your yes helps.', button: "See the invitation", path: "/party/invite", kind: "party_invited" },
  { subject: "Ana and Sam are going. Are you?", extra: "They said yes to the Christmas Sticker Party in Crystal, Sat, Dec 26 to Mon, Dec 28. It takes 3 friends together to get in, so I hope you'll come too.", button: "See the invitation", path: "/party/invite", kind: "party_nudge" },
  { subject: "One more friend and you're in", extra: "You said yes to the Christmas Sticker Party, Sat, Dec 26 to Mon, Dec 28. You get in once 2 friends say yes. Ana said yes, so you're close. Remind friends who haven't said yes, or send your Crystal link to someone new.", button: "Invite friends", path: "/party/forward", kind: "party_short" },
  { subject: "Secret Santa names are drawn", extra: "Enough friends said yes, so the Secret Santa swap is on. See who you drew, then pick a sticker to wrap for them and add a short note by Sat, Dec 26.", button: "See who you drew", path: "/party/wrap", kind: "party_santa" },
  { subject: "The party's open", extra: "The Christmas Sticker Party is open today. Check in first, then walk right in. Your friends are already there.", button: "Check in", path: "/", kind: "party_open" },
  { subject: "Last day of the party", extra: "Today is the last day. Your party card is 7 of 9. Fondue just opened, and points and the card close at midnight, your time.", button: "Back to the party", path: "/party", kind: "party_last" },
];

// ─── Phone notifications (2026-12-21, migration 045) ────────────────────────
// Anyone whose phone saved a push token gets the same nudge as a phone
// notification instead of an email. Guests with a token get them too.
// Optional secret: EXPO_ACCESS_TOKEN (only if "enhanced push security" is on in expo.dev).
const plain = (t: string) =>
  t.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();

async function pushTokens(userId: string): Promise<string[]> {
  const { data } = await SB.from("push_tokens").select("token").eq("user_id", userId);
  return ((data ?? []) as { token: string }[]).map((r) => r.token);
}

/** Send one notification to each of a person's phones. True if any phone took it. */
async function sendPush(tokens: string[], title: string, body: string | null, path: string, kind: string): Promise<boolean> {
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  const access = Deno.env.get("EXPO_ACCESS_TOKEN");
  if (access) headers.Authorization = `Bearer ${access}`;
  const messages = tokens.map((to) => ({ to, title: plain(title), body: body ? plain(body).slice(0, 178) : undefined, sound: "default", data: { path, kind } }));
  try {
    const r = await fetch("https://exp.host/--/api/v2/push/send", { method: "POST", headers, body: JSON.stringify(messages) });
    if (!r.ok) return false;
    const out = await r.json() as { data?: { status: string; details?: { error?: string } }[] };
    let any = false;
    for (const [i, t] of (out.data ?? []).entries()) {
      if (t.status === "ok") any = true;
      // The app was deleted or notifications turned off: forget that phone.
      else if (t.details?.error === "DeviceNotRegistered") await SB.from("push_tokens").delete().eq("token", tokens[i]);
    }
    return any;
  } catch {
    return false;
  }
}

/** Finished a physical sticker challenge and no address yet (2026-12-21, migration 046):
 *  one phone notification, or an email if no phone is saved. Before 046 runs the
 *  function isn't there and this does nothing. */
async function stickerWinNotices(now: Date) {
  const { data } = await SB.rpc("sticker_wins_to_notify");
  let n = 0;
  for (const w of (data ?? []) as { user_id: string; challenge_id: string; challenge_kind: string; goal: number; reward: string; email: string | null; display_name: string | null; tz: string }[]) {
    const gift = w.reward === "shareable";
    const what = w.challenge_kind === "streak" ? `${w.goal}-day streak` : `${w.goal} check-ins`;
    // Party prize (migration 050): the top 3 scorers win a sticker of their choice.
    const party = w.challenge_id.startsWith("party-");
    const title = party ? "You're a top 3 scorer at the Christmas Market!" : gift ? "You earned a real sticker to share!" : "You earned a real sticker!";
    const line = party
      ? "You win a real sticker. Pick any sticker in your book and tell us where to mail it."
      : `Physical Sticker Challenge complete: ${what}. ${gift ? "Tell us who to mail it to." : "Tell us where to mail it."}`;
    const phones = await pushTokens(w.user_id);
    let ok = phones.length > 0 && await sendPush(phones, title, line, `/mail?c=${w.challenge_id}`, "sticker_won");
    if (!ok && w.email) ok = (await send(w.email, email(w.display_name, title, line, dayIn(now, w.tz), null, gift ? "Choose who gets it" : "Add my address", "sticker_won"))).ok;
    if (ok) {
      await SB.from("challenge_entries").update({ won_notified_at: now.toISOString() }).eq("user_id", w.user_id).eq("challenge_id", w.challenge_id);
      n++;
    }
  }
  return n;
}

/** The Crystal survey (2026-12-28, migration 069). From Dec 31, at the usual
 *  hour, people who haven't answered get one phone notification and one email
 *  (never twice, and never email for guests). It takes the place of that day's
 *  reminder. Before 069 runs the tables are missing and this does nothing. */
const SURVEY_ID = "dec-2026";
const SURVEY_FROM = "2026-12-31";
const SURVEY_TITLE = "Two minutes to help shape Crystal?";
async function surveyNudge(p: { id: string; email: string | null; display_name: string | null }, phones: string[], today: string, unsub: string | null): Promise<{ push: boolean; email: boolean } | null> {
  if (today < SURVEY_FROM) return null;
  const { data: answered, error } = await SB.from("survey_responses").select("user_id").eq("survey_id", SURVEY_ID).eq("user_id", p.id).limit(1);
  if (error || !answered || answered.length) return null;
  const { data: done, error: e2 } = await SB.from("survey_nudges").select("channel").eq("survey_id", SURVEY_ID).eq("user_id", p.id);
  if (e2) return null;
  const had = new Set(((done ?? []) as { channel: string }[]).map((d) => d.channel));
  const out = { push: false, email: false };
  if (!had.has("push") && phones.length && await sendPush(phones, SURVEY_TITLE, "Five quick questions. You'll get a thank-you sticker.", "/", "survey")) {
    await SB.from("survey_nudges").insert({ survey_id: SURVEY_ID, user_id: p.id, channel: "push" });
    out.push = true;
  }
  if (!had.has("email") && p.email) {
    const extra = "I'm Gigi, and I build Crystal. Five quick questions about what's working and what isn't. You'll get a thank-you sticker for answering.";
    const r = await send(p.email, email(p.display_name, SURVEY_TITLE, extra, today, unsub, "Answer the survey", "survey"), unsub ?? undefined);
    if (r.ok) {
      await SB.from("survey_nudges").insert({ survey_id: SURVEY_ID, user_id: p.id, channel: "email" });
      out.email = true;
    }
  }
  return out.push || out.email ? out : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" } });
  const url = new URL(req.url);
  const unsub = url.searchParams.get("unsub");
  if (unsub) {
    await SB.rpc("unsubscribe_reminders", { token: unsub });
    return new Response(`<html><body style="font-family:Georgia,serif;text-align:center;padding:60px;background:#FFF9EE;color:#2E2416"><h2>You won't get reminder emails anymore.</h2><p>You can turn them back on in Crystal any time. 🍇</p></body></html>`, { headers: { "content-type": "text/html; charset=utf-8" } });
  }
  // Admin test (2026-12-16): the app's "Send me test emails" button. Checked by
  // the person's own sign-in, not the cron password.
  if (req.method === "POST") {
    let body: { party_test?: boolean } = {};
    try {
      body = await req.clone().json();
    } catch {
      body = {};
    }
    if (body.party_test) {
      const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      const { data: who } = await SB.auth.getUser(jwt);
      const uid = who?.user?.id;
      const to = who?.user?.email;
      if (!uid || !to) return new Response("no", { status: 401 });
      const { data: prof } = await SB.from("profiles").select("is_admin, display_name").eq("id", uid).maybeSingle();
      if (!prof?.is_admin) return new Response("no", { status: 403 });
      let sent = 0;
      for (const m of PARTY_SAMPLES) {
        const e = partyEmail(prof.display_name, m, null);
        const r = await send(to, { ...e, subject: `[Test] ${e.subject}` });
        if (r.ok) sent++;
      }
      return new Response(JSON.stringify({ sent }), { headers: { "content-type": "application/json", "Access-Control-Allow-Origin": "*" } });
    }
  }
  // The job's password lives in Supabase Vault (migration 016); a CRON_SECRET
  // secret, if set, works too.
  let expected = Deno.env.get("CRON_SECRET");
  if (!expected) {
    const { data } = await SB.rpc("reminder_cron_secret");
    expected = typeof data === "string" ? data : undefined;
  }
  if (!expected || req.headers.get("x-cron-secret") !== expected) return new Response("no", { status: 401 });

  // ?test=you@example.com sends one sample email to that address, using that
  // person's own name and streak when they have an account.
  const test = url.searchParams.get("test");
  if (test) {
    const now = new Date();
    const { data: everyone } = await SB.rpc("reminder_candidates");
    const me = (everyone ?? []).find((p: { email: string }) => p.email?.toLowerCase() === test.toLowerCase());
    const tz = me?.tz || "America/New_York";
    let m = { subject: "Don't lose your 6-day streak.", extra: null as string | null };
    let notesLine: string | null = null;
    if (me) {
      const { data: rows } = await SB.from("daily_checkins").select("occurred_at").eq("user_id", me.id);
      const s = streakOf((rows ?? []).map((r: { occurred_at: string }) => new Date(r.occurred_at)), tz, now, await giftSeedDays(me.id, tz));
      m = pick({ ...s, today: false }) ?? { subject: "Don't forget to check in.", extra: null };
      notesLine = (await unreadNotes(me.id)).line; // shown, not marked as emailed
    }
    const e = email(me?.display_name ?? null, m.subject, [m.extra, notesLine].filter(Boolean).join("<br>") || null, dayIn(now, tz), APP);
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [test], subject: `[Test] ${e.subject}`, html: e.html, text: e.text }),
    });
    return new Response(await r.text(), { status: r.status });
  }

  const now = new Date();
  const mailed = await mailNotices(now);
  const addresses = await adminMailNotices();
  const wins = await stickerWinNotices(now);
  const { data: withEmail, error } = await SB.rpc("reminder_candidates");
  if (error) return new Response(error.message, { status: 500 });
  // Guests with phone notifications on (migration 045). Before 045 runs this errors; skip it then.
  const { data: guests } = await SB.rpc("push_guest_candidates");
  const people = [...(withEmail ?? []), ...((guests ?? []) as object[]).map((g) => ({ ...g, email: null, unsub_token: null }))];
  let pushed = 0;
  let sent = 0;
  const party = await currentParty();
  for (const p of people as { id: string; email: string | null; display_name: string | null; tz: string; reminder_sent_on: string | null; reminder_ignored: number | null; unsub_token: string | null }[]) {
    const tz = p.tz || "America/New_York";
    if (hourIn(now, tz) !== SEND_HOUR) continue;
    const today = dayIn(now, tz);
    if (p.reminder_sent_on === today) continue;

    // The survey goes first on its days, in place of the reminder (2026-12-28).
    const surveyed = await surveyNudge(p, await pushTokens(p.id), today, p.unsub_token ? `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-reminders?unsub=${p.unsub_token}` : null);
    if (surveyed) {
      if (surveyed.push) pushed++;
      if (surveyed.email) sent++;
      await SB.from("profiles").update({ reminder_sent_on: today }).eq("id", p.id);
      continue;
    }

    const { data: rows } = await SB.from("daily_checkins").select("occurred_at").eq("user_id", p.id).gte("occurred_at", new Date(now.getTime() - 400 * 86_400_000).toISOString());
    const times = (rows ?? []).map((r: { occurred_at: string }) => new Date(r.occurred_at));
    const s = streakOf(times, tz, now, await giftSeedDays(p.id, tz));
    const notes = await unreadNotes(p.id);

    // Streak or milestone nudge, only if they haven't checked in today.
    let choice = s.today ? null : pick(s);
    // Ease off after 3 nudges in a row that weren't followed by a check-in (notes still go out).
    let ignored = p.reminder_ignored ?? 0;
    if (choice && p.reminder_sent_on) {
      const checkedThatDay = times.some((t) => dayIn(t, tz) === p.reminder_sent_on);
      ignored = checkedThatDay ? 0 : ignored + 1;
      const daysSince = Math.round((Date.parse(today) - Date.parse(p.reminder_sent_on)) / 86_400_000);
      if (ignored >= 3 && daysSince < 4) choice = null;
    }
    // A party email, when there is one, takes the place of today's reminder.
    const pm = party ? await partyMailFor(party, p.id, today, s.today) : null;
    const phones = await pushTokens(p.id);
    if (pm) {
      const unsub = `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-reminders?unsub=${p.unsub_token}`;
      let r = { ok: false };
      if (phones.length && await sendPush(phones, pm.mail.subject, pm.mail.extra, pm.mail.path, pm.mail.kind)) {
        r = { ok: true };
        pushed++;
      } else if (p.email) r = await send(p.email, partyEmail(p.display_name, pm.mail, unsub), unsub);
      if (r.ok) {
        sent++;
        await SB.from("profiles").update({ reminder_sent_on: today }).eq("id", p.id);
        if (pm.santa) await SB.from("party_guests").update({ santa_emailed_at: new Date().toISOString() }).eq("party_id", party!.id).eq("user_id", p.id);
        if (pm.invites?.length) await SB.from("party_invites").update({ emailed_at: new Date().toISOString() }).in("id", pm.invites);
      }
      continue;
    }
    if (!choice && !notes.line) continue;

    const unsubUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-reminders?unsub=${p.unsub_token}`;
    const msg = choice
      ? email(p.display_name, choice.subject, [choice.extra, notes.line].filter(Boolean).join("<br>") || null, today, unsubUrl, "Check in", choice.kind)
      : email(p.display_name, notes.line!.replace(/ \u{1F48C}$/u, "."), null, today, unsubUrl, "Open your mailbox", "notes");

    let r = { ok: false };
    const pushTitle = choice ? choice.subject : notes.line!;
    const pushBody = choice ? [choice.extra, notes.line].filter(Boolean).join(" ") || null : null;
    if (phones.length && await sendPush(phones, pushTitle, pushBody, notes.line && !choice ? "/friends" : "/", choice ? choice.kind : "notes")) {
      r = { ok: true };
      pushed++;
    } else if (p.email) r = await send(p.email, msg, unsubUrl);
    if (r.ok) {
      sent++;
      await SB.from("profiles").update({ reminder_sent_on: today, reminder_ignored: choice ? ignored : (p.reminder_ignored ?? 0) }).eq("id", p.id);
      if (notes.ids.length) await SB.from("notes").update({ emailed_at: new Date().toISOString() }).in("id", notes.ids);
    }
  }
  return new Response(JSON.stringify({ sent, pushed, mailed, addresses, wins }), { headers: { "content-type": "application/json" } });
});
