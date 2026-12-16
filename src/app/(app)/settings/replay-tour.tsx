"use client";

import { useRouter } from "next/navigation";
import { ChevronRight, Compass } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { TOUR_KEY } from "@/components/feature-tour";

/** Settings row that clears the "tour seen" flag and reopens the home feed,
 *  where the first-run guided tour starts again. */
export function ReplayTourRow() {
  const t = useT();
  const router = useRouter();
  const replay = () => {
    try {
      localStorage.removeItem(TOUR_KEY);
    } catch {
      /* ignore */
    }
    router.push("/stories");
  };
  return (
    <button type="button" onClick={replay} className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-bg">
      <Compass className="size-5 shrink-0 text-muted" />
      <span className="flex-1 text-sm font-medium">{t("Replay app tour")}</span>
      <ChevronRight className="size-4 shrink-0 text-muted" />
    </button>
  );
}
