import Link from "next/link";
import { ArrowLeft, BookOpen, Search } from "lucide-react";
import { EmptyState, PageHeader, cx } from "@/components/ui";
import { StoryGrid, WriteCta } from "@/components/stories";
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
      <Link href="/stories" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("Home")}</Link>
      <PageHeader title={t("Explore")} description={t("Discover real stories from writers across the community.")} />

      {/* search */}
      <form action="/stories/explore" className="mb-4 flex items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5">
        <Search className="size-5 shrink-0 text-muted" />
        <input name="q" defaultValue={q} placeholder={t("Search stories")} className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
      </form>

      {/* tabs */}
      <div className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {TABS.map((x) => (
          <Link key={x.id} href={`/stories/explore?tab=${x.id}`} className={cx("shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold transition", tab === x.id ? "bg-ink text-white" : "bg-surface text-muted hover:text-ink")}>
            {t(x.label)}
          </Link>
        ))}
      </div>

      <StoryGrid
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
