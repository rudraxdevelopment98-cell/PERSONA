import Link from "next/link";
import { ArrowLeft, Crown, Users } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/db/server";
import { isFeatureHidden } from "@/lib/server/features";
import { myMembers, myMemberships } from "@/lib/server/memberships";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Members" };

function Row({ name, username, avatar, right }: { name: string; username: string | null; avatar: string | null; right: string }) {
  const inner = (
    <span className="flex items-center gap-3 px-4 py-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-extrabold text-ink">{avatar || name.slice(0, 1).toUpperCase()}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold text-ink">{name}</span>
        {username && <span className="block truncate text-xs text-muted">@{username}</span>}
      </span>
      <span className="shrink-0 text-xs font-semibold text-muted">{right}</span>
    </span>
  );
  return username ? <Link href={`/stories/by/${username}`} className="block transition hover:bg-bg">{inner}</Link> : <div>{inner}</div>;
}

export default async function MembersPage() {
  const t = await getT();
  const { user } = await requireUser();
  const hidden = await isFeatureHidden("memberships");

  if (hidden) {
    return (
      <>
        <Link href="/me" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("You")}</Link>
        <PageHeader title={t("Members")} description={t("Your premium subscribers.")} />
        <EmptyState icon={<Crown className="size-6" />} title={t("Memberships are coming soon")} description={t("Soon readers will be able to become paying members of your work. For now, they can unlock premium parts and tip you with coins.")} />
      </>
    );
  }

  const [members, supporting] = await Promise.all([myMembers(user.id), myMemberships(user.id)]);

  return (
    <>
      <Link href="/me" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("You")}</Link>
      <PageHeader title={t("Members")} description={t("People who support your writing, and the writers you support.")} />

      <h2 className="mb-2 mt-2 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-muted"><Users className="size-4" /> {t("Your members")}</h2>
      {members.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {members.map((m) => (
            <li key={m.memberId}><Row name={m.name} username={m.username} avatar={m.avatar} right={m.status === "canceled" ? t("Ending") : t("{0}/mo", m.priceCoins)} /></li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={<Crown className="size-6" />} title={t("No members yet")} description={t("Turn on membership from your earnings page, then share your stories.")} />
      )}

      <h2 className="mb-2 mt-6 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-muted"><Crown className="size-4" /> {t("Writers you support")}</h2>
      {supporting.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {supporting.map((s) => (
            <li key={s.authorId}><Row name={s.name} username={s.username} avatar={s.avatar} right={s.status === "canceled" ? t("Ending") : t("{0}/mo", s.priceCoins)} /></li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-line bg-surface px-4 py-6 text-center text-sm text-muted">{t("You're not a member of any writer yet.")}</p>
      )}
    </>
  );
}
