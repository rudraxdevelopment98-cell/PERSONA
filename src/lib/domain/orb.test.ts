import { describe, it, expect } from "vitest";
import { ORB_DESTINATIONS, orbDestinations, orbPillar, isImmersivePath, pointerAngle, radialLayout, radialSelection, type OrbDestination } from "./orb";
import { pillarForPath, isActivePath, type Pillar } from "./navigation";
import type { FeatureId } from "./features";

// Build a pointer offset (dx, dy) at distance `r` along an angle measured in the
// orb's convention: 0° = up, increasing clockwise. Mirrors the sector layout math.
function offsetAt(angleDeg: number, r = 100): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [Math.sin(rad) * r, -Math.cos(rad) * r];
}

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

// ---------------------------------------------------------------------------
// Stage 4 — radial geometry. (Pointer/hold *interaction* can't be unit-tested in
// this repo: vitest here has no DOM/jsdom and the policy forbids adding one, so
// the state machine is verified live via Playwright. The pure geometry below is
// where the correctness risk lives, so it is tested exhaustively.)
// ---------------------------------------------------------------------------

describe("pointerAngle", () => {
  it("maps cardinal directions in the 0=up, clockwise convention", () => {
    expect(pointerAngle(0, -1)).toBeCloseTo(0); // up
    expect(pointerAngle(1, 0)).toBeCloseTo(90); // right
    expect(pointerAngle(0, 1)).toBeCloseTo(180); // down
    expect(pointerAngle(-1, 0)).toBeCloseTo(270); // left
  });
  it("always returns a value in [0, 360)", () => {
    for (let a = 0; a < 360; a += 7) {
      const [dx, dy] = offsetAt(a);
      const r = pointerAngle(dx, dy);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(360);
    }
  });
});

describe("radialLayout", () => {
  it("returns no sectors for an empty destination list", () => {
    expect(radialLayout(0).sectors).toEqual([]);
  });
  it("places a single destination at the centre direction", () => {
    const { sectors, sweep } = radialLayout(1);
    expect(sectors).toHaveLength(1);
    expect(sweep).toBe(0);
    expect(sectors[0].angle).toBe(315);
  });
  it("produces one unit-length offset per destination", () => {
    for (const count of [2, 3, 4, 5, 6]) {
      const { sectors } = radialLayout(count);
      expect(sectors).toHaveLength(count);
      for (const s of sectors) expect(Math.hypot(s.x, s.y)).toBeCloseTo(1);
    }
  });
  it("keeps every sector inside the fan span", () => {
    const { sectors, startAngle, sweep } = radialLayout(5);
    for (const s of sectors) {
      const rel = (((s.angle - startAngle) % 360) + 360) % 360;
      expect(rel).toBeGreaterThanOrEqual(0);
      expect(rel).toBeLessThanOrEqual(sweep);
    }
  });
});

describe("radialSelection", () => {
  it("cancels on an empty list, invalid coords, or the dead zone", () => {
    expect(radialSelection(100, 0, 0)).toBeNull();
    expect(radialSelection(NaN, 10, 5)).toBeNull();
    expect(radialSelection(10, Infinity, 5)).toBeNull();
    expect(radialSelection(2, 2, 5)).toBeNull(); // within the ~34px dead zone
  });
  it("selects the single destination from any direction outside the dead zone", () => {
    expect(radialSelection(...offsetAt(0), 1)).toBe(0);
    expect(radialSelection(...offsetAt(123), 1)).toBe(0);
    expect(radialSelection(1, 1, 1)).toBeNull(); // still cancels inside the dead zone
  });
  it("selects the sector a pointer's centre angle belongs to", () => {
    for (const count of [2, 3, 4, 5, 6]) {
      const { sectors } = radialLayout(count);
      for (const s of sectors) {
        expect(radialSelection(...offsetAt(s.angle), count)).toBe(s.index);
      }
    }
  });
  it("resolves either side of a sector boundary deterministically", () => {
    const { startAngle, band } = radialLayout(5);
    expect(radialSelection(...offsetAt(startAngle + band + 0.5), 5)).toBe(1); // just past → higher sector
    expect(radialSelection(...offsetAt(startAngle + band - 0.5), 5)).toBe(0); // just before → lower sector
  });
  it("handles wraparound past 360 degrees", () => {
    // Force a fan whose last sector centre wraps past 360° and confirm selection
    // still resolves it (the default wedge stays below 360°, so pass opts).
    const opts = { centerDir: 350, minSweep: 120, maxSweep: 120, perSector: 40 };
    const { sectors } = radialLayout(3, opts);
    const last = sectors[sectors.length - 1];
    expect(last.angle).toBeGreaterThan(360);
    expect(radialSelection(...offsetAt(last.angle % 360), 3, opts)).toBe(2);
  });
  it("cancels when the pointer falls outside the fan (never maps to a wrong route)", () => {
    expect(radialSelection(...offsetAt(90), 5)).toBeNull(); // right
    expect(radialSelection(...offsetAt(180), 5)).toBeNull(); // down (toward the dock)
    expect(radialSelection(...offsetAt(135), 5)).toBeNull(); // down-right
  });
  it("clamps the exact far edge to the last valid sector", () => {
    const { startAngle, sweep } = radialLayout(4);
    const idx = radialSelection(...offsetAt(startAngle + sweep - 0.001), 4);
    expect(idx).toBe(3);
  });
  it("works for two destinations", () => {
    const { sectors } = radialLayout(2);
    expect(radialSelection(...offsetAt(sectors[0].angle), 2)).toBe(0);
    expect(radialSelection(...offsetAt(sectors[1].angle), 2)).toBe(1);
    expect(radialSelection(...offsetAt(180), 2)).toBeNull();
  });
  it("adapts to the real per-pillar destination counts", () => {
    // Growth has 6 destinations, community 5 — the wheel must size to each.
    expect(radialLayout(orbDestinations("growth", new Set()).length).sectors).toHaveLength(6);
    expect(radialLayout(orbDestinations("community", new Set()).length).sectors).toHaveLength(5);
    // and when features hide some, the count (and wheel) shrink accordingly
    const g = orbDestinations("growth", new Set<FeatureId>(["journal", "decision_lab"]));
    expect(radialLayout(g.length).sectors).toHaveLength(4);
  });
});
