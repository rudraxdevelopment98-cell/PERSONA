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
    <div className="mb-5">
      <form action="/stories/explore" className="flex items-center gap-2.5 rounded-2xl border border-line bg-bg px-4 py-3 transition focus-within:border-primary/40 focus-within:bg-surface focus-within:ring-4 focus-within:ring-primary/10">
        <Search className="size-5 shrink-0 text-muted" />
        <input
          name="q"
          defaultValue={q}
          placeholder={t("Search stories")}
          className="min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:font-normal placeholder:text-muted"
        />
      </form>

      <div className={cx("grid transition-all duration-300 ease-out", revealed ? "mt-3 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
        <div className="overflow-hidden">
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {tabs.map((x) => (
              <Link
                key={x.id}
                href={`/stories/explore?tab=${x.id}`}
                className={cx("shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-bold transition active:scale-95", tab === x.id ? "bg-ink text-white" : "bg-primary-soft/60 text-muted hover:text-ink")}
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
