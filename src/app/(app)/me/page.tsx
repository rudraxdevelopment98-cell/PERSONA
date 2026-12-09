import Link from "next/link";
import { BookOpen, ClipboardList, Dumbbell, Fingerprint, Gauge, Gem, Map, NotebookPen, PenLine, Play, Settings, Target, TrendingUp, Trophy, Users, UsersRound } from "lucide-react";
import { isAdmin } from "@/lib/server/admin";
import { IconTile, cx } from "@/components/ui";
import { getGamification } from "@/lib/server/gamification";
import { getUserState } from "@/lib/server/state";
import { getProfileCard } from "@/lib/server/moments";
import { getDiscovery } from "@/lib/server/discover";
import { profileStats } from "@/lib/server/profilehub";
import { authorStories } from "@/lib/server/stories";
import { isFeatureHidden } from "@/lib/server/features";
import { FaceAvatar } from "@/components/moments";
import { StoryGrid } from "@/components/stories";
import { ProfileActions } from "@/components/profile-actions";
import { AnimatedNumber } from "@/components/motion";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "You" };

const GROWTH = [
  { href: "/dashboard", label: "Dashboard", icon: Gauge, tone: "primary" as const },
  { href: "/today", label: "Today", icon: Play, tone: "accent" as const },
  { href: "/progress", label: "Progress", icon: TrendingUp, tone: "sky" as const },
  { href: "/practice", label: "Practice", icon: Dumbbell, tone: "coral" as const },
  { href: "/goals", label: "Goals", icon: Target, tone: "sun" as const },
];

const QUICK = [
  { href: "/circles", label: "Circles", icon: UsersRound, tone: "sky" as const },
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
      {/* header: name + settings */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-extrabold leading-tight">{name}</h1>
          <p className="truncate text-sm text-muted">{disc.username ? `@${disc.username}` : t("Level {0} · {1}", level.level, t(level.name))}</p>
        </div>
        <Link href="/settings" aria-label={t("Settings")} className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-primary-soft hover:text-ink">
          <Settings className="size-6" />
        </Link>
      </div>

      {/* avatar + stats (Instagram-style) */}
      <div className="mb-4 flex items-center gap-4">
        <FaceAvatar name={name} emoji={card.avatar_emoji} cover={card.cover} size="xl" />
        <div className="grid flex-1 grid-cols-4">
          {STATS.map((s) => (
            <Link key={s.label} href={s.href} className="flex flex-col items-center rounded-lg py-1 transition hover:bg-bg">
              <span className="text-lg font-extrabold tabular-nums"><AnimatedNumber value={s.value} /></span>
              <span className="text-[11px] font-medium text-muted">{t(s.label)}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* bio */}
      {card.bio && <p className="mb-4 whitespace-pre-line text-sm leading-relaxed">{card.bio}</p>}

      {/* edit / share */}
      <ProfileActions username={disc.username} />

      {/* slim level */}
      <Link href="/achievements" className="mb-6 block">
        <div className="mb-1 flex items-center justify-between text-xs">
          <span className="font-semibold text-ink">{t("Level {0}", level.level)} · <span className="text-muted">{stats.xp} {t("XP")}</span></span>
          <span className="inline-flex items-center gap-2 text-muted">
            {stats.streak > 0 && <span className="font-semibold text-sun">🔥 {stats.streak}</span>}
            <span>{level.toNext} {t("XP to level")} {level.level + 1}</span>
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-primary-soft"><div className="h-full rounded-full bg-accent" style={{ width: `${level.progress}%` }} /></div>
      </Link>

      {/* your growth (self-development home) */}
      <section className="mb-6">
        <h2 className="mb-2.5 font-bold">{t("Your growth")}</h2>
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
          {GROWTH.map((l) => (
            <Link key={l.href} href={l.href} className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface p-3 text-center transition hover:-translate-y-0.5 hover:shadow-card">
              <IconTile tone={l.tone} size="sm"><l.icon className="size-4" /></IconTile>
              <span className="text-xs font-semibold leading-tight">{t(l.label)}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* stories */}
      {!storiesHidden && (
        <section className="mb-6">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="font-bold">{t("Your stories")}</h2>
            <Link href="/stories/explore?tab=mine" className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><PenLine className="size-4" /> {t("Write")}</Link>
          </div>
          {myStories.length > 0 ? (
            <StoryGrid cards={myStories} />
          ) : (
            <Link href="/stories/new" className="flex items-center gap-3 rounded-2xl border border-dashed border-line p-4 text-sm text-muted transition hover:border-accent/50">
              <BookOpen className="size-5 text-accent" /> {t("Publish your first story — others can read, follow and support you.")}
            </Link>
          )}
        </section>
      )}

      {/* quick links */}
      <h2 className="mb-2.5 font-bold">{t("More")}</h2>
      <div className="grid grid-cols-2 gap-3">
        {[...QUICK, ...(admin ? [{ href: "/admin", label: "Admin", icon: Users, tone: "primary" as const }] : [])].map((l) => (
          <Link key={l.href} href={l.href} className={cx("flex items-center gap-2.5 rounded-2xl border border-line bg-surface p-3 transition hover:-translate-y-0.5 hover:shadow-card")}>
            <IconTile tone={l.tone} size="sm"><l.icon className="size-4" /></IconTile>
            <span className="min-w-0 flex-1 text-sm font-semibold leading-tight">{t(l.label)}</span>
          </Link>
        ))}
      </div>

      <form action="/auth/signout" method="post" className="mt-4">
        <button className="w-full rounded-2xl py-3 text-sm font-semibold text-danger transition hover:bg-bg">{t("Sign out")}</button>
      </form>
    </>
  );
}
