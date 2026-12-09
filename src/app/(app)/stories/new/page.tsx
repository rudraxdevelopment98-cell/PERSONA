import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { gateFeature } from "@/lib/server/features";
import { getUserState } from "@/lib/server/state";
import { profileAgeBand } from "@/lib/domain/identity";
import { StoryEditor } from "../editor";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Write a story" };

export default async function NewStoryPage() {
  await gateFeature("stories");
  const t = await getT();
  const { state } = await getUserState();
  return (
    <>
      <Link href="/stories" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("Stories")}</Link>
      <PageHeader title={t("Write a story")} description={t("Share a real moment or an imagined scenario. Publish free — monetization comes later.")} />
      <StoryEditor initial={null} defaultLanguage={state.profile.language} canMature={profileAgeBand(state.profile) === "adult"} />
    </>
  );
}
