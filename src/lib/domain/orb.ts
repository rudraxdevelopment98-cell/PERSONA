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

// ---------------------------------------------------------------------------
// Stage 4 — radial selector geometry (pure, DOM-free).
//
// The orb sits in the bottom-right corner, so a full 360° wheel would be clipped
// by the viewport. Instead the sectors fan into the open space (up and to the
// left) across a bounded arc centred on `centerDir`. All angles use the
// convention: 0° = up, increasing clockwise (90° = right, 180° = down,
// 270° = left), which matches screen coordinates where +y points down.
// ---------------------------------------------------------------------------

export type RadialOptions = {
  /** Direction (deg, 0=up/clockwise) the fan is centred on. Default up-left. */
  centerDir?: number;
  /** Degrees per sector used to size the fan, clamped to [minSweep, maxSweep]. */
  perSector?: number;
  minSweep?: number;
  maxSweep?: number;
  /** Radius (px) from the orb centre at which a sector cancels being "centre". */
  deadZone?: number;
};

const RADIAL_DEFAULTS = {
  centerDir: 315, // up-left, into the open space from a bottom-right orb
  perSector: 20,
  // The orb is corner-anchored on every viewport (~24px from the right/bottom),
  // so the fan must stay inside the up-left quadrant (angles 270°–360°): any
  // sector angle below 270° reaches down toward the dock and any above 360°
  // reaches off the right edge. Capping the sweep at ~76° keeps every sector in
  // that safe wedge regardless of destination count, on desktop and mobile.
  minSweep: 50,
  maxSweep: 76,
  deadZone: 34,
} as const;

/** The angular span (degrees) the fan occupies for `count` destinations. */
function radialSweep(count: number, opts: RadialOptions = {}): number {
  if (count <= 1) return 0;
  const perSector = opts.perSector ?? RADIAL_DEFAULTS.perSector;
  const minSweep = opts.minSweep ?? RADIAL_DEFAULTS.minSweep;
  const maxSweep = opts.maxSweep ?? RADIAL_DEFAULTS.maxSweep;
  return Math.min(maxSweep, Math.max(minSweep, count * perSector));
}

export type RadialSector = {
  index: number;
  /** Centre angle of this sector (deg, 0=up/clockwise). */
  angle: number;
  /** Unit offset from the orb centre for placement: x right-positive, y down-positive. */
  x: number;
  y: number;
};

/**
 * Lay out `count` sectors across the fan. Returns each sector's centre angle and
 * a unit offset (multiply by a pixel radius to position icons). A single
 * destination is placed at `centerDir`; zero destinations yields an empty layout.
 */
export function radialLayout(count: number, opts: RadialOptions = {}): { sectors: RadialSector[]; startAngle: number; sweep: number; band: number } {
  const centerDir = opts.centerDir ?? RADIAL_DEFAULTS.centerDir;
  if (count <= 0) return { sectors: [], startAngle: centerDir, sweep: 0, band: 0 };
  const sweep = radialSweep(count, opts);
  const startAngle = centerDir - sweep / 2;
  const band = count === 1 ? 0 : sweep / count;
  const sectors: RadialSector[] = Array.from({ length: count }, (_, i) => {
    const angle = count === 1 ? centerDir : startAngle + band * (i + 0.5);
    const rad = (angle * Math.PI) / 180;
    return { index: i, angle, x: Math.sin(rad), y: -Math.cos(rad) };
  });
  return { sectors, startAngle, sweep, band };
}

/** Pointer angle (deg, 0=up/clockwise) for an offset from the orb centre. */
export function pointerAngle(dx: number, dy: number): number {
  const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return deg < 0 ? deg + 360 : deg;
}

/**
 * The selected sector index for a pointer offset `(dx, dy)` from the orb centre,
 * or `null` to cancel. Cancels when: the destination list is empty, the pointer
 * is inside the centre dead zone, the coordinates are not finite, or the pointer
 * falls outside the fan. With a single destination, any point outside the dead
 * zone selects it (the whole circle is live).
 */
export function radialSelection(dx: number, dy: number, count: number, opts: RadialOptions = {}): number | null {
  if (count <= 0 || !Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  const deadZone = opts.deadZone ?? RADIAL_DEFAULTS.deadZone;
  if (Math.hypot(dx, dy) < deadZone) return null;
  if (count === 1) return 0;
  const { startAngle, sweep, band } = radialLayout(count, opts);
  const angle = pointerAngle(dx, dy);
  const rel = (((angle - startAngle) % 360) + 360) % 360;
  if (rel > sweep) return null; // outside the fan → cancel
  return Math.min(count - 1, Math.floor(rel / band));
}
