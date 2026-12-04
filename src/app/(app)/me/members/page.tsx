import Link from "next/link";
import { ArrowLeft, Crown } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Members" };

export default async function MembersPage() {
  const t = await getT();
  return (
    <>
      <Link href="/me" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("You")}</Link>
      <PageHeader title={t("Members")} description={t("Your premium subscribers.")} />
      <EmptyState icon={<Crown className="size-6" />} title={t("Memberships are coming soon")} description={t("Soon readers will be able to become paying members of your work. For now, they can unlock premium parts and tip you with coins.")} />
    </>
  );
}
