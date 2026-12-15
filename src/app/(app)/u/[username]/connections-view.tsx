import Link from "next/link";
import { ArrowLeft, Lock, Users } from "lucide-react";
import { PersonRow } from "@/components/discover";
import { Card, EmptyState } from "@/components/ui";
import { requireUser } from "@/lib/db/server";
import { connections } from "@/lib/server/discover";
import { gateFeature } from "@/lib/server/features";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

/** Shared body for the /u/[username]/followers and /following pages. */
export async function ConnectionsView({ username, kind }: { username: string; kind: "followers" | "following" }) {
  await gateFeature("discover");
  const t = await getT();
  const { user } = await requireUser();
  const data = await connections(user.id, username, kind);

  if (!data) {
    return (
      <div className="mx-auto max-w-lg">
        <Link href="/friends" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("Back")}</Link>
        <Card className="p-8 text-center">
          <Lock className="mx-auto mb-2 size-6 text-muted" />
          <p className="font-semibold">{t("This profile is private")}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <Link href={`/u/${data.username}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" /> {data.name}</Link>
      <h1 className="text-xl font-extrabold">{kind === "followers" ? t("Followers") : t("Following")}</h1>
      {data.people.length === 0 ? (
        <EmptyState icon={<Users className="size-6" />} title={kind === "followers" ? t("No followers yet") : t("Not following anyone yet")} description={t("Public profiles show up here.")} />
      ) : (
        <div className="divide-y divide-line rounded-2xl border border-line bg-surface px-4">
          {data.people.map((p) => <PersonRow key={p.id} p={p} />)}
        </div>
      )}
    </div>
  );
}
