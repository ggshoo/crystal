/**
 * Route pattern for screen_viewed, so no IDs, invite codes or feeling names
 * are sent: /friend/abc → /friend/[id], /feeling/joy → /feeling/[slug].
 */
export function routePattern(path: string): string {
  return path
    .replace(/^\/friend\/[^/?#]+/, "/friend/[id]")
    .replace(/^\/invite\/[^/?#]+/, "/invite/[id]")
    .replace(/^\/feeling\/[^/?#]+/, "/feeling/[slug]");
}
