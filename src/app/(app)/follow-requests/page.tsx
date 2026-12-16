import Link from "next/link";
import { ArrowLeft, UserPlus } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui";
import { gateFeature } from "@/lib/server/features";
import { requireUser } from "@/lib/db/server";
import { pendingFollowers } from "@/lib/server/stories";
import { getT } from "@/lib/i18n/server";
import { FollowRequestRow } from "./request-row";

export const metadata = { title: "Follow requests" };
export const dynamic = "force-dynamic";

export default async function FollowRequestsPage() {
  await gateFeature("discover");
  const t = await getT();
  const { user } = await requireUser();
  const people = await pendingFollowers(user.id);

  return (
    <div className="mx-auto max-w-lg">
      <Link href="/me" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("You")}</Link>
      <PageHeader title={t("Follow requests")} />
      {people.length === 0 ? (
        <EmptyState icon={<UserPlus className="size-6" />} title={t("No follow requests")} description={t("When someone asks to follow your private account, they'll show up here.")} />
      ) : (
        <div className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
          {people.map((p) => <FollowRequestRow key={p.id} p={p} />)}
        </div>
      )}
    </div>
  );
}
