"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { cx } from "@/components/ui";
import { useT } from "@/lib/i18n/client";

type Tab = { id: string; label: string };

/** Compact Explore controls: a slim search bar, with the filter tags kept out of
 *  the way until the reader scrolls down a little — so the grid leads. */
export function ExploreControls({ tabs, tab, q }: { tabs: Tab[]; tab: string; q: string }) {
  const t = useT();
  // If a filter other than the default is active, show the tags straight away.
  const [revealed, setRevealed] = useState(tab !== "explore" || Boolean(q));

  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY > 72) setRevealed(true);
      else if (tab === "explore" && !q) setRevealed(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [tab, q]);

  return (
    <div className="mb-4">
      <form action="/stories/explore" className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2">
        <Search className="size-4 shrink-0 text-muted" />
        <input
          name="q"
          defaultValue={q}
          placeholder={t("Search stories")}
          className="min-w-0 flex-1 bg-transparent text-sm font-medium outline-none placeholder:font-normal placeholder:text-muted"
        />
      </form>

      <div className={cx("grid transition-all duration-300 ease-out", revealed ? "mt-3 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
        <div className="overflow-hidden">
          <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
            {tabs.map((x) => (
              <Link
                key={x.id}
                href={`/stories/explore?tab=${x.id}`}
                className={cx("shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-bold transition", tab === x.id ? "bg-ink text-white" : "bg-surface text-muted hover:text-ink")}
              >
                {t(x.label)}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
