import * as Clipboard from "expo-clipboard";
import { Platform, Share } from "react-native";

import { inviteLink } from "@/lib/social";

/**
 * Crystal — share an invite link (2026-12-20). On phones this opens the share
 * sheet (Messages, Mail, WhatsApp, and so on). On the web it uses the browser's
 * share sheet when there is one (phones, Safari) and copies the text otherwise.
 */
export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

export function appInviteText(me: string, party?: { name: string; dates: string } | null): string {
  const link = inviteLink(me);
  if (party) {
    return `Come to ${party.name} with me on Crystal, ${party.dates}! It's a little app where we check in on how we feel each day. Open this link to be friends, then say yes to the party: ${link}`;
  }
  return `I'm using Crystal, a little app for checking in on how you feel each day. Be my friend on it: ${link}`;
}

export async function shareInvite(me: string, party?: { name: string; dates: string } | null): Promise<ShareResult> {
  const message = appInviteText(me, party);
  try {
    if (Platform.OS === "web") {
      const nav = typeof navigator !== "undefined" ? (navigator as Navigator & { share?: (d: { text?: string; url?: string; title?: string }) => Promise<void> }) : null;
      if (nav?.share) {
        try {
          await nav.share({ title: "Crystal", text: message });
          return "shared";
        } catch (e) {
          if ((e as { name?: string })?.name === "AbortError") return "cancelled";
        }
      }
      await Clipboard.setStringAsync(message);
      return "copied";
    }
    const r = await Share.share({ message, title: "Crystal" });
    return r.action === Share.dismissedAction ? "cancelled" : "shared";
  } catch {
    return "failed";
  }
}
