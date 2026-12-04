import Link from "next/link";
import { BookOpen, ChevronRight, ClipboardList, Fingerprint, Gem, Map, NotebookPen, PenLine, Settings, Trophy, Users } from "lucide-react";
import { isAdmin } from "@/lib/server/admin";
import { Card, IconTile, ProgressBar, cx } from "@/components/ui";
import { getGamification } from "@/lib/server/gamification";
import { getUserState } from "@/lib/server/state";
import { getProfileCard } from "@/lib/server/moments";
import { getDiscovery } from "@/lib/server/discover";
import { profileStats } from "@/lib/server/profilehub";
import { authorStories } from "@/lib/server/stories";
import { isFeatureHidden } from "@/lib/server/features";
import { FaceAvatar } from "@/components/moments";
import { StoryGrid } from "@/components/stories";
import { coverBg } from "@/lib/domain/moments";
import { AnimatedNumber } from "@/components/motion";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "You" };

const QUICK = [
  { href: "/achievements", label: "Achievements", icon: Trophy, tone: "sun" as const },
  { href: "/journal", label: "Journal", icon: NotebookPen, tone: "sky" as const },
  { href: "/me/persona", label: "My persona", icon: Fingerprint, tone: "primary" as const },
  { href: "/programme", label: "90-day plan", icon: Map, tone: "accent" as const },
  { href: "/assessment", label: "Assessment", icon: ClipboardList, tone: "coral" as const },
  { href: "/pricing", label: "Plan & Pro", icon: Gem, tone: "sun" as const },
];

export default async function MePage() {
  const t = await getT();
  const [{ state, user }, { stats, level }] = await Promise.all([getUserState(), getGamification()]);
  const name = state.profile.display_name || state.email?.split("@")[0] || "You";
  const [card, disc, rel, admin, storiesHidden] = await Promise.all([
    getProfileCard(user.id),
    getDiscovery(user.id),
    profileStats(user.id),
    isAdmin(user.id).catch(() => false),
    isFeatureHidden("stories"),
  ]);
  const myStories = storiesHidden ? [] : await authorStories(user.id);

  const STATS = [
    { href: "/me/followers", label: "Followers", value: rel.followers },
    { href: "/me/following", label: "Following", value: rel.following },
    { href: "/friends", label: "Friends", value: rel.friends },
    { href: "/me/members", label: "Members", value: rel.members },
  ];

  return (
    <>
      {/* profile header */}
      <Card className="mb-5 overflow-hidden">
        <div className="relative h-20" style={{ background: coverBg(card.cover) }}>
          <Link href="/settings" aria-label={t("Settings")} className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur transition hover:bg-black/40">
            <Settings className="size-5" />
          </Link>
        </div>
        <div className="p-5 pt-0">
          <div className="flex items-end gap-4">
            <Link href="/friends/profile" aria-label={t("Edit profile card")} className="-mt-9 shrink-0 rounded-full bg-surface p-1">
              <FaceAvatar name={name} emoji={card.avatar_emoji} cover={card.cover} size="lg" />
            </Link>
            <div className="min-w-0 pt-2">
              <p className="truncate text-xl font-extrabold">{name}</p>
              <p className="truncate text-sm text-muted">{disc.username ? `@${disc.username}` : t("Level {0} · {1}", level.level, t(level.name))}</p>
            </div>
            <Link href="/friends/profile" className="mb-1 ml-auto shrink-0 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-bold text-ink">{t("Edit")}</Link>
          </div>
          {card.bio && <p className="mt-3 text-sm">{card.bio}</p>}

          {/* follow graph */}
          <div className="mt-4 grid grid-cols-4 overflow-hidden rounded-2xl border border-line">
            {STATS.map((s, i) => (
              <Link key={s.label} href={s.href} className={cx("flex flex-col items-center py-2.5 transition hover:bg-bg", i > 0 && "border-l border-line")}>
                <span className="text-lg font-extrabold tabular-nums"><AnimatedNumber value={s.value} /></span>
                <span className="text-[11px] font-semibold text-muted">{t(s.label)}</span>
              </Link>
            ))}
          </div>
        </div>
      </Card>

      {/* your stories / books */}
      {!storiesHidden && (
        <section className="mb-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-bold">{t("Your stories")}</h2>
            <Link href="/stories?tab=mine" className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><PenLine className="size-4" /> {t("Write")}</Link>
          </div>
          {myStories.length > 0 ? (
            <StoryGrid cards={myStories} />
          ) : (
            <Link href="/stories/new" className="flex items-center gap-3 rounded-2xl border border-dashed border-line p-4 text-sm text-muted hover:border-accent/50">
              <BookOpen className="size-5 text-accent" /> {t("Publish your first story — others can read, follow and support you.")}
            </Link>
          )}
        </section>
      )}

      {/* level / streak */}
      <Card className="mb-5 p-5">
        <div className="grid grid-cols-3 text-center">
          {[
            { v: stats.xp, l: "XP", flame: false },
            { v: stats.streak, l: "Day streak", flame: stats.streak > 0 },
            { v: stats.sessionsCompleted, l: "Sessions", flame: false },
          ].map((s) => (
            <div key={s.l}>
              <p className="text-xl font-extrabold tabular-nums">{s.flame && <span className="flame mr-0.5 inline-block">🔥</span>}<AnimatedNumber value={s.v} /></p>
              <p className="text-xs text-muted">{t(s.l)}</p>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <div className="mb-1 flex justify-between text-xs text-muted">
            <span>{t("Level {0}", level.level)}</span>
            <span>{level.toNext}{" "}{t("XP to level")}{" "}{level.level + 1}</span>
          </div>
          <ProgressBar value={level.progress} tone="accent" />
        </div>
      </Card>

      {/* quick links */}
      <div className="grid grid-cols-2 gap-3">
        {[...QUICK, ...(admin ? [{ href: "/admin", label: "Admin", icon: Users, tone: "primary" as const }] : [])].map((l) => (
          <Link key={l.href} href={l.href} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 transition hover:border-line-strong">
            <IconTile tone={l.tone} size="sm"><l.icon className="size-4" /></IconTile>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{t(l.label)}</span>
            <ChevronRight className="size-4 shrink-0 text-muted" />
          </Link>
        ))}
      </div>

      <form action="/auth/signout" method="post" className="mt-4">
        <button className="w-full rounded-2xl border border-line py-3 text-sm font-semibold text-danger transition hover:bg-bg">{t("Sign out")}</button>
      </form>
    </>
  );
}
