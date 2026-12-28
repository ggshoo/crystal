import "react-native-gesture-handler";
import { PHONE_LAYOUT } from "@/lib/phoneLayout";
import "../global.css";

import { Roboto_400Regular } from "@expo-google-fonts/roboto/400Regular";
import { Roboto_400Regular_Italic } from "@expo-google-fonts/roboto/400Regular_Italic";
import { Roboto_500Medium } from "@expo-google-fonts/roboto/500Medium";
import { Roboto_600SemiBold } from "@expo-google-fonts/roboto/600SemiBold";
import { Roboto_700Bold } from "@expo-google-fonts/roboto/700Bold";
import { Roboto_800ExtraBold } from "@expo-google-fonts/roboto/800ExtraBold";
import { Roboto_900Black } from "@expo-google-fonts/roboto/900Black";
import { Asset } from "expo-asset";
import { useFonts } from "expo-font";
import {
  Stack,
  useRootNavigationState,
  usePathname,
  useRouter,
  useSegments,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, Platform, useColorScheme, View } from "react-native";
import { TAB_ROUTES, TabBar } from "@/components/TabBar";
import { FeedbackButton } from "@/components/FeedbackButton";
import { SurveyPrompt } from "@/components/SurveyPrompt";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { identifyUser, initAnalytics, trackAccountLinked, trackOpenedFromPush, trackOpenedFromReminder, trackScreen } from "@/lib/analytics";
import { listenForPushTaps, registerPush } from "@/lib/push";
import { useRefreshPendingEmail } from "@/lib/authLinking";
import { useAndroidKeyboard } from "@/lib/androidKeyboard";
import { currentScene, refreshScene, sceneIsStale } from "@/lib/scene";
import { stopPartySound } from "@/lib/partySound";
import { savePendingInvite } from "@/lib/social";
import { pendingGoogleLinkFailure } from "@/lib/socialAuth";
import { isSignedIn, SIGNED_IN_BEFORE, useAuthStore } from "@/store/useAuthStore";

const robotoFaces = [
  [Roboto_400Regular, "400", "normal"],
  [Roboto_400Regular_Italic, "400", "italic"],
  [Roboto_500Medium, "500", "normal"],
  [Roboto_600SemiBold, "600", "normal"],
  [Roboto_700Bold, "700", "normal"],
  [Roboto_800ExtraBold, "800", "normal"],
  [Roboto_900Black, "900", "normal"],
] as const;

let webFonts: Promise<void> | undefined;

function loadWebFonts() {
  // Expo's single-page export bypasses +html. Register the bundled assets
  // with their actual weights so the browser can choose the right face.
  const fonts = document.fonts as FontFaceSet & { add(face: FontFace): void };
  return (webFonts ??= Promise.allSettled(
    robotoFaces.map(async ([asset, weight, style]) => {
      const uri = Asset.fromModule(asset).uri;
      const face = new FontFace("Roboto", `url("${uri}")`, { weight, style });
      fonts.add(await face.load());
    })
  ).then(() => undefined));
}

