import { Platform } from "react-native";

/**
 * The phone layout on the website (2026-12-26). Off by default. On a phone
 * browser, adding ?phone=1 to the address turns it on for that tab (?phone=0
 * turns it off). The test branch sets FORCE so it's on for any phone there.
 * Gestures still use the web code paths; only the layout and sizes change.
 */
const FORCE = false;

function webPhone(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const q = new URLSearchParams(window.location.search).get("phone");
    if (q === "1") window.sessionStorage.setItem("crystal.phoneLayout", "1");
    if (q === "0") window.sessionStorage.removeItem("crystal.phoneLayout");
    const on = FORCE || window.sessionStorage.getItem("crystal.phoneLayout") === "1";
    const touch = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    const narrow = Math.min(window.innerWidth, window.screen?.width ?? window.innerWidth) < 700;
    return on && touch && narrow;
  } catch {
    return false;
  }
}

export const IS_WEB_PHONE = Platform.OS === "web" && webPhone();
/** True in the phone app, and on the website when the phone layout is on. */
export const PHONE_LAYOUT = Platform.OS !== "web" || IS_WEB_PHONE;

// Stop the browser from zooming the page when someone pinches a sticker.
if (IS_WEB_PHONE && typeof document !== "undefined") {
  const meta = document.querySelector('meta[name="viewport"]');
  meta?.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover");
  document.documentElement.style.overscrollBehavior = "none";
}
