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
 * Both create the account the first time. A guest who uses one of these
 * starts a new account, and the guest's entries stay behind on the old one
 * (same rule as signing into an email that already has an account).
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

    const { error } = await supabase.auth.signInWithIdToken({
      provider: "apple",
      token: cred.identityToken,
      nonce: rawNonce,
    });
    if (error) return error.message;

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

export async function signInWithGoogle(): Promise<string | null> {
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
