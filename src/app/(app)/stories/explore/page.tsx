import { BookOpen } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { ExploreGrid, WriteCta } from "@/components/stories";
import { ExploreControls } from "../explore-controls";
import { gateFeature } from "@/lib/server/features";
import { requireUser } from "@/lib/db/server";
import { discover, myStories, savedStories } from "@/lib/server/stories";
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

  return (
    <>
      <ExploreControls tabs={TABS} tab={tab} q={q} />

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
