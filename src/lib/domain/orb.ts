// Quick Access Orb — pure, isomorphic logic (no React, no DOM, no server imports).
//
// This module owns the Orb's *decisions*: which destinations each pillar offers,
// how feature flags filter them, and which routes are "immersive" (Orb hidden).
// The React shell in `@/components/quick-orb` consumes these helpers so the logic
// stays unit-testable without a DOM.
//
// It deliberately reuses the single source of truth for pillars/routing
// (`pillarForPath` from navigation.ts) and feature gating (`featureForPath` from
// features.ts) rather than re-deriving either.

import { pillarForPath, isActivePath, type Pillar } from "./navigation";
import { featureForPath, type FeatureId } from "./features";

export type OrbDestination = {
  /** Absolute app route. Must be a real, existing route. */
  href: string;
  /** English label, also the i18n key passed to `t()` in the shell. */
  label: string;
  /**
   * Feature that gates this destination, or null for a core destination that is
   * never hidden. When set, it is the authoritative gate; `featureForPath` is
   * also consulted as a safety net in {@link orbDestinations}.
   */
  feature: FeatureId | null;
};

/**
 * Curated, compact per-pillar destination lists.
 *
 * These are a hand-picked subset of `PILLAR_DESTINATIONS` (the app's reference
 * list in navigation.ts), chosen so each menu stays a quick jump list rather than
 * a full index. Every href below is a real route under `src/app/(app)` verified
 * against the route tree; `orb.test.ts` asserts this. Admin routes are never
 * included, so the Orb can never expose an admin destination.
 */
export const ORB_DESTINATIONS: Record<Pillar, OrbDestination[]> = {
  home: [
    { href: "/today", label: "Daily journey", feature: null },
    { href: "/growth", label: "Growth", feature: null },
    { href: "/progress", label: "Progress", feature: null },
    { href: "/goals", label: "Goals", feature: "goals" },
    { href: "/achievements", label: "Achievements", feature: null },
  ],
  growth: [
    { href: "/today", label: "Daily journey", feature: null },
    { href: "/practice", label: "Practice", feature: null },
    { href: "/decision-lab", label: "Decision Lab", feature: "decision_lab" },
    { href: "/communication-lab", label: "Communication", feature: "communication_lab" },
    { href: "/journal", label: "Journal", feature: "journal" },
    { href: "/progress", label: "Progress", feature: null },
  ],
  stories: [
    { href: "/stories", label: "Stories", feature: "stories" },
    { href: "/stories/explore", label: "Explore stories", feature: "stories" },
    { href: "/stories/new", label: "New story", feature: "stories" },
    { href: "/stories/earnings", label: "Earnings", feature: "stories" },
    { href: "/stories/wallet", label: "Wallet", feature: "stories" },
  ],
  community: [
    { href: "/friends", label: "Friends", feature: null },
    { href: "/circles", label: "Circles", feature: "circles" },
    { href: "/messages", label: "Messages", feature: "messaging" },
    { href: "/inbox", label: "Inbox", feature: null },
    { href: "/follow-requests", label: "Follow requests", feature: "discover" },
  ],
  persona: [
    { href: "/me", label: "My profile", feature: null },
    { href: "/me/persona", label: "My Persona", feature: null },
    { href: "/me/followers", label: "Followers", feature: null },
    { href: "/me/following", label: "Following", feature: null },
    { href: "/settings", label: "Settings", feature: null },
  ],
};

// Pillar resolution order for the fallback below. Community is tried first so its
// secondary routes (Messages/Inbox/Follow requests), which no pillar's `match`
// owns, still resolve to Community context.
const FALLBACK_ORDER: Pillar[] = ["community", "growth", "stories", "persona", "home"];

/**
 * The pillar whose menu the Orb should show for `path`.
 *
 * This is `pillarForPath` (the single source of truth that Stage 1 and AppNav
 * use) with a fallback for routes no pillar's `match` owns — e.g. `/messages`,
 * `/inbox`, `/follow-requests`. The fallback is derived from ORB_DESTINATIONS
 * itself (the pillar that actually lists the current route as a destination),
 * not a second hardcoded route map, and it is only consulted when
 * `pillarForPath` returns null, so Stage 1 route→pillar equivalence is untouched.
 */
export function orbPillar(path: string): Pillar {
  const owned = pillarForPath(path);
  if (owned) return owned;
  for (const pillar of FALLBACK_ORDER) {
    if (ORB_DESTINATIONS[pillar].some((d) => isActivePath(path, d.href))) return pillar;
  }
  return "home";
}

/**
 * The destinations to show for a pillar, with hidden features removed.
 *
 * A destination is dropped when its declared `feature` is hidden, OR when
 * `featureForPath(href)` resolves to a hidden feature (safety net for any route
 * whose declared gate drifts from the route→feature map). Core destinations
 * (feature null and no matching route feature) are always kept.
 */
export function orbDestinations(pillar: Pillar, hidden: Iterable<FeatureId>): OrbDestination[] {
  const hiddenSet = hidden instanceof Set ? hidden : new Set(hidden);
  return ORB_DESTINATIONS[pillar].filter((d) => {
    const feat = d.feature ?? featureForPath(d.href);
    return !(feat && hiddenSet.has(feat));
  });
}

// Known /stories sub-pages that are NOT the immersive reader.
const STORIES_NON_READER = new Set(["explore", "new", "wallet", "earnings", "by"]);

/**
 * True when `path` is an immersive surface where the Orb must be suppressed:
 *  - the assessment flow (`/assessment` and any sub-route),
 *  - an individual chat thread (`/messages/<id>`, NOT the `/messages` list),
 *  - the story reader / editor (`/stories/<id>` and `/stories/<id>/edit`),
 *    excluding the known non-reader sub-pages above.
 *
 * Transient full-screen overlays (celebration, moment viewer, voice capture,
 * the feature tour) are NOT handled here: they render at a higher z-index than
 * the Orb and capture interaction, so they cover it without route suppression —
 * and suppressing by their host route (e.g. `/today`) would wrongly hide the Orb
 * on the whole section.
 */
export function isImmersivePath(path: string): boolean {
  const p = path.replace(/\/+$/, "") || "/";
  if (p === "/assessment" || p.startsWith("/assessment/")) return true;
  if (/^\/messages\/[^/]+$/.test(p)) return true;
  const m = p.match(/^\/stories\/([^/]+)(?:\/.*)?$/);
  if (m && !STORIES_NON_READER.has(m[1])) return true;
  return false;
}
