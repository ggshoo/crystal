import posthog from "posthog-js";

import { routePattern } from "./routePattern";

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

// Keys PostHog fills with page addresses on its own.
const URL_KEYS = ["$current_url", "$pathname", "$initial_current_url", "$initial_pathname", "$referrer", "$initial_referrer"];

/** Rewrite page addresses to route patterns and drop query strings. */
function cleanUrls(props: Record<string, unknown> | undefined): void {
  if (!props) return;
  for (const k of URL_KEYS) {
    const v = props[k];
    if (typeof v !== "string" || !v) continue;
    try {
      const u = new URL(v, "https://crystal.gigihsu.com");
      const same = u.host === "crystal.gigihsu.com" || u.host === (typeof window !== "undefined" ? window.location.host : "");
      if (!same) continue; // outside sites stay as they are
      const path = routePattern(u.pathname);
      props[k] = k.endsWith("pathname") ? path : `${u.origin}${path}`;
    } catch {
      delete props[k];
    }
  }
}

export function startPostHog(key: string, host: string): AnalyticsClient | null {
  // Guard against non-browser contexts (e.g. static export / SSR).
  if (typeof window === "undefined") return null;

  posthog.init(key, {
    api_host: host,
    // Our own screen_viewed (with route patterns) replaces PostHog's pageview,
    // whose URL could hold a feeling name, friend ID or invite code (2026-12-16).
    capture_pageview: false,
    capture_pageleave: false,
    before_send: (event) => {
      if (event) {
        cleanUrls(event.properties);
        cleanUrls(event.$set as Record<string, unknown> | undefined);
        cleanUrls(event.$set_once as Record<string, unknown> | undefined);
      }
      return event;
    },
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
