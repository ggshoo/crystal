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
const FROM = Deno.env.get("REMINDER_FROM") ?? "Crystal <hello@crystal.gigihsu.com>";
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
function streakOf(times: Date[], tz: string, now: Date) {
  const earliestHour = new Map<string, number>();
  for (const t of times) {
    const d = dayIn(t, tz);
    const h = hourIn(t, tz);
    if (!earliestHour.has(d) || h < earliestHour.get(d)!) earliestHour.set(d, h);
  }
  const today = dayIn(now, tz);
  const days = [...earliestHour.keys()].sort();
  if (!days.length) return { streak: 0, seeds: 0, total: 0, today: false };
  let run = 0, inRow = 0, seeds = 0, i = 0, lastRain = -99;
  for (let d = days[0]; d <= today; d = addDay(d, 1), i++) {
    if (earliestHour.has(d)) {
      run++; inRow++;
      if (inRow % 7 === 0) seeds = Math.min(2, seeds + 1);
      continue;
    }
    if (d === today || run === 0) continue;
    const nextH = earliestHour.get(addDay(d, 1));
    if (i - lastRain >= 7 && nextH != null && nextH < 12) { lastRain = i; continue; }
    if (seeds > 0) { seeds--; continue; }
    run = 0; inRow = 0;
  }
  return { streak: run, seeds, total: days.length, today: earliestHour.has(today) };
}

function email(name: string | null, subject: string, line: string, unsub: string) {
  const hi = name ? `Hi ${name},` : "Hi,";
  const html = `<div style="font-family:Georgia,serif;max-width:460px;margin:0 auto;padding:24px;color:#2E2416;background:#FFF9EE;border-radius:18px">
<p style="font-size:17px;margin:0 0 10px">${hi}</p>
<p style="font-size:17px;line-height:1.5;margin:0 0 20px">${line}</p>
<p style="margin:0 0 24px"><a href="${APP}" style="display:inline-block;background:#8E5CB8;color:#fff;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-weight:700;padding:12px 22px;border-radius:22px">Check in</a></p>
<p style="font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#8A7A66;margin:0">Crystal 🍇 · <a href="${unsub}" style="color:#8A7A66">Stop these emails</a></p></div>`;
  return { subject, html, text: `${hi}\n\n${line}\n\nCheck in: ${APP}\n\nStop these emails: ${unsub}` };
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const unsub = url.searchParams.get("unsub");
  if (unsub) {
    await SB.rpc("unsubscribe_reminders", { token: unsub });
    return new Response(`<html><body style="font-family:Georgia,serif;text-align:center;padding:60px;background:#FFF9EE;color:#2E2416"><h2>You won't get reminder emails anymore.</h2><p>You can turn them back on in Crystal any time. 🍇</p></body></html>`, { headers: { "content-type": "text/html; charset=utf-8" } });
  }
  // The job's password lives in Supabase Vault (migration 016); a CRON_SECRET
  // secret, if set, works too.
  let expected = Deno.env.get("CRON_SECRET");
  if (!expected) {
    const { data } = await SB.rpc("reminder_cron_secret");
    expected = typeof data === "string" ? data : undefined;
  }
  if (!expected || req.headers.get("x-cron-secret") !== expected) return new Response("no", { status: 401 });

  // ?test=you@example.com sends one sample email to that address, to check setup.
  const test = url.searchParams.get("test");
  if (test) {
    const m = email("there", "Your 6-day streak is waiting 🌱", "A minute for yourself this afternoon keeps your 6-day streak growing. If today gets away from you, a saved seed 🌱 has you covered.", APP);
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [test], subject: `[Test] ${m.subject}`, html: m.html, text: m.text }),
    });
    return new Response(await r.text(), { status: r.status });
  }

  const now = new Date();
  const { data: people, error } = await SB.rpc("reminder_candidates");
  if (error) return new Response(error.message, { status: 500 });
  let sent = 0;
  for (const p of people ?? []) {
    const tz = p.tz || "America/New_York";
    if (hourIn(now, tz) !== SEND_HOUR) continue;
    const today = dayIn(now, tz);
    if (p.reminder_sent_on === today) continue;

    const { data: rows } = await SB.from("daily_checkins").select("occurred_at").eq("user_id", p.id).gte("occurred_at", new Date(now.getTime() - 400 * 86_400_000).toISOString());
    const times = (rows ?? []).map((r: { occurred_at: string }) => new Date(r.occurred_at));
    const s = streakOf(times, tz, now);
    if (s.today) continue;

    // Ease off after 3 reminders in a row that weren't followed by a check-in.
    let ignored = p.reminder_ignored ?? 0;
    if (p.reminder_sent_on) {
      const checkedThatDay = times.some((t) => dayIn(t, tz) === p.reminder_sent_on);
      ignored = checkedThatDay ? 0 : ignored + 1;
      const daysSince = Math.round((Date.parse(today) - Date.parse(p.reminder_sent_on)) / 86_400_000);
      if (ignored >= 3 && daysSince < 4) continue;
    }

    const ms = STREAK_MS[s.streak + 1] ?? TOTAL_MS[s.total + 1];
    let msg: ReturnType<typeof email> | null = null;
    const unsubUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-reminders?unsub=${p.unsub_token}`;
    if (ms) {
      msg = email(p.display_name, `One check-in from your ${ms} sticker ✨`, `Check in today and your <b>${ms}</b> sticker is yours. It takes about a minute.`, unsubUrl);
    } else if (s.streak >= 2) {
      const seedLine = s.seeds ? " If today gets away from you, a saved seed 🌱 has you covered." : "";
      msg = email(p.display_name, `Your ${s.streak}-day streak is waiting 🌱`, `A minute for yourself this afternoon keeps your ${s.streak}-day streak growing.${seedLine}`, unsubUrl);
    }
    if (!msg) continue;

    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [p.email], subject: msg.subject, html: msg.html, text: msg.text, headers: { "List-Unsubscribe": `<${unsubUrl}>` } }),
    });
    if (r.ok) {
      sent++;
      await SB.from("profiles").update({ reminder_sent_on: today, reminder_ignored: ignored }).eq("id", p.id);
    }
  }
  return new Response(JSON.stringify({ sent }), { headers: { "content-type": "application/json" } });
});
