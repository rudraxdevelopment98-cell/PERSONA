import Link from "next/link";
import { BookOpen, Coins, PenLine, Search } from "lucide-react";
import { EmptyState, PageHeader, cx } from "@/components/ui";
import { StoryGrid, WriteCta } from "@/components/stories";
import { gateFeature } from "@/lib/server/features";
import { requireUser } from "@/lib/db/server";
import { discover, myStories, savedStories } from "@/lib/server/stories";
import { getWallet } from "@/lib/server/coins";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Stories" };

const TABS = [
  { id: "foryou", label: "For you" },
  { id: "new", label: "New" },
  { id: "following", label: "Following" },
  { id: "saved", label: "Saved" },
  { id: "mine", label: "My stories" },
];

export default async function StoriesPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  await gateFeature("stories");
  const t = await getT();
  const { user } = await requireUser();
  const sp = await searchParams;
  const tab = TABS.some((x) => x.id === sp.tab) ? sp.tab! : "foryou";
  const q = (sp.q ?? "").trim().slice(0, 60);

  const wallet = await getWallet(user.id);
  let cards;
  if (tab === "mine") cards = await myStories(user.id);
  else if (tab === "saved") cards = await savedStories(user.id);
  else if (tab === "following") cards = await discover(user.id, { tab: "following" });
  else cards = await discover(user.id, { tab: tab === "new" ? "new" : "trending", q: q || undefined });

  return (
    <>
      <PageHeader
        title={t("Stories")}
        description={t("Real moments, written by people like you. Read, follow and write your own.")}
        action={
          <div className="flex items-center gap-2">
            <Link href="/stories/wallet" className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-2 text-sm font-bold text-ink"><Coins className="size-4 text-accent" /> {wallet.coins}</Link>
            <Link href="/stories/new" className="hidden items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white sm:inline-flex"><PenLine className="size-4" /> {t("Write")}</Link>
          </div>
        }
      />

      {/* search */}
      <form action="/stories" className="mb-4 flex items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5">
        <Search className="size-5 shrink-0 text-muted" />
        <input name="q" defaultValue={q} placeholder={t("Search stories")} className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
        <input type="hidden" name="tab" value={q ? "foryou" : tab} />
      </form>

      {/* tabs */}
      <div className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {TABS.map((x) => (
          <Link key={x.id} href={`/stories?tab=${x.id}`} className={cx("shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold transition", tab === x.id ? "bg-ink text-white" : "bg-surface text-muted hover:text-ink")}>
            {t(x.label)}
          </Link>
        ))}
      </div>

      <div className="sm:hidden"><div className="mb-4"><WriteCta /></div></div>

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
