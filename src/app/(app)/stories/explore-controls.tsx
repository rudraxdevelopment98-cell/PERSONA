"use client";

import Link from "next/link";
import { Search, X } from "lucide-react";
import { cx } from "@/components/ui";
import { useT } from "@/lib/i18n/client";

type Tab = { id: string; label: string };

/** Search bar + persistent filter chips (Instagram-style): the chips stay put
 *  under the search field, so Saved / My stories / Following are always one tap
 *  away instead of appearing only once you scroll. */
export function ExploreControls({ tabs, tab, q }: { tabs: Tab[]; tab: string; q: string }) {
  const t = useT();
  return (
    <div className="mb-5">
      <form action="/stories/explore" className="flex items-center gap-2.5 rounded-2xl border border-line bg-bg px-4 py-3 transition focus-within:border-primary/40 focus-within:bg-surface focus-within:ring-4 focus-within:ring-primary/10">
        <Search className="size-5 shrink-0 text-muted" />
        <input
          name="q"
          defaultValue={q}
          placeholder={t("Search stories")}
          className="min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:font-normal placeholder:text-muted"
        />
        {q ? (
          <Link href="/stories/explore" aria-label={t("Clear search")} className="shrink-0 rounded-full p-0.5 text-muted transition hover:text-ink">
            <X className="size-4" />
          </Link>
        ) : null}
      </form>

      <nav aria-label={t("Filter stories")} className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
        {tabs.map((x) => (
          <Link
            key={x.id}
            href={x.id === "explore" ? "/stories/explore" : `/stories/explore?tab=${x.id}`}
            aria-current={tab === x.id ? "page" : undefined}
            className={cx(
              "shrink-0 rounded-full px-4 py-2 text-[13px] font-bold transition active:scale-95",
              tab === x.id ? "bg-ink text-white shadow-sm" : "bg-primary-soft/60 text-muted hover:text-ink",
            )}
          >
            {t(x.label)}
          </Link>
        ))}
      </nav>
    </div>
  );
}
