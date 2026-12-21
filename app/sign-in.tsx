import * as AppleAuthentication from "expo-apple-authentication";
import { isAdmin } from "@/lib/party";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import { ChunkyButton } from "@/components/ChunkyButton";
import { FadeIn } from "@/components/FadeIn";
import { Scene } from "@/components/Scene";
import { Popup, PopupText } from "@/components/StickerPopup";
import { trackReminderToggle } from "@/lib/analytics";
import { emailRedirectUrl } from "@/lib/authLinking";
import { TAGLINE } from "@/lib/copy";
import { currentScene } from "@/lib/scene";
import { appleSignInAvailable, signInWithApple, signInWithGoogle, takeGoogleLinkFailure } from "@/lib/socialAuth";
import { supabase } from "@/lib/supabase";
import { isSignedIn, SIGNED_IN_BEFORE, useAuthStore } from "@/store/useAuthStore";

/**
 * Sign-in screen. Crystal requires an account, so the root layout sends
 * every signed-out visitor here.
 *
 * Ways in (2026-12-21): Sign in with Apple (iPhone), Google, email and
 * password, or an emailed code. Accounts made with a code have no password;
 * once signed in, the person can set one on this screen. "Email me a code"
 * also works as "forgot password". See lib/socialAuth.ts for Apple and Google.
 *
 * Guests (2026-12-21): the screen starts on "Save my account". Email,
 * Apple and Google all keep the guest's entries on the same user_id.
 * components/SaveAccountCard.tsx sends guests here from home and the done
 * screen.
 *
 * New account with a password: signUp. With "Confirm email" on in Supabase,
 * that emails a code (the "Confirm signup" template shows {{ .Token }}) and
 * the code step finishes it with verifyOtp type "signup".
 *
 * A small "or try it without an account" link under the button starts a
 * guest (anonymous) session; it's deliberately the quieter option.
 *
 * One email box for everyone. Supabase emails a one-time code, no password.
 * The emails carry the code only, no link (decided 2026-11-27): the link and
 * code share one token, and email link scanners (Outlook Safe Links etc.)
 * were "clicking" the link on arrival, which used up the code.
 *
 *   - New or returning person: signInWithOtp. Creates the account if the
 *     email is new, otherwise signs into the existing one with its history.
 *   - Device with an old guest (anonymous) session: first try to attach the
 *     email to the guest account (updateUser), which keeps its entries under
 *     the same user_id. If that email already has an account, fall back to a
 *     normal sign-in; the guest's entries stay behind (decided 2026-11-27).
 *
 * The code works on any device. app/auth-callback.tsx and the link handling
 * in lib/authLinking.ts stay in place in case a link is added back later.
 *
 * Supabase setup: the "Magic Link", "Confirm signup" and "Change Email
 * Address" email templates show {{ .Token }} and no {{ .ConfirmationURL }}.
 */

type Step = "email" | "code";
/** Which Supabase OTP type the emailed code belongs to. */
type CodeKind = "email" | "email_change" | "signup";
type Mode = "signin" | "signup";
const MIN_PASSWORD = 8;

function looksLikeTakenEmail(message: string, code?: string): boolean {
  return (
    code === "email_exists" ||
    /already (been )?registered|already exists/i.test(message)
  );
}