export default function RootLayout() {
  const [nativeFontsLoaded] = useFonts(
    Platform.OS === "web"
      ? {}
      : {
          Roboto: Roboto_400Regular,
          Roboto_Italic: Roboto_400Regular_Italic,
          Roboto_Medium: Roboto_500Medium,
          Roboto_SemiBold: Roboto_600SemiBold,
          Roboto_Bold: Roboto_700Bold,
          Roboto_ExtraBold: Roboto_800ExtraBold,
          Roboto_Black: Roboto_900Black,
        }
  );
  const [webFontsLoaded, setWebFontsLoaded] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    void loadWebFonts().then(() => setWebFontsLoaded(true));
  }, []);
  const fontsLoaded = Platform.OS === "web" ? webFontsLoaded : nativeFontsLoaded;

  // Kick off anonymous auth on app start. Idempotent — reuses an existing
  // session if one is already persisted in AsyncStorage.
  useEffect(() => {
    initAnalytics();
    // Opened from a reminder email's Check in link (?ref=reminder&kind=...):
    // count it, then take the tag out of the address (2026-12-16).
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search);
      if (q.get("ref") === "reminder") {
        trackOpenedFromReminder(q.get("kind") ?? "unknown");
        q.delete("ref");
        q.delete("kind");
        const rest = q.toString();
        window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash);
      }
    }
    useAuthStore.getState().initialize();
  }, []);

  // Attach the analytics identity as soon as the Supabase user resolves. Same user_id across sessions.
  const user = useAuthStore((s) => s.user);
  useEffect(() => {
    if (!user) return;
    identifyUser(user.id, !user.email);
    if (isSignedIn(user)) void AsyncStorage.setItem(SIGNED_IN_BEFORE, "1").catch(() => undefined);
    // A guest who signs up keeps the same ID; remember guests so the switch
    // is counted once, on whichever visit first sees the email (2026-12-16).
    const key = `crystal.analytics.wasGuest.${user.id}`;
    if (!user.email) void AsyncStorage.setItem(key, "1").catch(() => undefined);
    else
      void AsyncStorage.getItem(key)
        .then((v) => {
          if (v) {
            trackAccountLinked();
            return AsyncStorage.removeItem(key);
          }
        })
        .catch(() => undefined);
  }, [user]);

  // Phone notifications (2026-12-21): if this phone already allows them, keep
  // its token saved for whoever is signed in. Asking happens after the first
  // check-in (done screen) or on the reminders screen.
  useEffect(() => {
    if (user) void registerPush({ ask: false });
  }, [user?.id]);

  // Anyone with no session goes to /sign-in. Sign-in is the main path; a
  // quiet "try it without an account" link there starts a guest session,
  // which is allowed through. /auth-callback stays reachable for email links.
  const authInitialized = useAuthStore((s) => s.initialized);
  const signedIn = !!user;
  const segments = useSegments();
  const router = useRouter();
  const onAuthScreen =
    segments[0] === "sign-in" ||
    segments[0] === "auth-callback" ||
    segments[0] === "privacy";
  // Navigating before the Stack is mounted throws, so wait for its key.
  const navReady = !!useRootNavigationState()?.key;
  useEffect(() => {
    if (!navReady || !authInitialized || signedIn || onAuthScreen) return;
    // Keep an invite link so it can finish after signing in.
    if (segments[0] === "invite") void savePendingInvite(pathname);
    router.replace("/sign-in");
  }, [navReady, authInitialized, signedIn, onAuthScreen, router]);

  // Web: a guest came back from a Google link that didn't work. Show why on
  // the sign-in screen (lib/socialAuth.ts, 2026-12-21).
  useEffect(() => {
    if (!navReady || !authInitialized || !signedIn) return;
    if (pendingGoogleLinkFailure()) router.replace("/sign-in");
  }, [navReady, authInitialized, signedIn, router]);

  // Tapping a phone notification opens the screen it is about.
  useEffect(() => {
    if (!navReady || !authInitialized || !signedIn) return;
    return listenForPushTaps((path, kind) => {
      trackOpenedFromPush(kind);
      router.push(path as never);
    });
  }, [navReady, authInitialized, signedIn, router]);

  // iOS/Android: pick up a confirmed email upgrade when the app returns to
  // the foreground (fallback for when the email link doesn't open the app).
  useRefreshPendingEmail();

  // The time-of-day scene drives the status bar tint and the flash color
  // shown behind screens during transitions, so it matches the sky the user
  // is about to see. (Each screen paints its own full scene on top.)
  const scene = currentScene();

  // When the clock moves into a new scene (say day → night while the tab sat
  // open), switch over on the home screen only, so nobody's mid-check-in
  // screen changes under them. Remounting the stack repaints every color.
  const pathname = usePathname();
  // Party audio is shared across the market map and booth routes. Unload it
  // as soon as navigation leaves the party so it cannot continue behind the
  // rest of the app (2026-12-16).
  useEffect(() => {
    if (pathname && !pathname.startsWith("/party")) stopPartySound();
  }, [pathname]);
  // Which screen people are on, for paths and drop-off (2026-12-09).
  useEffect(() => {
    if (pathname) trackScreen(pathname);
  }, [pathname]);
  const [sceneVersion, setSceneVersion] = useState(0);
  useEffect(() => {
    const check = () => {
      if (pathname === "/" && sceneIsStale() && refreshScene()) {
        setSceneVersion((v) => v + 1);
      }
    };
    check();
    const timer = setInterval(check, 60_000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") check();
    });
    const onVisible = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") check();
    };
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisible);
    }
    return () => {
      clearInterval(timer);
      sub.remove();
      if (Platform.OS === "web" && typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisible);
      }
    };
  }, [pathname]);

  // Android: room for the keyboard, so it never covers a text box (0 on iPhone and web).
  const keyboard = useAndroidKeyboard();

  // Keep the manual dark check available in case a screen still reads it.
  useColorScheme();

  // Hold a plain sky-colored screen until the fonts and auth are ready, so
  // the UI doesn't flash in the system font, and a signed-out visitor never
  // sees the home screen before the redirect.
  if (!fontsLoaded || !authInitialized) {
    return (
      <SafeAreaProvider>
        <StatusBar style={scene.isDark ? "light" : "dark"} />
        <View style={{ flex: 1, backgroundColor: scene.sky[0] }} />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={scene.isDark ? "light" : "dark"} />
      <View style={{ flex: 1, paddingBottom: keyboard }}>
      <Stack
        key={`scene-${sceneVersion}`}
        screenOptions={{
          headerShown: false,
          contentStyle: {
            backgroundColor: scene.sky[0],
          },
        }}
      />
      </View>
      {/* Phone app: tabs along the bottom of the four main screens. */}
      {PHONE_LAYOUT && signedIn && keyboard === 0 && TAB_ROUTES.includes(pathname) && <TabBar />}
      {/* Not on the party squares or in the booths: it sat on their buttons (2026-12-21). */}
      {signedIn && pathname !== "/party" && !pathname.startsWith("/party/b/") && <FeedbackButton aboveTabBar={PHONE_LAYOUT && TAB_ROUTES.includes(pathname)} />}
      {/* The survey (2026-12-28): from Dec 31, on home, each open until answered. */}
      {signedIn && <SurveyPrompt onHome={pathname === "/"} />}
      {/* Cover whatever screen mounted first while a signed-out visitor is
          being sent to /sign-in. The Stack must stay mounted for that. */}
      {!signedIn && !onAuthScreen && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: scene.sky[0],
          }}
        />
      )}
    </SafeAreaProvider>
  );
}
