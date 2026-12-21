import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

/**
 * How tall the keyboard is on Android, 0 when it's closed (2026-12-21).
 *
 * Android apps now draw edge to edge, so the window no longer shrinks for the
 * keyboard. The root layout adds this much room at the bottom instead, which
 * makes scroll views shrink and bring the focused text box into view. iPhone
 * handles this per screen (`automaticallyAdjustKeyboardInsets`), so it's
 * always 0 there and on the web.
 */
export function useAndroidKeyboard(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const show = Keyboard.addListener("keyboardDidShow", (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener("keyboardDidHide", () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}
