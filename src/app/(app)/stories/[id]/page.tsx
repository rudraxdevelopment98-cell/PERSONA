import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { gateFeature } from "@/lib/server/features";
import { requireUser } from "@/lib/db/server";
import { getForRead, listComments } from "@/lib/server/stories";
import { Reader } from "./reader";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const { user } = await requireUser();
    const s = await getForRead(user.id, id);
    return { title: s?.title ?? "Story" };
  } catch {
    return { title: "Story" };
  }
}

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  await gateFeature("stories");
  const t = await getT();
  const { id } = await params;
  const { user } = await requireUser();
  const story = await getForRead(user.id, id);
  if (!story) notFound();
  const comments = story.status === "published" ? await listComments(user.id, id) : [];

  return (
    <>
      <Link href="/stories" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("Stories")}</Link>
      <Reader story={story} comments={comments} canComment={!story.isAuthor} />
    </>
  );
}