export default function SignIn() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const deleteAccount = useAuthStore((s) => s.deleteAccount);
  const [deleting, setDeleting] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const confirmDelete = async () => {
    if (deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError(null);
    const ok = await deleteAccount();
    setDeleteBusy(false);
    if (ok) {
      setDeleting(false);
      router.replace("/");
    } else setDeleteError("That didn't work. Please try again.");
  };
  // Reminder emails setting (2026-12-15). null until loaded (or if the
  // database hasn't been updated for it yet, in which case it stays hidden).
  const [emailOn, setEmailOn] = useState<boolean | null>(null);
  const meId = useAuthStore((s) => s.user?.id);
  useEffect(() => {
    if (!meId) return;
    void supabase
      .from("profiles")
      .select("email_reminders")
      .eq("id", meId)
      .single()
      .then(({ data, error }) => {
        if (!error && data) setEmailOn(!!(data as { email_reminders: boolean }).email_reminders);
      });
  }, [meId]);
  const toggleEmail = () => {
    if (!meId || emailOn === null) return;
    const next = !emailOn;
    setEmailOn(next);
    trackReminderToggle({ channel: "email", on: next });
    void supabase.from("profiles").update({ email_reminders: next }).eq("id", meId);
  };
  const scene = currentScene();
  const deleteLink = (
    <Pressable onPress={() => setDeleting(true)} accessibilityRole="button" className="mt-6 px-3 py-2 hover:opacity-70">
      <Text className="font-body text-xs font-semibold underline" style={{ color: scene.subInk, opacity: 0.75 }}>
        Delete my account
      </Text>
    </Pressable>
  );
  const privacyLink = (
    <Pressable onPress={() => router.push("/privacy")} accessibilityRole="link" className="mt-2 px-3 py-2 hover:opacity-70">
      <Text className="font-body text-xs font-semibold underline" style={{ color: scene.subInk, opacity: 0.75 }}>
        Privacy
      </Text>
    </Pressable>
  );

  const [step, setStep] = useState<Step>("email");
  const [codeKind, setCodeKind] = useState<CodeKind>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  // New people and guests start on making an account.
  const [mode, setMode] = useState<Mode>("signup");
  // Someone who has signed in on this device before starts on "Sign in" (2026-12-21).
  useEffect(() => {
    if (useAuthStore.getState().user?.is_anonymous) return;
    void AsyncStorage.getItem(SIGNED_IN_BEFORE)
      .then((v) => v && setMode("signin"))
      .catch(() => undefined);
  }, []);
  const [password, setPassword] = useState("");
  const [appleOk, setAppleOk] = useState(false);
  useEffect(() => {
    void appleSignInAvailable().then(setAppleOk);
  }, []);
  // Signed-in: set or change the account's password.
  const [pwOpen, setPwOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  // True when the password box opened by itself right after a code sign-in.
  const [pwPrompted, setPwPrompted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signedIn = isSignedIn(user);
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    if (signedIn) void isAdmin().then(setAdmin);
  }, [signedIn]);
  // Using crystal without an account (anonymous session on this device).
  const isGuest = !!user && !signedIn;

  // The link in the email can sign this device in while the code step is
  // open (web tab, or the app via auth-callback). Move on when it does.
  useEffect(() => {
    if (signedIn && step === "code") router.replace("/");
  }, [signedIn, step, router]);

  const trimmedEmail = email.trim().toLowerCase();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
  const validCode = /^\d{6,10}$/.test(code.trim());
  const validPassword = password.length >= MIN_PASSWORD;
  // Most accounts (everyone before Dec 21) have no password. On "Sign in"
  // with the password box empty, the main button emails a code instead.
  const codeInstead = mode === "signin" && password.length === 0;

  const friendlyAuthError = (message: string) =>
    /invalid login credentials/i.test(message)
      ? "That email and password don't match. If you've always used a code, clear the password box and tap \"Email me a code\"."
      : /email not confirmed/i.test(message)
        ? "Please confirm your email first. Tap \"Email me a code\" to get a new one."
        : message;

  const signInWithPasswordNow = async () => {
    if (!validEmail || !validPassword || busy) return;
    setBusy(true);
    setError(null);
    const { error: pwError } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    });
    setBusy(false);
    if (pwError) {
      setError(friendlyAuthError(pwError.message));
      return;
    }
    router.replace("/");
  };

  const createAccount = async () => {
    if (!validEmail || !validPassword || busy) return;
    setBusy(true);
    setError(null);
    const redirect = emailRedirectUrl();

    // Guest on this device: add the email and password to the guest account
    // so its entries stay (same user_id).
    if (user?.is_anonymous) {
      const { error: upgradeError } = await supabase.auth.updateUser(
        { email: trimmedEmail, password, data: { has_password: true } },
        { emailRedirectTo: redirect }
      );
      setBusy(false);
      if (upgradeError) {
        setError(
          looksLikeTakenEmail(upgradeError.message, upgradeError.code)
            ? "That email already has an account. Sign in instead."
            : upgradeError.message
        );
        return;
      }
      setCodeKind("email_change");
      setStep("code");
      return;
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: { emailRedirectTo: redirect, data: { has_password: true } },
    });
    setBusy(false);
    if (signUpError) {
      setError(
        looksLikeTakenEmail(signUpError.message, signUpError.code)
          ? "That email already has an account. Sign in instead."
          : signUpError.message
      );
      return;
    }
    // Supabase hides taken emails by returning a user with no identities.
    if (data.user && data.user.identities?.length === 0) {
      setError("That email already has an account. Sign in instead.");
      setMode("signin");
      return;
    }
    if (data.session) {
      router.replace("/");
      return;
    }
    setCodeKind("signup");
    setStep("code");
  };

  // Web: back from a guest's Google link that didn't work (lib/socialAuth.ts).
  // If that Google account already has a Crystal account, the next tap opens it.
  const [googleSignInInstead, setGoogleSignInInstead] = useState(false);
  useEffect(() => {
    const failure = takeGoogleLinkFailure();
    if (!failure) return;
    setError(failure.note);
    setGoogleSignInInstead(failure.taken);
  }, []);

  const social = async (which: "apple" | "google") => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const err =
      which === "apple"
        ? await signInWithApple()
        : await signInWithGoogle({ forceSignIn: googleSignInInstead });
    setBusy(false);
    if (err) setError(err);
  };

  const savePassword = async () => {
    if (newPassword.length < MIN_PASSWORD || busy) return;
    setBusy(true);
    setPwMsg(null);
    const { error: pwError } = await supabase.auth.updateUser({
      password: newPassword,
      data: { has_password: true },
    });
    setBusy(false);
    if (pwError) {
      setPwMsg(pwError.message);
      return;
    }
    setNewPassword("");
    setPwOpen(false);
    setPwMsg("Password saved. You can sign in with it next time.");
    if (pwPrompted) router.replace("/");
  };

  const resendCode = async () => {
    if (codeKind !== "signup") return sendCode();
    if (busy) return;
    setBusy(true);
    setError(null);
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: trimmedEmail,
      options: { emailRedirectTo: emailRedirectUrl() },
    });
    setBusy(false);
    if (resendError) setError(resendError.message);
  };

  const sendCode = async () => {
    if (!validEmail || busy) return;
    setBusy(true);
    setError(null);
    const redirect = emailRedirectUrl();

    // Old guest session on this device: try to keep its entries.
    if (user?.is_anonymous) {
      const { error: upgradeError } = await supabase.auth.updateUser(
        { email: trimmedEmail },
        { emailRedirectTo: redirect }
      );
      if (!upgradeError) {
        setCodeKind("email_change");
        setStep("code");
        setBusy(false);
        return;
      }
      if (!looksLikeTakenEmail(upgradeError.message, upgradeError.code)) {
        setError(upgradeError.message);
        setBusy(false);
        return;
      }
      // Email already has an account: sign into that one instead.
    }

    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: trimmedEmail,
      options: { shouldCreateUser: true, emailRedirectTo: redirect },
    });
    if (otpError) {
      setError(otpError.message);
      setBusy(false);
      return;
    }
    setCodeKind("email");
    setStep("code");
    setBusy(false);
  };

  const verifyCode = async () => {
    if (!validCode || busy) return;
    setBusy(true);
    setError(null);
    const { data: verified, error: verifyError } = await supabase.auth.verifyOtp({
      email: trimmedEmail,
      token: code.trim(),
      type: codeKind,
    });
    setBusy(false);
    if (verifyError) {
      setError(
        /expired|invalid/i.test(verifyError.message)
          ? "That code didn't work. Check it, or send a new one."
          : verifyError.message
      );
      return;
    }
    // Signed in with a code and no password yet: offer one right here, so
    // next time is email + password (or the phone's saved password).
    if (codeKind === "email" && !verified.user?.user_metadata?.has_password) {
      setStep("email");
      setCode("");
      setPwOpen(true);
      setPwPrompted(true);
      setPwMsg(null);
      return;
    }
    router.replace("/");
  };

  // Quiet second option: start a guest session on this device. Entries carry
  // over if they add an email later (same user_id via updateUser).
  const tryAsGuest = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const { error: guestError } = await supabase.auth.signInAnonymously();
    setBusy(false);
    if (guestError) {
      setError(guestError.message);
      return;
    }
    router.replace("/");
  };

  const startOver = () => {
    setStep("email");
    setCode("");
    setPassword("");
    setError(null);
  };

  const inputStyle = {
    backgroundColor: "#FFFDF6",
    borderWidth: 2,
    borderColor: "#E4D6BC",
    shadowColor: "#2E2416",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
  };

  const errorLine = error && (
    <FadeIn delay={0} duration={400}>
      <Text
        className="mt-4 max-w-sm text-center font-body text-xs font-semibold"
        style={{ color: scene.subInk }}
      >
        {error}
      </Text>
    </FadeIn>
  );

  return (
    <Scene edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        {(signedIn || isGuest) && (
          <View className="px-6 pt-6">
            <Pressable
              onPress={() => router.replace("/")}
              className="px-2 py-2 web:transition-all web:duration-300 hover:opacity-70"
            >
              <Text
                className="font-body text-sm font-bold"
                style={{ color: scene.subInk }}
              >
                ← Home
              </Text>
            </Pressable>
          </View>
        )}

        {/* Scrolls on small phones, where everything doesn't fit (2026-12-21). */}
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, paddingVertical: 12 }}
        >
          {signedIn ? (
            <>
              <FadeIn delay={0} duration={650}>
                <Text
                  className="mb-3 text-center font-display text-4xl font-medium tracking-tight"
                  style={{ color: scene.ink }}
                >
                  You're signed in.
                </Text>
              </FadeIn>
              <FadeIn delay={250} duration={650}>
                <Text
                  className="mb-12 max-w-sm text-center font-body text-base font-semibold leading-relaxed"
                  style={{ color: scene.subInk }}
                >
                  Your reflections are saved to{" "}
                  <Text className="font-display font-extrabold" style={{ color: scene.ink }}>
                    {user?.email}
                  </Text>
                  . Sign in with the same email on any device and they'll be
                  there.
                </Text>
              </FadeIn>
              {/* Admins only (2026-12-16): launch and test the party. */}
              {admin && (
                <FadeIn delay={300} duration={500}>
                  <Pressable onPress={() => router.push("/admin")} className="mb-3 w-full max-w-sm flex-row items-center rounded-2xl px-4 py-3" style={{ backgroundColor: "#2B2A5E", gap: 12 }}>
                    <Text className="flex-1 font-body text-sm font-bold" style={{ color: "#fff" }}>
                      Admin: Sticker Party
                    </Text>
                    <Text className="font-body text-sm font-extrabold" style={{ color: "#FFD86B" }}>
                      Open →
                    </Text>
                  </Pressable>
                </FadeIn>
              )}
              {/* Email reminders (2026-12-15): only when a streak would end or a
                  milestone is one check-in away, in the afternoon. */}
              {emailOn !== null && (
                <FadeIn delay={380} duration={500}>
                  <Pressable
                    onPress={toggleEmail}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: emailOn }}
                    className="mb-8 w-full max-w-sm flex-row items-center rounded-2xl px-4 py-3"
                    style={{ backgroundColor: "rgba(255,255,255,0.55)", gap: 12 }}
                  >
                    <View className="flex-1">
                      <Text className="font-body text-sm font-bold" style={{ color: scene.ink }}>
                        Reminder emails
                      </Text>
                      <Text className="mt-0.5 font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                        Only if a streak would end, or a milestone is one check-in away.
                      </Text>
                    </View>
                    <View style={{ width: 44, height: 26, borderRadius: 13, padding: 3, backgroundColor: emailOn ? "#8E5CB8" : "rgba(46,36,22,0.2)", alignItems: emailOn ? "flex-end" : "flex-start" }}>
                      <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: "#fff" }} />
                    </View>
                  </Pressable>
                </FadeIn>
              )}
              {/* Password (2026-12-21): accounts made with a code, Apple or
                  Google have none until they set one here. */}
              <FadeIn delay={440} duration={500}>
                <View className="mb-8 w-full max-w-sm items-center">
                  {pwOpen ? (
                    <View className="w-full items-center" style={{ gap: 12 }}>
                      {pwPrompted && (
                        <Text className="max-w-xs text-center font-body text-sm font-bold" style={{ color: scene.ink }}>
                          Add a password so next time you can sign in without waiting for a code.
                        </Text>
                      )}
                      <TextInput
                        autoFocus
                        secureTextEntry
                        textContentType="newPassword"
                        autoComplete="new-password"
                        autoCapitalize="none"
                        autoCorrect={false}
                        placeholder={`New password (${MIN_PASSWORD}+ characters)`}
                        placeholderTextColor="#9A8B76"
                        value={newPassword}
                        onChangeText={setNewPassword}
                        onSubmitEditing={savePassword}
                        returnKeyType="done"
                        className="w-72 rounded-tile px-6 py-4 text-center font-body text-base text-ink"
                        style={inputStyle}
                      />
                      <View className="flex-row" style={{ gap: 20 }}>
                        <Pressable onPress={savePassword} disabled={busy || newPassword.length < MIN_PASSWORD}>
                          <Text className="font-body text-sm font-bold underline" style={{ color: scene.ink, opacity: newPassword.length < MIN_PASSWORD ? 0.5 : 1 }}>
                            {busy ? "Saving…" : "Save password"}
                          </Text>
                        </Pressable>
                        <Pressable onPress={() => { setPwOpen(false); setNewPassword(""); setPwMsg(null); if (pwPrompted) router.replace("/"); }}>
                          <Text className="font-body text-sm font-bold underline" style={{ color: scene.subInk }}>
                            {pwPrompted ? "Not now" : "Cancel"}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <Pressable onPress={() => { setPwOpen(true); setPwMsg(null); }} className="px-3 py-2 hover:opacity-70">
                      <Text className="font-body text-sm font-bold underline" style={{ color: scene.subInk }}>
                        {user?.user_metadata?.has_password ? "Change password" : "Set a password"}
                      </Text>
                    </Pressable>
                  )}
                  {pwMsg && (
                    <Text className="mt-3 text-center font-body text-xs font-semibold" style={{ color: scene.subInk }}>
                      {pwMsg}
                    </Text>
                  )}
                </View>
              </FadeIn>
              <FadeIn delay={500} duration={500}>
                <ChunkyButton
                  label="Back home"
                  variant="primary"
                  onPress={() => router.replace("/")}
                />
              </FadeIn>
              <FadeIn delay={650} duration={500}>
                <View className="mt-4">
                  <ChunkyButton
                    label="Sign out"
                    variant="ghost"
                    onPress={signOut}
                  />
                </View>
              </FadeIn>
              <FadeIn delay={800} duration={500}>{deleteLink}</FadeIn>
              <FadeIn delay={900} duration={500}>{privacyLink}</FadeIn>
            </>
          ) : step === "code" ? (
            <>
              <FadeIn delay={0} duration={650}>
                <Text
                  className="mb-3 text-center font-display text-4xl font-medium tracking-tight"
                  style={{ color: scene.ink }}
                >
                  Check your inbox.
                </Text>
              </FadeIn>
              <FadeIn delay={250} duration={650}>
                <Text
                  className="mb-10 max-w-sm text-center font-body text-base font-semibold leading-relaxed"
                  style={{ color: scene.subInk }}
                >
                  We sent a code to{" "}
                  <Text className="font-display font-extrabold" style={{ color: scene.ink }}>
                    {trimmedEmail}
                  </Text>
                  . Type it here to sign in.
                </Text>
              </FadeIn>

              <FadeIn delay={450} duration={500}>
                <TextInput
                  autoFocus
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="one-time-code"
                  maxLength={10}
                  placeholder="123456"
                  placeholderTextColor="#9A8B76"
                  value={code}
                  onChangeText={(t) => setCode(t.replace(/\D/g, ""))}
                  onSubmitEditing={verifyCode}
                  returnKeyType="done"
                  className="w-56 rounded-tile px-6 py-4 text-center font-display text-2xl tracking-widest text-ink"
                  style={inputStyle}
                />
              </FadeIn>

              <FadeIn delay={600} duration={500}>
                <View className="mt-6">
                  <ChunkyButton
                    label={busy ? "Checking…" : "Sign in"}
                    variant="primary"
                    disabled={!validCode || busy}
                    loading={busy}
                    onPress={verifyCode}
                  />
                </View>
              </FadeIn>

              {errorLine}

              <FadeIn delay={750} duration={500}>
                <View className="mt-6 flex-row gap-6">
                  <Pressable onPress={resendCode} disabled={busy}>
                    <Text
                      className="font-body text-sm font-bold underline"
                      style={{ color: scene.subInk }}
                    >
                      Send a new code
                    </Text>
                  </Pressable>
                  <Pressable onPress={startOver} disabled={busy}>
                    <Text
                      className="font-body text-sm font-bold underline"
                      style={{ color: scene.subInk }}
                    >
                      Use a different email
                    </Text>
                  </Pressable>
                </View>
              </FadeIn>
            </>
          ) : (
            <>
              <FadeIn delay={0} duration={650}>
                <Text
                  className="mb-3 text-center font-display text-6xl font-medium tracking-tight"
                  style={{ color: scene.ink }}
                >
                  crystal
                </Text>
              </FadeIn>
              <FadeIn delay={250} duration={650}>
                <Text
                  className="mb-5 max-w-xs text-center font-body text-base font-semibold leading-relaxed"
                  style={{ color: scene.subInk }}
                >
                  {TAGLINE}
                </Text>
              </FadeIn>
              <FadeIn delay={400} duration={650}>
                <Text
                  className="mb-5 max-w-sm text-center font-body text-sm font-semibold leading-relaxed"
                  style={{ color: scene.subInk }}
                >
                  {isGuest
                    ? "Your check-ins are only on this device right now. Save an account to keep them. Everything you've done so far comes with you, and you can sign in to the Crystal phone app with it."
                    : mode === "signup"
                      ? "Make a free account to keep your check-ins and stickers."
                      : "Welcome back."}
                </Text>
              </FadeIn>

              {/* New or back again? Both easy to see (2026-12-21). */}
              <FadeIn delay={450} duration={500}>
                <View className="mb-4 w-72 flex-row rounded-full p-1" style={{ backgroundColor: "rgba(255,246,227,0.72)" }}>
                  {(["signup", "signin"] as const).map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => { setMode(m); setError(null); }}
                      disabled={busy}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: mode === m }}
                      className="flex-1 items-center rounded-full py-2.5"
                      style={{ backgroundColor: mode === m ? "#FFFDF6" : "transparent" }}
                    >
                      <Text className="font-body text-sm font-bold" style={{ color: mode === m ? "#2E2416" : "#5A4A38" }}>
                        {m === "signup" ? "I'm new" : "I have an account"}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </FadeIn>

              {/* Apple and Google. A guest who uses these keeps their entries (linkIdentity). */}
              <FadeIn delay={500} duration={500}>
                <View className="items-center" style={{ gap: 10 }}>
                  {appleOk && (
                    <AppleAuthentication.AppleAuthenticationButton
                      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                      cornerRadius={16}
                      style={{ width: 288, height: 50 }}
                      onPress={() => void social("apple")}
                    />
                  )}
                  <Pressable
                    onPress={() => void social("google")}
                    disabled={busy}
                    accessibilityRole="button"
                    className="w-72 flex-row items-center justify-center rounded-2xl web:transition-all web:duration-300 hover:opacity-80"
                    style={{ height: 50, backgroundColor: "#FFFFFF", borderWidth: 1.5, borderColor: "#DADCE0", gap: 10 }}
                  >
                    <Text style={{ fontSize: 18, fontWeight: "800", color: "#4285F4" }}>G</Text>
                    <Text style={{ fontSize: 16, fontWeight: "600", color: "#1F1F1F" }}>Continue with Google</Text>
                  </Pressable>
                </View>
              </FadeIn>

              <FadeIn delay={550} duration={500}>
                <Text className="my-4 font-body text-xs font-bold" style={{ color: scene.subInk, opacity: 0.7 }}>
                  or use your email
                </Text>
              </FadeIn>

              <FadeIn delay={600} duration={500}>
                <View className="items-center" style={{ gap: 10 }}>
                  <TextInput
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder="your@email.com"
                    placeholderTextColor="#9A8B76"
                    value={email}
                    onChangeText={setEmail}
                    returnKeyType="next"
                    className="w-72 rounded-tile px-6 py-4 text-center font-body text-base text-ink"
                    style={inputStyle}
                  />
                  <TextInput
                    secureTextEntry
                    textContentType={mode === "signup" ? "newPassword" : "password"}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder={mode === "signup" ? `Password (${MIN_PASSWORD}+ characters)` : "Password (or leave empty for a code)"}
                    placeholderTextColor="#9A8B76"
                    value={password}
                    onChangeText={setPassword}
                    onSubmitEditing={mode === "signup" ? createAccount : codeInstead ? sendCode : signInWithPasswordNow}
                    returnKeyType="go"
                    className="w-72 rounded-tile px-6 py-4 text-center font-body text-base text-ink"
                    style={inputStyle}
                  />
                </View>
              </FadeIn>

              <FadeIn delay={700} duration={500}>
                <View className="mt-5">
                  <ChunkyButton
                    label={busy ? "One moment…" : mode === "signup" ? (isGuest ? "Save my account" : "Create account") : codeInstead ? "Email me a code" : "Sign in"}
                    variant="primary"
                    disabled={!validEmail || (!codeInstead && !validPassword) || busy}
                    loading={busy}
                    onPress={mode === "signup" ? createAccount : codeInstead ? sendCode : signInWithPasswordNow}
                  />
                </View>
              </FadeIn>

              <FadeIn delay={800} duration={500}>
                <View className="mt-5 items-center" style={{ gap: 6 }}>
                  {!codeInstead && (
                    <Pressable onPress={sendCode} disabled={!validEmail || busy} className="px-2 py-1">
                      <Text
                        className="font-body text-sm font-bold underline"
                        style={{ color: scene.subInk, opacity: validEmail ? 1 : 0.6 }}
                      >
                        {mode === "signin" ? "Forgot your password? Email me a code" : "Email me a code instead"}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </FadeIn>

              {errorLine}

              {isGuest && deleteLink}

              {!user && (
                <FadeIn delay={1100} duration={600}>
                  <Pressable
                    onPress={tryAsGuest}
                    disabled={busy}
                    className="mt-4 px-2 py-2 web:transition-all web:duration-300 hover:opacity-70"
                  >
                    <Text
                      className="font-body text-xs font-semibold underline"
                      style={{ color: scene.ink }}
                    >
                      or try it without an account
                    </Text>
                  </Pressable>
                </FadeIn>
              )}

              {privacyLink}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {deleting && (
        <Popup
          title="Delete your account?"
          action={deleteBusy ? "Deleting…" : "Delete"}
          onAction={() => void confirmDelete()}
          secondary="Keep"
          onSecondary={() => {
            if (deleteBusy) return;
            setDeleting(false);
            setDeleteError(null);
          }}
        >
          <PopupText>Everything you saved is removed for good.</PopupText>
          {deleteError && <PopupText>{deleteError}</PopupText>}
        </Popup>
      )}
    </Scene>
  );
}
