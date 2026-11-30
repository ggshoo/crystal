/** Crystal's tagline: under the wordmark on home and on the sign-in screen. */
export const TAGLINE = "Clarity on how your feelings shift, day by day.";

/** "morning" / "afternoon" / "evening" from the local hour. */
export function timeOfDay(): "morning" | "afternoon" | "evening" {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  return "evening";
}

/** e.g. "Monday evening" */
export function dayAndTime(): string {
  const day = new Date().toLocaleDateString(undefined, { weekday: "long" });
  return `${day} ${timeOfDay()}`;
}
