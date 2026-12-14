import { Skeleton } from "@/components/skeleton";

export default function Loading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading">
      <div className="space-y-2 pt-1">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-7 w-3/5" />
      </div>
      <Skeleton className="h-36 w-full rounded-[28px]" />
      {[0, 1].map((s) => (
        <div key={s} className="space-y-3">
          <Skeleton className="h-6 w-1/4" />
          <div className="grid gap-2.5 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[72px] w-full rounded-3xl" />)}
          </div>
        </div>
      ))}
    </div>
  );
}
