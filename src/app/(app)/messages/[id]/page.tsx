import { notFound } from "next/navigation";
import { gateFeature } from "@/lib/server/features";
import { requireUser } from "@/lib/db/server";
import { getThread } from "@/lib/server/messaging";
import { MessageThread } from "../thread";

export const metadata = { title: "Chat" };
export const dynamic = "force-dynamic";

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  await gateFeature("messaging");
  const { id } = await params;
  const { user } = await requireUser();
  const thread = await getThread(user.id, id);
  if (!thread) notFound();
  return <MessageThread thread={thread} />;
}
