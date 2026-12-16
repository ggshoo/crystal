import { supabase } from "@/lib/supabase";

export type FeedbackKind = "feedback" | "question";

/** Submit without exposing the admin email or Resend credentials to the app. */
export async function submitFeedback(
  kind: FeedbackKind,
  message: string,
): Promise<{ ok: boolean; notified: boolean }> {
  const { data, error } = await supabase.functions.invoke("send-feedback", {
    body: { kind, message: message.trim() },
  });

  if (error || !data?.saved) return { ok: false, notified: false };
  return { ok: true, notified: !!data.notified };
}
