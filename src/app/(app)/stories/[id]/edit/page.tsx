import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { gateFeature } from "@/lib/server/features";
import { requireUser } from "@/lib/db/server";
import { getUserState } from "@/lib/server/state";
import { getForRead } from "@/lib/server/stories";
import { profileAgeBand } from "@/lib/domain/identity";
import { StoryEditor } from "../../editor";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Edit story" };

export default async function EditStoryPage({ params }: { params: Promise<{ id: string }> }) {
  await gateFeature("stories");
  const t = await getT();
  const { id } = await params;
  const { user } = await requireUser();
  const { state } = await getUserState();
  const story = await getForRead(user.id, id);
  if (!story || !story.isAuthor) notFound();

  const initial = {
    id: story.id,
    title: story.title,
    summary: story.summary ?? "",
    cover: story.cover,
    language: story.language,
    tags: story.tags,
    kind: story.kind,
    rating: story.rating,
    parts: story.parts_list.map((p) => ({ id: p.id, title: p.title ?? "", body: p.body, isLocked: p.isLocked })),
  };
  const canMature = profileAgeBand(state.profile) === "adult";

  return (
    <>
      <Link href={`/stories/${id}`} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("Back to story")}</Link>
      <PageHeader title={t("Edit story")} />
      <StoryEditor initial={initial} defaultLanguage={state.profile.language} canMature={canMature} />
    </>
  );
}
