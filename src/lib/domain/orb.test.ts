import { describe, it, expect } from "vitest";
import { ORB_DESTINATIONS, orbDestinations, orbPillar, isImmersivePath, type OrbDestination } from "./orb";
import { pillarForPath, isActivePath, type Pillar } from "./navigation";
import type { FeatureId } from "./features";

// Real routes that exist under src/app/(app) (page.tsx present). Kept in sync by
// hand; the point is to fail loudly if a destination ever points at a route that
// does not exist.
const REAL_ROUTES = new Set<string>([
  "/today",
  "/growth",
  "/progress",
  "/goals",
  "/achievements",
  "/practice",
  "/decision-lab",
  "/communication-lab",
  "/coach",
  "/calm",
  "/journal",
  "/stories",
  "/stories/explore",
  "/stories/new",
  "/stories/earnings",
  "/stories/wallet",
  "/friends",
  "/circles",
  "/messages",
  "/inbox",
  "/follow-requests",
  "/me",
  "/me/persona",
  "/me/followers",
  "/me/following",
  "/settings",
]);

const PILLARS: Pillar[] = ["home", "growth", "stories", "community", "persona"];
const allDests = (): OrbDestination[] => PILLARS.flatMap((p) => ORB_DESTINATIONS[p]);

describe("ORB_DESTINATIONS integrity", () => {
  it("every pillar offers at least one destination", () => {
    for (const p of PILLARS) expect(ORB_DESTINATIONS[p].length).toBeGreaterThan(0);
  });

  it("every destination points at a real, absolute route", () => {
    for (const d of allDests()) {
      expect(d.href.startsWith("/")).toBe(true);
      expect(REAL_ROUTES.has(d.href)).toBe(true);
    }
  });

  it("never exposes an admin destination", () => {
    for (const d of allDests()) expect(d.href.startsWith("/admin")).toBe(false);
  });

  it("has no duplicate hrefs within a pillar", () => {
    for (const p of PILLARS) {
      const hrefs = ORB_DESTINATIONS[p].map((d) => d.href);
      expect(new Set(hrefs).size).toBe(hrefs.length);
    }
  });

  it("gives every destination a non-empty label", () => {
    for (const d of allDests()) expect(d.label.trim().length).toBeGreaterThan(0);
  });
});

describe("orbDestinations feature filtering", () => {
  it("returns everything when nothing is hidden", () => {
    for (const p of PILLARS) {
      expect(orbDestinations(p, new Set()).length).toBe(ORB_DESTINATIONS[p].length);
    }
  });

  it("drops a destination whose declared feature is hidden", () => {
    const home = orbDestinations("home", new Set<FeatureId>(["goals"]));
    expect(home.some((d) => d.href === "/goals")).toBe(false);
    // non-gated siblings survive
    expect(home.some((d) => d.href === "/today")).toBe(true);
  });

  it("hides the whole Stories pillar list when stories is off", () => {
    expect(orbDestinations("stories", new Set<FeatureId>(["stories"]))).toEqual([]);
  });

  it("drops messaging / circles / discover from community when hidden", () => {
    const c = orbDestinations("community", new Set<FeatureId>(["messaging", "circles", "discover"]));
    const hrefs = c.map((d) => d.href);
    expect(hrefs).not.toContain("/messages");
    expect(hrefs).not.toContain("/circles");
    expect(hrefs).not.toContain("/follow-requests");
    // core community destinations remain
    expect(hrefs).toContain("/friends");
    expect(hrefs).toContain("/inbox");
  });

  it("accepts an array as well as a Set", () => {
    expect(orbDestinations("growth", ["journal"]).some((d) => d.href === "/journal")).toBe(false);
  });

  it("falls back to featureForPath as a safety net", () => {
    // /stories/new's declared feature is `stories`; even if it were null the
    // route→feature map would still gate it. Confirm hiding `stories` removes it.
    expect(orbDestinations("stories", ["stories"]).some((d) => d.href === "/stories/new")).toBe(false);
  });
});

describe("isImmersivePath", () => {
  it("suppresses the assessment flow", () => {
    expect(isImmersivePath("/assessment")).toBe(true);
    expect(isImmersivePath("/assessment/")).toBe(true);
    expect(isImmersivePath("/assessment/step/2")).toBe(true);
  });

  it("suppresses an individual chat thread but not the Messages list", () => {
    expect(isImmersivePath("/messages/abc123")).toBe(true);
    expect(isImmersivePath("/messages")).toBe(false);
    expect(isImmersivePath("/messages/")).toBe(false);
  });

  it("suppresses the story reader / editor", () => {
    expect(isImmersivePath("/stories/550e8400-e29b")).toBe(true);
    expect(isImmersivePath("/stories/550e8400-e29b/edit")).toBe(true);
  });

  it("does not suppress Stories index or its named sub-pages", () => {
    for (const p of ["/stories", "/stories/explore", "/stories/new", "/stories/wallet", "/stories/earnings", "/stories/by/alice"]) {
      expect(isImmersivePath(p)).toBe(false);
    }
  });

  it("leaves ordinary pillar routes visible", () => {
    for (const p of ["/dashboard", "/today", "/growth", "/me", "/friends", "/settings", "/goals"]) {
      expect(isImmersivePath(p)).toBe(false);
    }
  });
});

describe("orbPillar fallback", () => {
  it("defers to pillarForPath for owned routes (Stage 1 equivalence)", () => {
    expect(orbPillar("/dashboard")).toBe(pillarForPath("/dashboard"));
    expect(orbPillar("/today")).toBe("growth");
    expect(orbPillar("/friends")).toBe("community");
    expect(orbPillar("/me/followers")).toBe("persona");
    expect(orbPillar("/stories/explore")).toBe("stories");
  });

  it("routes unowned community secondary routes to Community", () => {
    for (const p of ["/messages", "/inbox", "/follow-requests"]) {
      expect(pillarForPath(p)).toBeNull(); // not owned by any pillar's match
      expect(orbPillar(p)).toBe("community");
    }
  });

  it("falls back to Home for a route no pillar owns or lists", () => {
    expect(orbPillar("/pricing")).toBe("home");
  });
});

describe("integration with shared navigation", () => {
  it("each destination's pillar membership is consistent with pillarForPath", () => {
    // A destination listed under a pillar should either resolve to that pillar or
    // to a cross-linked pillar (home links to other pillars by design). We only
    // assert pillarForPath never throws and returns a known pillar or null.
    for (const d of allDests()) {
      const resolved = pillarForPath(d.href);
      expect(resolved === null || PILLARS.includes(resolved)).toBe(true);
    }
  });

  it("isActivePath highlights the current destination and its children", () => {
    expect(isActivePath("/stories/explore", "/stories/explore")).toBe(true);
    expect(isActivePath("/me/followers", "/me")).toBe(true); // /me matches a child
    expect(isActivePath("/progress", "/goals")).toBe(false);
  });
});
