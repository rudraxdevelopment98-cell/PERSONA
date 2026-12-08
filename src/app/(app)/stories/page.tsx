import Link from "next/link";
import { BookOpen, Coins, PenLine, Search } from "lucide-react";
import { EmptyState, cx } from "@/components/ui";
import { StoryFeed, WriteCta } from "@/components/stories";
import { gateFeature } from "@/lib/server/features";
import { requireUser } from "@/lib/db/server";
import { discover } from "@/lib/server/stories";
import { getWallet } from "@/lib/server/coins";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Stories" };

const TABS = [
  { id: "foryou", label: "For you" },
  { id: "following", label: "Following" },
];

export default async function StoriesHomePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await gateFeature("stories");
  const t = await getT();
  const { user } = await requireUser();
  const sp = await searchParams;
  const tab = TABS.some((x) => x.id === sp.tab) ? sp.tab! : "foryou";

  const [wallet, cards] = await Promise.all([
    getWallet(user.id),
    discover(user.id, { tab: tab === "following" ? "following" : "trending", limit: 30 }),
  ]);

  return (
    <>
      {/* home header: feed toggle + wallet + search */}
      <div className="mb-4 flex items-center gap-2">
        <div className="flex flex-1 items-center gap-1.5">
          {TABS.map((x) => (
            <Link key={x.id} href={x.id === "foryou" ? "/stories" : `/stories?tab=${x.id}`} className={cx("rounded-full px-3.5 py-1.5 text-sm font-bold transition", tab === x.id ? "bg-ink text-white" : "bg-surface text-muted hover:text-ink")}>
              {t(x.label)}
            </Link>
          ))}
        </div>
        <Link href="/stories/wallet" aria-label={t("Wallet")} className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-2 text-sm font-bold text-ink"><Coins className="size-4 text-accent" /> {wallet.coins}</Link>
        <Link href="/stories/explore" aria-label={t("Explore")} className="inline-flex size-9 items-center justify-center rounded-full bg-primary-soft text-ink"><Search className="size-5" /></Link>
      </div>

      <StoryFeed
        cards={cards}
        empty={
          <EmptyState
            icon={<BookOpen className="size-6" />}
            title={tab === "following" ? t("Follow writers to see them here") : t("No stories yet")}
            description={tab === "following" ? t("Find writers in Explore, then their new stories show up here.") : t("Be the first to share a real moment.")}
            action={
              <div className="flex flex-col items-center gap-2">
                <WriteCta />
                <Link href="/stories/explore" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary"><Search className="size-4" /> {t("Explore stories")}</Link>
              </div>
            }
          />
        }
      />

      {/* mobile floating write button */}
      <Link href="/stories/new" aria-label={t("Write a story")} className="fixed bottom-20 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-3 text-sm font-bold text-white shadow-raised transition active:scale-95 lg:hidden">
        <PenLine className="size-4" /> {t("Write")}
      </Link>
    </>
  );
}
