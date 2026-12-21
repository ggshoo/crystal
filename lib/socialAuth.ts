import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

import { completeAuthFromUrl } from "@/lib/authLinking";
import { supabase } from "@/lib/supabase";

/**
 * Sign in with Apple and Google (added 2026-12-21).
 *
 * Apple: iPhone only, using the native Apple sheet. The app asks Apple for an
 * identity token and hands it to Supabase (signInWithIdToken). Supabase needs
 * the Apple provider on, with the app's bundle ID in "Client IDs"
 * (com.gigihsu.crystal, plus host.exp.Exponent to test in Expo Go).
 *
 * Google: a Google sign-in page in a browser sheet (phone) or the same tab
 * (web), through Supabase's OAuth flow. On the phone the page sends the user
 * back to crystal://auth-callback (or exp://... in Expo Go), and we set the
 * session from the tokens in that URL.
 *
 * Both create the account the first time.
 *
 * Guests (2026-12-21): a guest who uses Apple or Google keeps their entries.
 * We link the Apple or Google identity to the guest's own account
 * (linkIdentity), so the user_id stays the same and the account stops being
 * a guest. If that Apple or Google account (or its email) already has a
 * Crystal account, we sign into that one instead and the guest's entries stay
 * behind, the same rule as email. Linking needs Supabase → Authentication →
 * Sign In / Providers → "Allow manual linking" on. While it's off, guests
 * fall back to a plain sign-in (a new account).
 *
 * Returns an error message to show, or null when signed in (or the person
 * closed the sheet, which isn't an error).
 */

WebBrowser.maybeCompleteAuthSession();

export async function appleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== "ios") return false;
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

/** Linking failed because the identity or its email already has an account,
 *  or linking is turned off. Either way, a normal sign-in is the next step. */
function shouldSignInInstead(err: { message?: string; code?: string } | string): boolean {
  const message = typeof err === "string" ? err : err.message ?? "";
  const code = typeof err === "string" ? "" : err.code ?? "";
  return (
    ["identity_already_exists", "email_exists", "manual_linking_disabled"].includes(code) ||
    /already (been )?(linked|registered)|already exists|manual linking/i.test(message)
  );
}

function isGuestSession(user: { is_anonymous?: boolean; email?: string } | null | undefined) {
  return !!user && (!!user.is_anonymous || !user.email);
}

async function currentlyGuest(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return isGuestSession(data.session?.user);
}

/** Web only: set before the Google page when linking a guest, read on return. */
const GOOGLE_LINK_KEY = "crystal.linkingGoogle";

// The address the page opened with, read before Supabase handles it. When a
// guest's Google link fails, Google's page sends the person back here with
// the error in the address.
const LANDING_URL =
  Platform.OS === "web" && typeof window !== "undefined" ? window.location.href : "";

export type GoogleLinkFailure = { note: string; taken: boolean };
let googleLinkFailure: GoogleLinkFailure | null | undefined;

/**
 * Web: the note to show if this page load is the return from a guest's
 * Google link that didn't work, else null. Safe to call more than once;
 * takeGoogleLinkFailure clears it.
 */
export function pendingGoogleLinkFailure(): GoogleLinkFailure | null {
  if (googleLinkFailure !== undefined) return googleLinkFailure;
  googleLinkFailure = null;
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  let marked = false;
  try {
    marked = window.sessionStorage.getItem(GOOGLE_LINK_KEY) === "1";
    window.sessionStorage.removeItem(GOOGLE_LINK_KEY);
  } catch {
    return null;
  }
  if (!marked) return null;
  const hash = LANDING_URL.includes("#") ? LANDING_URL.split("#")[1] : "";
  const query = LANDING_URL.includes("?") ? LANDING_URL.split("?")[1].split("#")[0] : "";
  const params = new URLSearchParams([query, hash].filter(Boolean).join("&"));
  const description = params.get("error_description")?.replace(/\+/g, " ");
  const code = params.get("error_code") ?? "";
  if (!description && !code) return null;
  const taken = shouldSignInInstead({ message: description ?? "", code });
  googleLinkFailure = {
    taken,
    note: taken
      ? "That Google account already has a Crystal account. Tap Continue with Google again to open it. Check-ins from this browser stay with the guest account, so use a new email instead if you'd rather keep them."
      : description || "Google didn't finish. Please try again.",
  };
  return googleLinkFailure;
}

export function takeGoogleLinkFailure(): GoogleLinkFailure | null {
  const note = pendingGoogleLinkFailure();
  googleLinkFailure = null;
  return note;
}

export async function signInWithApple(): Promise<string | null> {
  try {
    // Apple gets the hashed nonce; Supabase gets the raw one and checks they match.
    const rawNonce = Crypto.randomUUID();
    const hashedNonce = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      rawNonce
    );
    const cred = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    if (!cred.identityToken) return "Apple didn't send a sign-in token. Please try again.";

    const creds = { provider: "apple" as const, token: cred.identityToken, nonce: rawNonce };
    let linked = false;
    if (await currentlyGuest()) {
      const { error: linkError } = await supabase.auth.linkIdentity(creds);
      if (!linkError) linked = true;
      else if (!shouldSignInInstead(linkError)) return linkError.message;
    }
    if (linked) {
      // Pick up the account's new email and is_anonymous = false.
      await supabase.auth.refreshSession();
    } else {
      const { error } = await supabase.auth.signInWithIdToken(creds);
      if (error) return error.message;
    }

    // Apple only shares the name the very first time. Keep it on the account.
    const name = [cred.fullName?.givenName, cred.fullName?.familyName]
      .filter(Boolean)
      .join(" ");
    if (name) await supabase.auth.updateUser({ data: { full_name: name } });
    return null;
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "ERR_REQUEST_CANCELED") return null;
    return e instanceof Error ? e.message : String(e);
  }
}

export async function signInWithGoogle(opts: { forceSignIn?: boolean } = {}): Promise<string | null> {
  const guest = !opts.forceSignIn && (await currentlyGuest());

  if (guest && Platform.OS === "web") {
    // Comes back to the home page. If it failed, the layout sends the person
    // to /sign-in with a note (see takeGoogleLinkFailure).
    try {
      window.sessionStorage.setItem(GOOGLE_LINK_KEY, "1");
    } catch {
      // Private mode: the fallback message just won't show.
    }
    const { error } = await supabase.auth.linkIdentity({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (!error) return null;
    try {
      window.sessionStorage.removeItem(GOOGLE_LINK_KEY);
    } catch {
      // ignore
    }
    if (!shouldSignInInstead(error)) return error.message;
  }

  if (guest && Platform.OS !== "web") {
    const redirectTo = Linking.createURL("auth-callback");
    const { data, error } = await supabase.auth.linkIdentity({
      provider: "google",
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error && !shouldSignInInstead(error)) return error.message;
    if (!error && data?.url) {
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== "success") return null;
      const linkError = await completeAuthFromUrl(result.url);
      if (!linkError) return null;
      if (!shouldSignInInstead(linkError)) return linkError;
      // That Google account already has a Crystal account: open it instead.
    }
  }

  if (Platform.OS === "web") {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    return error?.message ?? null;
  }

  const redirectTo = Linking.createURL("auth-callback");
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data?.url) return error?.message ?? "Google sign-in didn't start.";

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") return null;
  return completeAuthFromUrl(result.url);
}
