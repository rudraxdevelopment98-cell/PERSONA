import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { gateFeature, isFeatureHidden } from "@/lib/server/features";
import { requireUser } from "@/lib/db/server";
import { getForRead, listComments } from "@/lib/server/stories";
import { getPlan } from "@/lib/server/plan";
import { getWallet, unlockedParts, premiumRead } from "@/lib/server/coins";
import { getActiveOffer, isMember, membershipWith } from "@/lib/server/memberships";
import { UNLOCK_COST, TIP_OPTIONS } from "@/lib/domain/coins";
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

  const published = story.status === "published";
  const pro = published && !story.isAuthor ? (await getPlan(user.id)).plan === "pro" : false;
  const membersEnabled = !(await isFeatureHidden("memberships"));
  const canBeMember = membersEnabled && published && !story.isAuthor && !pro;

  const [comments, wallet, unlocked, member, offer, myMembership] = await Promise.all([
    published ? listComments(user.id, id) : Promise.resolve([]),
    getWallet(user.id),
    published && !story.isAuthor && !pro ? unlockedParts(user.id, id) : Promise.resolve(new Set<string>()),
    canBeMember ? isMember(user.id, story.author.id) : Promise.resolve(false),
    canBeMember ? getActiveOffer(story.author.id) : Promise.resolve(null),
    canBeMember ? membershipWith(user.id, story.author.id) : Promise.resolve(null),
  ]);

  // Pro readers unlock premium parts free; credit the author a small premium-pool share (idempotent).
  if (pro) await Promise.all(story.parts_list.filter((p) => p.isLocked).map((p) => premiumRead(user.id, p.id).catch(() => {})));

  const parts = story.parts_list.map((p) => {
    // Members of the author read all of that author's premium parts free.
    const access = story.isAuthor || pro || member || !p.isLocked || unlocked.has(p.id);
    return { id: p.id, idx: p.idx, title: p.title, isLocked: p.isLocked, locked: p.isLocked && !access, body: access ? p.body : "" };
  });

  const membership = canBeMember
    ? {
        enabled: true,
        isMember: member,
        offer: offer ? { priceCoins: offer.priceCoins, blurb: offer.blurb } : null,
        renewsAt: myMembership?.renewsAt ?? null,
        canceled: myMembership?.status === "canceled",
      }
    : null;

  return (
    <>
      <Link href="/stories" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("Stories")}</Link>
      <Reader story={story} parts={parts} comments={comments} canComment={!story.isAuthor} coins={wallet.coins} unlockCost={UNLOCK_COST} tipOptions={[...TIP_OPTIONS]} membership={membership} />
    </>
  );
}
