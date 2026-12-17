/** Shared navigation context: the canonical five pillars, the pure path→pillar
 *  resolver used to highlight the active pillar, and a per-pillar contextual
 *  destination map. This is presentation-free (no icons/labels/React) so both the
 *  nav shell and any future contextual navigator resolve context the same way.
 *
 *  Appearance and behaviour are owned by the consumers (e.g. app-nav); this module
 *  only describes which routes belong to which pillar. */

import type { FeatureId } from "./features";

export type Pillar = "home" | "growth" | "stories" | "community" | "persona";

/** Route ownership per pillar. `href` is the pillar's landing route; `match` are the
 *  path prefixes that make the pillar active (longest-prefix wins across pillars).
 *  `feature`, when set, means the pillar only applies while that feature is enabled. */
export const PILLAR_ROUTES: { id: Pillar; href: string; match: string[]; feature?: FeatureId }[] = [
  { id: "home", href: "/dashboard", match: ["/dashboard", "/welcome"] },
  {
    id: "growth",
    href: "/growth",
    match: ["/growth", "/today", "/practice", "/progress", "/goals", "/coach", "/calm", "/decision-lab", "/communication-lab", "/journal", "/programme", "/achievements"],
  },
  { id: "stories", href: "/stories", match: ["/stories"], feature: "stories" },
  { id: "community", href: "/friends", match: ["/friends", "/circles", "/races", "/u"] },
  { id: "persona", href: "/me", match: ["/me", "/assessment", "/settings"] },
];

/** True when `path` is `href` or nested under it. */
export const isActivePath = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** The pillar a path belongs to, most-specific first (a pillar is ranked by its
 *  longest match prefix). Returns null when no pillar owns the path. This mirrors the
 *  resolution the nav shell has always used, now in one shared place. */
export function pillarForPath(path: string): Pillar | null {
  const ranked = [...PILLAR_ROUTES].sort((a, b) => Math.max(...b.match.map((m) => m.length)) - Math.max(...a.match.map((m) => m.length)));
  for (const p of ranked) if (p.match.some((m) => isActivePath(path, m))) return p.id;
  return null;
}

/** Contextual quick-access destinations per pillar. Reference data for a future
 *  contextual navigator — intentionally not wired to any UI yet. Consumers must still
 *  filter these by the viewer's feature flags and permissions before showing them. */
export const PILLAR_DESTINATIONS: Record<Pillar, string[]> = {
  home: ["/today", "/growth", "/progress", "/goals", "/achievements"],
  growth: ["/today", "/practice", "/practice/cards", "/decision-lab", "/communication-lab", "/coach", "/calm", "/journal", "/goals", "/progress"],
  stories: ["/stories", "/stories/explore", "/stories/new", "/stories/wallet", "/stories/earnings"],
  community: ["/friends", "/circles", "/messages", "/inbox", "/follow-requests"],
  persona: ["/me", "/me/persona", "/me/followers", "/me/following", "/settings"],
};
