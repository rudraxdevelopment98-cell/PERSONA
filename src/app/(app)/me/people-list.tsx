import Link from "next/link";
import { EmptyState } from "@/components/ui";
import type { Person } from "@/lib/server/profilehub";
import { getT } from "@/lib/i18n/server";

export async function PeopleList({ people, emptyIcon, emptyTitle, emptyText }: { people: Person[]; emptyIcon?: React.ReactNode; emptyTitle: string; emptyText: string }) {
  const t = await getT();
  if (!people.length) return <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyText} />;
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
      {people.map((p) => {
        const inner = (
          <span className="flex items-center gap-3 px-4 py-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-extrabold text-ink">{p.avatar || p.name.slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold text-ink">{p.name}</span>
              {p.username && <span className="block truncate text-xs text-muted">@{p.username}</span>}
            </span>
          </span>
        );
        return (
          <li key={p.id}>
            {p.username ? <Link href={`/stories/by/${p.username}`} className="block transition hover:bg-bg">{inner}</Link> : <div>{inner}</div>}
          </li>
        );
      })}
    </ul>
  );
}
