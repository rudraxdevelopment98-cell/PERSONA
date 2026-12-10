import { PageHeader } from "@/components/ui";
import { gateFeature } from "@/lib/server/features";
import { requireUser } from "@/lib/db/server";
import { listThreads, listRequests } from "@/lib/server/messaging";
import { getT } from "@/lib/i18n/server";
import { MessagesInbox } from "./inbox";

export const metadata = { title: "Messages" };
export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  await gateFeature("messaging");
  const t = await getT();
  const { user } = await requireUser();
  const [threads, requests] = await Promise.all([listThreads(user.id), listRequests(user.id)]);
  return (
    <>
      <PageHeader title={t("Messages")} />
      <MessagesInbox threads={threads} requests={requests} />
    </>
  );
}
