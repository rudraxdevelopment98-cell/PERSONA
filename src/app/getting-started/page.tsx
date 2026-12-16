import { redirect } from "next/navigation";
import { getUserState } from "@/lib/server/state";
import { isProfileComplete } from "@/lib/domain/identity";
import { getDiscovery, isOnboarded, popularProfiles, suggestions, type PersonResult } from "@/lib/server/discover";
import { getProfileCard } from "@/lib/server/moments";
import { homeDest, isFeatureHidden } from "@/lib/server/features";
import { GettingStarted } from "./getting-started";

export const metadata = { title: "Set up your profile" };
export const dynamic = "force-dynamic";

/** First-run profile wizard: avatar, username/privacy, bio, follow people.
 *  Lives outside the (app) group so the app shell doesn't wrap it. */
export default async function GettingStartedPage() {
  const { state, user } = await getUserState();
  // Identity (name/gender/dob) comes first.
  if (!isProfileComplete(state.profile)) redirect("/onboarding");
  // Only shown once.
  if (await isOnboarded(user.id)) redirect(await homeDest());

  const discoverHidden = await isFeatureHidden("discover").catch(() => true);
  const [disc, card] = await Promise.all([getDiscovery(user.id), getProfileCard(user.id)]);
  let people: PersonResult[] = [];
  if (!discoverHidden) {
    people = await suggestions(user.id, 8).catch(() => []);
    if (people.length < 4) {
      const extra = await popularProfiles(user.id, 10).catch(() => []);
      const seen = new Set(people.map((p) => p.id));
      people = [...people, ...extra.filter((p) => !seen.has(p.id))].slice(0, 10);
    }
  }

  return (
    <GettingStarted
      name={state.profile.display_name || "You"}
      current={{ username: disc.username, isPublic: disc.isPublic, items: disc.items, bio: card.bio, avatar: card.avatar_emoji, cover: card.cover }}
      people={people}
      showFollow={!discoverHidden}
    />
  );
}
