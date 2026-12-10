/** Launch feature flags. Each of these user-facing areas can be hidden for launch
 *  and unhidden later from the admin panel. Core flows (dashboard, today's session,
 *  assessment, progress, settings, pricing, inbox) are intentionally NOT listed here —
 *  they can never be hidden. `routes` are the path prefixes a hidden feature blocks. */

export type FeatureId =
  | "coach"
  | "calm"
  | "decision_lab"
  | "communication_lab"
  | "journal"
  | "circles"
  | "races"
  | "messaging"
  | "goals"
  | "cockpit"
  | "discover"
  | "stories"
  | "memberships"
  | "sponsors";

export type FeatureDef = {
  id: FeatureId;
  label: string;
  group: "Practice" | "Social" | "Growth" | "Monetization";
  description: string;
  routes: string[];
  /** Hidden by default until an admin turns it on (not launch-ready / needs content). */
  defaultHidden?: boolean;
};

export const FEATURES: FeatureDef[] = [
  { id: "coach", label: "AI Coach", group: "Practice", description: "One-to-one AI coaching chat.", routes: ["/coach"] },
  { id: "calm", label: "Calm Corner", group: "Practice", description: "Breathing and grounding exercises.", routes: ["/calm"] },
  { id: "decision_lab", label: "Decision Lab", group: "Practice", description: "Practice judgement calls on scenarios.", routes: ["/decision-lab"] },
  { id: "communication_lab", label: "Communication Lab", group: "Practice", description: "Rehearse real conversations with voice.", routes: ["/communication-lab"] },
  { id: "journal", label: "Journal", group: "Growth", description: "Private written reflection.", routes: ["/journal"] },
  { id: "goals", label: "Growth goals", group: "Growth", description: "Set target strength per skill.", routes: ["/goals"] },
  { id: "cockpit", label: "Personality cockpit", group: "Growth", description: "The futuristic multi-node target controller.", routes: ["/goals/cockpit"] },
  { id: "circles", label: "Circles", group: "Social", description: "Small private groups with shared progress.", routes: ["/circles"] },
  { id: "races", label: "Races", group: "Social", description: "Timed friendly competitions.", routes: ["/races"] },
  { id: "discover", label: "Discover people", group: "Social", description: "Search users and see suggestions.", routes: ["/u"] },
  { id: "messaging", label: "Direct messages", group: "Social", description: "Instagram-style 1:1 chat. Messages from people you don't follow go to message requests.", routes: ["/messages"] },
  { id: "stories", label: "PERSONA Stories", group: "Social", description: "Creator library: people write & publish their own stories, others read. (Monetization comes later.)", routes: ["/stories"], defaultHidden: true },
  { id: "memberships", label: "Creator memberships", group: "Monetization", description: "Readers pay a creator a monthly coin membership to read all their premium parts; the creator keeps 70%.", routes: [] },
  { id: "sponsors", label: "Sponsors & advertising", group: "Monetization", description: "Sponsor cards in-app and the public “advertise with us” page.", routes: ["/advertise"], defaultHidden: true },
];

export const FEATURE_IDS = FEATURES.map((f) => f.id);
export const FEATURE_BY_ID = Object.fromEntries(FEATURES.map((f) => [f.id, f])) as Record<FeatureId, FeatureDef>;
export const isFeatureId = (s: string): s is FeatureId => (FEATURE_IDS as string[]).includes(s);

/** The effective default hidden set (used before an admin has saved anything). */
export const DEFAULT_HIDDEN: FeatureId[] = FEATURES.filter((f) => f.defaultHidden).map((f) => f.id);

/** The feature a path belongs to (longest matching route prefix), or null for a core path. */
export function featureForPath(path: string): FeatureId | null {
  let best: { id: FeatureId; len: number } | null = null;
  for (const f of FEATURES) {
    for (const r of f.routes) {
      if ((path === r || path.startsWith(`${r}/`)) && (!best || r.length > best.len)) best = { id: f.id, len: r.length };
    }
  }
  return best?.id ?? null;
}
