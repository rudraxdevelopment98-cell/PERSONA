import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, MessageCircle } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { StoryGrid, FollowButton, StoryCover } from "@/components/stories";
import { MemberButton } from "@/components/member-button";
import { gateFeature, isFeatureHidden } from "@/lib/server/features";
import { requireUser } from "@/lib/db/server";
import { authorByUsername, authorStories } from "@/lib/server/stories";
import { getActiveOffer, isMember, membershipWith } from "@/lib/server/memberships";
import { getWallet } from "@/lib/server/coins";
import { getPool } from "@/lib/db/pool";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Author" };

export default async function AuthorPage({ params }: { params: Promise<{ username: string }> }) {
  await gateFeature("stories");
  const t = await getT();
  const { username } = await params;
  const { user } = await requireUser();
  const author = await authorByUsername(username);
  if (!author) notFound();
  const [stories, followRows] = await Promise.all([
    authorStories(author.id, user.id),
    getPool().query("select 1 from public.story_follows where follower_id = $1 and author_id = $2", [user.id, author.id]),
  ]);
  const following = followRows.rows.length > 0;
  const isMe = author.id === user.id;

  const membersEnabled = !isMe && !(await isFeatureHidden("memberships"));
  const messagingOn = !isMe && !(await isFeatureHidden("messaging"));
  const [offer, member, mem, wallet] = await Promise.all([
    membersEnabled ? getActiveOffer(author.id) : Promise.resolve(null),
    membersEnabled ? isMember(user.id, author.id) : Promise.resolve(false),
    membersEnabled ? membershipWith(user.id, author.id) : Promise.resolve(null),
    membersEnabled ? getWallet(user.id) : Promise.resolve({ coins: 0, earningsPaise: 0, lifetimePaise: 0 }),
  ]);
  const memberInfo = membersEnabled && (offer || member)
    ? { offer: offer ? { priceCoins: offer.priceCoins, blurb: offer.blurb } : null, isMember: member, canceled: mem?.status === "canceled", renewsAt: mem?.renewsAt ?? null, coins: wallet.coins }
    : null;

  return (
    <>
      <Link href="/stories" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("Stories")}</Link>
      <StoryCover cover={author.cover} className="h-24 rounded-2xl" />
      <div className="-mt-8 px-4">
        <div className="flex items-end gap-3">
          <span className="flex size-16 items-center justify-center rounded-2xl border-4 border-surface bg-primary-soft text-2xl font-extrabold text-ink">{author.avatar || author.name.slice(0, 1).toUpperCase()}</span>
          <div className="flex-1 pb-1">
            <h1 className="text-xl font-extrabold text-ink">{author.name}</h1>
            {author.username && <p className="text-sm text-muted">@{author.username}</p>}
          </div>
          {!isMe && (
            <div className="flex items-center gap-2">
              {messagingOn && <Link href={`/messages/${author.id}`} aria-label={t("Message")} className="inline-flex items-center gap-1.5 rounded-full border-2 border-line px-3.5 py-1.5 text-sm font-bold text-ink transition hover:bg-bg active:scale-95"><MessageCircle className="size-4" /> {t("Message")}</Link>}
              {memberInfo && <MemberButton authorId={author.id} authorName={author.name} info={memberInfo} />}
              <FollowButton authorId={author.id} following={following} />
            </div>
          )}
        </div>
        {author.bio && <p className="mt-3 text-sm text-ink">{author.bio}</p>}
        <p className="mt-2 text-xs font-semibold text-muted">{t("{0} followers", author.followers)} · {t("{0} stories", stories.length)}</p>
      </div>

      <div className="mt-6">
        <StoryGrid cards={stories} empty={<EmptyState icon={<BookOpen className="size-6" />} title={isMe ? t("You haven't published yet") : t("No stories yet")} description={t("Check back soon.")} />} />
      </div>
    </>
  );
}

export const dynamic = "force-dynamic";
