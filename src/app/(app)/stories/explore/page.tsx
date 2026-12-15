import { BookOpen } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { ExploreGrid, WriteCta } from "@/components/stories";
import { PersonRow } from "@/components/discover";
import { ExploreControls } from "../explore-controls";
import { gateFeature, isFeatureHidden } from "@/lib/server/features";
import { requireUser } from "@/lib/db/server";
import { discover, myStories, savedStories } from "@/lib/server/stories";
import { searchUsers, suggestions, type PersonResult } from "@/lib/server/discover";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Explore stories" };

const TABS = [
  { id: "explore", label: "Explore" },
  { id: "new", label: "New" },
  { id: "following", label: "Following" },
  { id: "saved", label: "Saved" },
  { id: "mine", label: "My stories" },
];

export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  await gateFeature("stories");
  const t = await getT();
  const { user } = await requireUser();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const tab = q ? "explore" : TABS.some((x) => x.id === sp.tab) ? sp.tab! : "explore";

  let cards;
  if (tab === "mine") cards = await myStories(user.id);
  else if (tab === "saved") cards = await savedStories(user.id);
  else if (tab === "following") cards = await discover(user.id, { tab: "following" });
  else if (tab === "new") cards = await discover(user.id, { tab: "new", q: q || undefined });
  else cards = await discover(user.id, { tab: "explore", q: q || undefined, limit: 40 });

  // People (Instagram-style): search results when querying, suggestions when idle.
  let people: PersonResult[] = [];
  if (tab === "explore" && !(await isFeatureHidden("discover").catch(() => true))) {
    people = q ? await searchUsers(user.id, q).catch(() => []) : await suggestions(user.id, 8).catch(() => []);
  }

  return (
    <>
      <ExploreControls tabs={TABS} tab={tab} q={q} />

      {people.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-1.5 text-lg font-extrabold tracking-tight text-ink">{q ? t("People") : t("Suggested for you")}</h2>
          <div className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
            {people.map((p) => <PersonRow key={p.id} p={p} />)}
          </div>
        </section>
      )}

      {people.length > 0 && <h2 className="mb-3 text-lg font-extrabold tracking-tight text-ink">{t("Stories")}</h2>}

      <ExploreGrid
        cards={cards}
        empty={
          <EmptyState
            icon={<BookOpen className="size-6" />}
            title={tab === "mine" ? t("You haven't written a story yet") : tab === "saved" ? t("Nothing saved yet") : tab === "following" ? t("Follow writers to see them here") : q ? t("No stories found") : t("No stories yet")}
            description={tab === "mine" ? t("Turn a real moment into a story others can learn from.") : t("Check back soon, or write the first one.")}
            action={<WriteCta />}
          />
        }
      />
    </>
  );
}
