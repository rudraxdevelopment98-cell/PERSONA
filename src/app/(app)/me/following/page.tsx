import Link from "next/link";
import { ArrowLeft, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/db/server";
import { followingList } from "@/lib/server/profilehub";
import { PeopleList } from "../people-list";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Following" };

export default async function FollowingPage() {
  const t = await getT();
  const { user } = await requireUser();
  const people = await followingList(user.id);
  return (
    <>
      <Link href="/me" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("You")}</Link>
      <PageHeader title={t("Following")} />
      <PeopleList people={people} emptyIcon={<UserPlus className="size-6" />} emptyTitle={t("Not following anyone yet")} emptyText={t("Follow writers from Stories to see them here.")} />
    </>
  );
}
