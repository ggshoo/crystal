// Crystal feedback endpoint (2026-12-16).
//
// The app calls this function with the current Supabase session. The function
// authenticates that session, stores the message, and emails the admin. The
// service-role key stays inside Supabase; it is never bundled into the app.
//
// Secrets: RESEND_API_KEY, optional FEEDBACK_FROM, optional FEEDBACK_ADMIN_EMAIL.
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const FROM =
  Deno.env.get("FEEDBACK_FROM") ?? "Crystal <hello@crystal.gigihsu.com>";
const ADMIN = Deno.env.get("FEEDBACK_ADMIN_EMAIL") ?? "zhsu@uci.edu";
const APP = Deno.env.get("APP_URL") ?? "https://crystal.gigihsu.com";

const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

const esc = (value: string) =>
  value.replace(
    /[&<>\"]/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
      })[character]!,
  );

// The website calls this from the browser, so it needs CORS (2026-12-19).
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...CORS },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (request.method !== "POST")
    return json({ error: "method_not_allowed" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer "))
    return json({ error: "sign_in_required" }, 401);

  const token = authorization.slice("Bearer ".length);
  const { data: auth, error: authError } =
    await adminClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "sign_in_required" }, 401);

  let body: { kind?: unknown; message?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const kind =
    body.kind === "question"
      ? "question"
      : body.kind === "feedback"
        ? "feedback"
        : null;
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!kind || message.length < 1 || message.length > 4000) {
    return json({ error: "invalid_feedback" }, 400);
  }

  // Keep an accidental repeated tap or abusive client from turning this into
  // an email flood. The inbox still accepts normal feedback from guests and
  // account holders alike.
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count: recentCount } = await adminClient
    .from("feedback_submissions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", auth.user.id)
    .gte("created_at", since);
  if ((recentCount ?? 0) >= 5) return json({ error: "rate_limited" }, 429);

  const { data: saved, error: saveError } = await adminClient
    .from("feedback_submissions")
    .insert({ user_id: auth.user.id, kind, message })
    .select("id, created_at")
    .single();

  if (saveError || !saved) {
    console.error("[feedback] could not save submission", saveError?.message);
    return json({ error: "could_not_save" }, 500);
  }

  // Keep the submission saved even if the email provider is temporarily down.
  // The admin can recover it from Supabase, and the user still gets a clear
  // response that their message reached Crystal.
  if (!RESEND_API_KEY) {
    console.error("[feedback] RESEND_API_KEY is not configured");
    return json({ saved: true, notified: false, id: saved.id }, 202);
  }

  const sender = auth.user.email ?? "anonymous session";
  const subject =
    kind === "question"
      ? "New question from Crystal"
      : "New feedback from Crystal";
  const emailText = [
    subject,
    "",
    message,
    "",
    `From: ${sender}`,
    `User ID: ${auth.user.id}`,
    `Submitted: ${saved.created_at}`,
    `Open Crystal: ${APP}`,
  ].join("\n");
  const emailHtml = `<div style="font-family:Arial,sans-serif;max-width:620px;color:#2E2416">
<h2>${esc(subject)}</h2>
<p style="white-space:pre-wrap;line-height:1.55">${esc(message)}</p>
<hr>
<p style="color:#6B5B44;font-size:13px">From: ${esc(sender)}<br>User ID: ${esc(auth.user.id)}<br>Submitted: ${esc(String(saved.created_at))}</p>
<p><a href="${esc(APP)}">Open Crystal</a></p>
</div>`;

  const emailResponse = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM,
      to: [ADMIN],
      subject,
      text: emailText,
      html: emailHtml,
      ...(auth.user.email ? { reply_to: auth.user.email } : {}),
    }),
  });

  if (!emailResponse.ok) {
    console.error(
      "[feedback] saved but admin email failed",
      await emailResponse.text(),
    );
    return json({ saved: true, notified: false, id: saved.id }, 202);
  }

  return json({ saved: true, notified: true, id: saved.id });
});
