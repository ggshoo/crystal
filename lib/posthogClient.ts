import posthog from "posthog-js";

/**
 * Web PostHog client (posthog-js, browser SDK).
 *
 * Metro picks `posthogClient.native.ts` on iOS/Android instead of this file,
 * so `lib/analytics.ts` stays platform-agnostic. Both files must export the
 * same `startPostHog` signature.
 */

export type AnalyticsClient = {
  identify: (id: string, props?: Record<string, unknown>) => void;
  reset: () => void;
  capture: (event: string, props?: Record<string, unknown>) => void;
  /** Feature flag / experiment variant, if loaded. */
  variant?: (flag: string) => string | undefined;
};

export function startPostHog(key: string, host: string): AnalyticsClient | null {
  // Guard against non-browser contexts (e.g. static export / SSR).
  if (typeof window === "undefined") return null;

  posthog.init(key, {
    api_host: host,
    capture_pageview: true,
    persistence: "localStorage",
    // Only the events we send ourselves: no tracking of what's on screen
    // (feeling names, journal words) and no screen recording.
    autocapture: false,
    capture_dead_clicks: false,
    disable_session_recording: true,
    // No pop-up surveys or other remote scripts.
    disable_surveys: true,
  });

  return {
    identify: (id, props) => posthog.identify(id, props),
    reset: () => posthog.reset(),
    capture: (event, props) => posthog.capture(event, props),
    variant: (flag) => {
      const v = posthog.getFeatureFlag(flag);
      return typeof v === "string" ? v : v === true ? "true" : undefined;
    },
  };
}
