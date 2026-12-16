import Link from "next/link";
import { ArrowLeft, BookOpen, Flame, Lock, MessageCircle, Sparkles, Trophy } from "lucide-react";
import { FaceAvatar } from "@/components/moments";
import { FollowButton, StoryGrid } from "@/components/stories";
import { MemberButton } from "@/components/member-button";
import { Card, EmptyState } from "@/components/ui";
import { requireUser } from "@/lib/db/server";
import { publicProfile } from "@/lib/server/discover";
import { authorStories } from "@/lib/server/stories";
import { getActiveOffer, isMember, membershipWith } from "@/lib/server/memberships";
import { getWallet } from "@/lib/server/coins";
import { coverBg } from "@/lib/domain/moments";
import { DIMENSION_META, type Dimension } from "@/lib/domain/dimensions";
import { getT } from "@/lib/i18n/server";
import { gateFeature, isFeatureHidden } from "@/lib/server/features";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  return { title: `@${username}` };
}

export default async function PublicProfilePage({ params }: { params: Promise<{ username: string }> }) {
  await gateFeature("discover");
  const t = await getT();
  const { user } = await requireUser();
  const { username } = await params;
  const p = await publicProfile(user.id, username);
  if (!p) {
    return (
      <div className="mx-auto max-w-lg">
        <Link href="/friends" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("Back")}</Link>
        <Card className="p-8 text-center">
          <Lock className="mx-auto mb-2 size-6 text-muted" />
          <p className="font-semibold">{t("This profile is private")}</p>
          <p className="mt-1 text-sm text-muted">{t("It isn't public, or it doesn't exist. Ask them to share their @username.")}</p>
        </Card>
      </div>
    );
  }
  const messagingOn = !p.isSelf && !(await isFeatureHidden("messaging"));
  const membersEnabled = !p.isSelf && !(await isFeatureHidden("memberships"));
  const open = !p.locked;
  const [stories, offer, member, mem, wallet] = await Promise.all([
    open ? authorStories(p.id, user.id) : Promise.resolve([]),
    membersEnabled ? getActiveOffer(p.id) : Promise.resolve(null),
    membersEnabled ? isMember(user.id, p.id) : Promise.resolve(false),
    membersEnabled ? membershipWith(user.id, p.id) : Promise.resolve(null),
    membersEnabled ? getWallet(user.id) : Promise.resolve({ coins: 0, earningsPaise: 0, lifetimePaise: 0 }),
  ]);
  const memberInfo = membersEnabled && (offer || member)
    ? { offer: offer ? { priceCoins: offer.priceCoins, blurb: offer.blurb } : null, isMember: member, canceled: mem?.status === "canceled", renewsAt: mem?.renewsAt ?? null, coins: wallet.coins }
    : null;

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <Link href="/friends" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("Back")}</Link>
      <Card className="overflow-hidden">
        <div className="h-24 w-full" style={{ background: coverBg(p.cover) }} />
        <div className="px-5 pb-5">
          <div className="-mt-10 flex items-end justify-between gap-3">
            <FaceAvatar name={p.name} emoji={p.avatar_emoji} cover={p.cover} size="xl" className="ring-4 ring-surface" />
            <div className="flex items-center gap-2 pb-1">
              {messagingOn && <Link href={`/messages/${p.id}`} aria-label={t("Message")} className="inline-flex size-9 items-center justify-center rounded-full border border-line text-ink transition hover:bg-bg active:scale-95"><MessageCircle className="size-4" /></Link>}
              {memberInfo && <MemberButton authorId={p.id} authorName={p.name} info={memberInfo} />}
              {!p.isSelf && <FollowButton authorId={p.id} following={p.isFollowing} requested={p.isRequested} isPrivate={!p.isPublic} />}
            </div>
          </div>
          <h1 className="mt-3 text-xl font-extrabold">{p.name}</h1>
          <p className="text-sm text-muted">@{p.username}{!p.isPublic ? ` · ${t("Private")}` : ""}</p>
          <div className="mt-3 flex items-center gap-5 text-sm">
            {p.locked ? (
              <>
                <span><span className="font-extrabold text-ink tabular-nums">{p.followers}</span> <span className="text-muted">{t("followers")}</span></span>
                <span><span className="font-extrabold text-ink tabular-nums">{p.following}</span> <span className="text-muted">{t("following")}</span></span>
              </>
            ) : (
              <>
                <Link href={`/u/${p.username}/followers`} className="transition hover:text-primary"><span className="font-extrabold text-ink tabular-nums">{p.followers}</span> <span className="text-muted">{t("followers")}</span></Link>
                <Link href={`/u/${p.username}/following`} className="transition hover:text-primary"><span className="font-extrabold text-ink tabular-nums">{p.following}</span> <span className="text-muted">{t("following")}</span></Link>
              </>
            )}
          </div>
          {p.bio && <p className="mt-3 text-sm leading-relaxed">{p.bio}</p>}

          {p.locked && (
            <div className="mt-5 flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-bg/60 px-4 py-7 text-center">
              <Lock className="size-6 text-muted" />
              <p className="font-bold text-ink">{t("This account is private")}</p>
              <p className="text-sm text-muted">{p.isRequested ? t("Your follow request is pending.") : t("Follow this account to see their stories and progress.")}</p>
            </div>
          )}

          {(p.level != null || p.streak != null) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {p.level != null && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-sm font-semibold">
                  <Sparkles className="size-4 text-primary" /> {t(p.level_name ?? "")} · {t("Level {0}", p.level)}
                </span>
              )}
              {p.streak != null && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sun-soft px-3 py-1.5 text-sm font-semibold text-warning">
                  <Flame className="size-4" /> {t("{0}-day streak", p.streak)}
                </span>
              )}
            </div>
          )}

          {p.areas && p.areas.length > 0 && (
            <div className="mt-4">
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">{t("Working on")}</p>
              <div className="flex flex-wrap gap-2">
                {p.areas.map((a) => (
                  <span key={a.id} className="rounded-full border border-line bg-surface px-3 py-1 text-sm">{a.emoji} {t(a.label)}</span>
                ))}
              </div>
            </div>
          )}

          {p.badges && p.badges.length > 0 && (
            <div className="mt-4">
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted"><Trophy className="size-3.5" /> {t("Badges")}</p>
              <div className="flex flex-wrap gap-1.5">
                {p.badges.slice(0, 12).map((b) => (
                  <span key={b.code} className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">{t(b.title)}</span>
                ))}
              </div>
            </div>
          )}

          {p.scores && Object.keys(p.scores).length > 0 && (
            <div className="mt-4">
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">{t("Skill scores")}</p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {(Object.entries(p.scores) as [Dimension, number][])
                  .filter(([d]) => DIMENSION_META[d])
                  .sort((a, b) => b[1] - a[1])
                  .map(([d, v]) => (
                    <div key={d} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{t(DIMENSION_META[d].label)}</span>
                      <span className="font-semibold tabular-nums">{Math.round(v)}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </Card>

      {open && (
        <div>
          <h2 className="mb-2 px-1 text-sm font-bold uppercase tracking-wide text-muted">{t("Stories")}</h2>
          <StoryGrid
            cards={stories}
            empty={<EmptyState icon={<BookOpen className="size-6" />} title={p.isSelf ? t("You haven't published yet") : t("No stories yet")} description={t("Check back soon.")} />}
          />
        </div>
      )}
    </div>
  );
}
