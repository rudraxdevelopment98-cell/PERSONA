import Link from "next/link";
import { ArrowLeft, Users } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/db/server";
import { followersList } from "@/lib/server/profilehub";
import { PeopleList } from "../people-list";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Followers" };

export default async function FollowersPage() {
  const t = await getT();
  const { user } = await requireUser();
  const people = await followersList(user.id);
  return (
    <>
      <Link href="/me" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("You")}</Link>
      <PageHeader title={t("Followers")} />
      <PeopleList people={people} emptyIcon={<Users className="size-6" />} emptyTitle={t("No followers yet")} emptyText={t("Publish stories and people who follow you will show up here.")} />
    </>
  );
}
