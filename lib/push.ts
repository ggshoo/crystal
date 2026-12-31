import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { ensurePermission, hasPermission, remindersSupported } from "@/lib/notifications";
import { supabase } from "@/lib/supabase";

/**
 * Phone notifications from the server (2026-12-21, migration 045).
 *
 * The phone gets an Expo push token and saves it with `save_push_token`. The
 * hourly send-reminders job then sends streak nudges, friend notes and party
 * news as phone notifications instead of emails. See docs/3-features/NOTIFICATIONS.md.
 *
 * Needs the EAS project id (written to app.json by `eas init`). Without it,
 * or on the web or a simulator, this quietly does nothing.
 */

const ASKED_KEY = "crystal.pushAsked";
let savedToken: string | null = null;

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? undefined;
}

/**
 * Save this phone's token for the signed-in person. With `ask`, shows the
 * phone's permission prompt if it hasn't been answered yet; without it, only
 * saves when notifications are already allowed.
 */
export async function registerPush({ ask }: { ask: boolean }): Promise<boolean> {
  if (!remindersSupported || !Device.isDevice) return false;
  const allowed = ask ? await ensurePermission() : await hasPermission();
  if (!allowed) return false;
  const id = projectId();
  if (!id) return false;
  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
    const { error } = await supabase.rpc("save_push_token", { p_token: token, p_platform: Platform.OS });
    if (error) return false;
    savedToken = token;
    return true;
  } catch {
    return false;
  }
}

/** Ask once per person (after their first check-in). Later calls only refresh the token. */
export async function askForPushOnce(userId: string): Promise<"asked_yes" | "saved" | "no"> {
  if (!remindersSupported) return "no";
  const key = `${ASKED_KEY}.${userId}`;
  const asked = await AsyncStorage.getItem(key).catch(() => null);
  if (!asked) await AsyncStorage.setItem(key, "1").catch(() => undefined);
  const ok = await registerPush({ ask: !asked });
  if (!ok) return "no";
  return asked ? "saved" : "asked_yes";
}

/** Stop sending to this phone (call before signing out). */
export async function forgetPush(): Promise<void> {
  if (!savedToken) return;
  await supabase.rpc("forget_push_token", { p_token: savedToken });
  savedToken = null;
}

/**
 * Open the screen a notification points to when it's tapped, including the
 * tap that launched the app. Returns a function that stops listening.
 */
export function listenForPushTaps(open: (path: string, kind: string) => void): () => void {
  if (!remindersSupported) return () => undefined;
  const handle = (r: Notifications.NotificationResponse | null) => {
    const data = r?.notification.request.content.data as { path?: unknown; kind?: unknown } | undefined;
    if (typeof data?.path === "string" && data.path.startsWith("/")) {
      open(data.path, typeof data.kind === "string" ? data.kind : "push");
    }
  };
  void Notifications.getLastNotificationResponseAsync().then(handle).catch(() => undefined);
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
