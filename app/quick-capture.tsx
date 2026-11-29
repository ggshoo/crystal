import { Redirect } from "expo-router";

/**
 * The one-screen "quick check-in" was retired on 2026-11-28: there is one
 * check-in now, the full journey with the feelings wheel. Old links land
 * there. (Past quick entries stay in daily_checkins with capture_mode='quick'.)
 */
export default function QuickCaptureRetired() {
  return <Redirect href="/welcome" />;
}
