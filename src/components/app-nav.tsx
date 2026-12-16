"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, BookOpen, Flame, Gem, Home, LogOut, MessageCircle, Plus, ShieldCheck, TrendingUp, Users } from "lucide-react";
import { Logo } from "./logo";
import { FeatureTour } from "./feature-tour";
import { LanguageMenu } from "./language-menu";
import type { Language } from "@/lib/ai/prompts";
import { ProgressRing, cx } from "./ui";
import { useT } from "@/lib/i18n/client";

export type NavStats = { level: number; levelName: string; progress: number; toNext: number; xp: number; streak: number };

type Tab = {
  href: string;
  label: string;
  icon: typeof Home | null;
  match: string[];
  /** Stable key for the first-run tour spotlight anchor. */
  tour: string;
  /** When set, this pillar is only shown while that feature is enabled. */
  feature?: "stories";
};

/** Canonical five-pillar navigation. This is the product's permanent information
 *  architecture and does NOT change based on feature flags — a disabled feature
 *  only removes its own pillar (Stories), it never swaps the whole layout.
 *
 *  Each pillar currently lands on an existing route; dedicated hub landing pages
 *  for Home / Growth / Community are a later batch. Home (/dashboard) already
 *  links to every Growth tool, so no sub-page loses its entry point here. */
const PILLARS: Tab[] = [
  { href: "/dashboard", label: "Home", icon: Home, match: ["/dashboard", "/welcome"], tour: "home" },
  {
    href: "/growth",
    label: "Growth",
    icon: TrendingUp,
    match: ["/growth", "/today", "/practice", "/progress", "/goals", "/coach", "/calm", "/decision-lab", "/communication-lab", "/journal", "/programme", "/achievements"],
    tour: "growth",
  },
  { href: "/stories", label: "Stories", icon: BookOpen, match: ["/stories"], tour: "stories", feature: "stories" },
  { href: "/friends", label: "Community", icon: Users, match: ["/friends", "/circles", "/races", "/u"], tour: "community" },
  { href: "/me", label: "My Persona", icon: null, match: ["/me", "/assessment", "/settings"], tour: "persona" },
];

const isActive = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** Page names shown in the compact header on sub-pages (longest prefix wins). */
const TITLE_MAP: [string, string][] = [
  ["/stories/explore", "Search"],
  ["/stories/new", "Write a story"],
  ["/stories/wallet", "Wallet"],
  ["/stories/earnings", "Earnings"],
  ["/stories/by", "Profile"],
  ["/messages", "Messages"],
  ["/play", "Play"],
  ["/growth", "Growth"],
  ["/today", "Today"],
  ["/me", "Profile"],
  ["/dashboard", "Home"],
  ["/progress", "Progress"],
  ["/goals", "Goals"],
  ["/practice", "Practice"],
  ["/decision-lab", "Decision Lab"],
  ["/communication-lab", "Communication"],
  ["/coach", "Coach"],
  ["/calm", "Calm"],
  ["/journal", "Journal"],
  ["/achievements", "Achievements"],
  ["/programme", "90-day plan"],
  ["/assessment", "Assessment"],
  ["/friends", "Community"],
  ["/circles", "Circles"],
  ["/races", "Races"],
  ["/inbox", "Inbox"],
  ["/settings", "Settings"],
  ["/u", "Profile"],
  ["/pricing", "Plan & Pro"],
  ["/admin", "Admin"],
];

function pageTitle(path: string): string | null {
  let best: string | null = null;
  let bestLen = 0;
  for (const [prefix, label] of TITLE_MAP) {
    if ((path === prefix || path.startsWith(`${prefix}/`)) && prefix.length > bestLen) {
      best = label;
      bestLen = prefix.length;
    }
  }
  return best;
}

/** Hide the header while scrolling down; reveal on scroll up / near the top.
 *  Also reports whether the page has scrolled past the large in-page title, so
 *  the compact name only shows once the big title has scrolled away (iOS style). */
function useHeaderState() {
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const update = () => {
      const y = window.scrollY;
      setScrolled(y > 60);
      if (y < 48) setHidden(false);
      else if (y > last + 8) setHidden(true);
      else if (y < last - 8) setHidden(false);
      last = y;
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return { hidden, scrolled };
}

/** A faint light streak that sweeps across the glass pills. */
function Sheen({ radius }: { radius: string }) {
  return (
    <span className={cx("pointer-events-none absolute inset-0 overflow-hidden", radius)} aria-hidden>
      <span className="nav-sheen absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent motion-reduce:hidden" />
    </span>
  );
}

/** Resolve the single active pillar href for a path, most-specific first (handles the
 *  overlap between e.g. /stories and /stories/new). */
function resolveActive(tabs: Tab[], path: string): string | null {
  const ranked = [...tabs].sort((a, b) => Math.max(...b.match.map((m) => m.length)) - Math.max(...a.match.map((m) => m.length)));
  for (const t of ranked) if (t.match.some((m) => isActive(path, m))) return t.href;
  return null;
}

function Avatar({ name, active, size = "size-7" }: { name: string; active: boolean; size?: string }) {
  return (
    <span
      className={cx(
        "flex items-center justify-center rounded-full text-xs font-extrabold transition-all",
        size,
        active ? "bg-brand text-white ring-2 ring-primary/30 ring-offset-2 ring-offset-surface" : "bg-primary-soft text-ink",
      )}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Bubble({ n }: { n: number }) {
  if (n <= 0) return null;
  return <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-coral px-1 text-center text-[10px] font-bold leading-4 text-white">{n > 9 ? "9+" : n}</span>;
}

function BellLink({ unread }: { unread: number }) {
  const t = useT();
  return (
    <Link href="/inbox" aria-label={unread > 0 ? t("Inbox, {0} unread", unread) : t("Inbox")} title={t("Inbox")} className="relative rounded-full p-2 text-muted transition-colors hover:bg-primary-soft hover:text-ink">
      <Bell className="size-5" />
      <Bubble n={unread} />
    </Link>
  );
}

function DmLink({ unread }: { unread: number }) {
  const t = useT();
  return (
    <Link href="/messages" aria-label={unread > 0 ? t("Messages, {0} unread", unread) : t("Messages")} title={t("Messages")} className="relative rounded-full p-2 text-muted transition-colors hover:bg-primary-soft hover:text-ink">
      <MessageCircle className="size-5" />
      <Bubble n={unread} />
    </Link>
  );
}

export function AppNav({
  name,
  day,
  stats,
  unread = 0,
  language = "en",
  adminReports = null,
  pro = false,
  storeApp = false,
  stories = false,
  messaging = false,
  dmUnread = 0,
}: {
  name: string;
  day: number;
  stats: NavStats;
  unread?: number;
  language?: Language;
  /** Open report count for admins; null for everyone else. */
  adminReports?: number | null;
  pro?: boolean;
  /** Inside the Play Store app web checkout is not allowed, so "Go Pro" is hidden. */
  storeApp?: boolean;
  /** Whether the Stories feature is enabled (shows the Stories pillar + Create action). */
  stories?: boolean;
  /** When Direct messages are on, show the DM entry points. */
  messaging?: boolean;
  dmUnread?: number;
}) {
  const t = useT();
  const path = usePathname();
  const { scrolled } = useHeaderState();
  // Canonical five pillars, with the Stories pillar dropped while the feature is off
  // (its routes 404 via gateFeature anyway). The layout itself never reverts to legacy.
  const tabs = PILLARS.filter((p) => !p.feature || stories);
  const homeHref = tabs[0].href;
  const activeHref = resolveActive(tabs, path);
  const title = pageTitle(path);
  // Show the compact name only once the big in-page title has scrolled away.
  const showTitle = Boolean(title) && path !== homeHref && scrolled;
  // Inside a chat thread (/messages/<id>) hide the bottom dock so the composer has room,
  // Instagram-style; it returns as soon as you navigate back out.
  const isChatThread = /^\/messages\/[^/]+$/.test(path);
  const extra = [
    ...(messaging ? [{ href: "/messages", label: "Messages", icon: MessageCircle }] : []),
    ...(pro || storeApp ? [] : [{ href: "/pricing", label: "Go Pro", icon: Gem }]),
    ...(adminReports == null ? [] : [{ href: "/admin", label: "Admin", icon: ShieldCheck }]),
  ];

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface px-3 py-5 lg:flex">
        <Link href={homeHref} className="mb-7 px-3">
          <Logo />
        </Link>
        <nav className="flex-1 space-y-1" aria-label={t("Main")}>
          {tabs.map((it) => {
            const active = activeHref === it.href;
            return (
              <Link
                key={it.href}
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "group flex items-center gap-3.5 rounded-2xl px-3 py-2.5 text-[15px] transition-colors",
                  active ? "bg-primary-soft font-bold text-ink" : "font-medium text-muted hover:bg-bg hover:text-ink",
                )}
              >
                {it.icon ? (
                  <span className="flex size-7 items-center justify-center rounded-full">
                    <it.icon className="size-[19px] transition-transform group-hover:scale-110" strokeWidth={active ? 2.4 : 1.8} />
                  </span>
                ) : (
                  <Avatar name={name} active={active} />
                )}
                {t(it.label)}
              </Link>
            );
          })}
          {/* Create a story — kept easily accessible while Stories is enabled. */}
          {stories && (
            <Link
              href="/stories/new"
              aria-current={isActive(path, "/stories/new") ? "page" : undefined}
              className="group flex items-center gap-3.5 rounded-2xl px-3 py-2.5 text-[15px] font-bold text-ink transition-colors hover:bg-bg"
            >
              <span className="bg-brand flex size-7 items-center justify-center rounded-full text-white">
                <Plus className="size-4 transition-transform group-hover:scale-110" strokeWidth={2.6} />
              </span>
              {t("Create")}
            </Link>
          )}
          <Link
            href="/inbox"
            aria-current={isActive(path, "/inbox") ? "page" : undefined}
            className={cx(
              "flex items-center gap-3.5 rounded-2xl px-3 py-2.5 text-[15px] transition-colors",
              isActive(path, "/inbox") ? "bg-primary-soft font-bold text-ink" : "font-medium text-muted hover:bg-bg hover:text-ink",
            )}
          >
            <span className="relative flex size-7 items-center justify-center">
              <Bell className="size-[19px]" strokeWidth={1.8} />
              <Bubble n={unread} />
            </span>{t("Inbox")}</Link>
          {extra.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              className={cx(
                "flex items-center gap-3.5 rounded-2xl px-3 py-2.5 text-[15px] transition-colors",
                isActive(path, it.href) ? "bg-primary-soft font-bold text-ink" : "font-medium text-muted hover:bg-bg hover:text-ink",
              )}
            >
              <span className="flex size-7 items-center justify-center">
                <it.icon className="size-[19px]" strokeWidth={1.8} />
              </span>
              {t(it.label)}
              {it.href === "/admin" && (adminReports ?? 0) > 0 && <span className="ml-auto rounded-full bg-danger px-1.5 text-[11px] font-bold text-white">{adminReports}</span>}
            </Link>
          ))}
        </nav>

        <Link href="/achievements" className="flex items-center gap-3 rounded-2xl p-2.5 transition-colors hover:bg-bg">
          <ProgressRing value={stats.progress} size={40} stroke={4} label={t("Level {0}", stats.level)}>
            <span className="text-xs font-extrabold">{stats.level}</span>
          </ProgressRing>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 truncate text-sm font-bold text-ink">
              {name}
              {pro && <span className="bg-brand rounded-full px-1.5 text-[9px] font-extrabold text-white">{t("PRO")}</span>}
            </span>
            <span className="flex items-center gap-2 text-xs text-muted">
              <span className="inline-flex items-center gap-0.5 font-semibold text-sun">
                <Flame className={`size-3.5 ${stats.streak > 0 ? "flame" : ""}`} />
                {stats.streak}
              </span>
              {day > 0 ? t("Day {0}/90", day) : ""}
            </span>
          </span>
        </Link>
        <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
          <form action="/auth/signout" method="post">
            <button aria-label={t("Sign out")} title={t("Sign out")} className="rounded-full p-2 text-muted hover:bg-bg hover:text-ink">
              <LogOut className="size-5" strokeWidth={1.75} />
            </button>
          </form>
          <div className="flex items-center">
            <LanguageMenu value={language} up />
          </div>
        </div>
      </aside>

      {/* Mobile top bar — translucent glass that blurs + fades content underneath (no hard cut) */}
      <header
        className="sticky top-0 z-30 lg:hidden"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        {/* Near-opaque glass filling the WHOLE bar incl. the status-bar safe area, so it reaches
            the very top edge with no seam/line and no colour bleeding through underneath.
            Uniform alpha (no gradient stops) → no banding; a whisper of blur + a faint soft
            shadow give it depth without a hard border. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-bg/88 backdrop-blur-xl backdrop-saturate-150 shadow-[0_10px_24px_-22px_rgba(2,6,23,0.55)]"
        />
        <div className="relative flex h-12 items-center justify-between gap-2 px-4">
          {showTitle ? (
            <span className="min-w-0 truncate text-[17px] font-extrabold tracking-tight text-ink">{t(title!)}</span>
          ) : (
            <Link href={homeHref} aria-label={t("Home")} className="shrink-0">
              <Logo />
            </Link>
          )}
          <div className="flex items-center gap-0.5">
            <Link href="/achievements" aria-label={t("{0}-day streak", stats.streak)} className="mr-1 inline-flex items-center gap-1 rounded-full bg-sun-soft px-2.5 py-1 text-xs font-bold text-warning">
              <Flame className={`size-3.5 ${stats.streak > 0 ? "flame" : ""}`} /> {stats.streak}
            </Link>
            <LanguageMenu value={language} />
            {stories && (
              <Link
                href="/stories/new"
                aria-label={t("Write a story")}
                title={t("Write a story")}
                data-tour="nav-create"
                className="relative rounded-full p-2 text-muted transition-colors hover:bg-primary-soft hover:text-ink"
              >
                <Plus className="size-5" strokeWidth={2.25} />
              </Link>
            )}
            {messaging && <DmLink unread={dmUnread} />}
            <BellLink unread={unread} />
          </div>
        </div>
      </header>

      {/* Mobile tab bar — floating Apple-style liquid-glass dock (hidden inside a chat thread) */}
      {!isChatThread && (
      <nav
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-5 lg:hidden"
        style={{ paddingBottom: "max(0.85rem, calc(env(safe-area-inset-bottom) + 0.25rem))" }}
        aria-label={t("Main")}
      >
        <div
          className={cx(
            "pointer-events-auto relative grid h-[3.5rem] w-full max-w-[21rem] transform-gpu items-center rounded-[1.75rem] border border-white/40 bg-surface/55 px-1.5 shadow-[inset_0_1.5px_1.5px_rgba(255,255,255,0.75),inset_0_-2px_6px_rgba(255,255,255,0.12),0_18px_48px_-14px_rgba(15,23,42,0.55)] ring-1 ring-black/[0.04] backdrop-blur-2xl backdrop-saturate-[1.8]",
            tabs.length === 5 ? "grid-cols-5" : "grid-cols-4",
          )}
        >
          {/* specular rim light across the top of the glass */}
          <span aria-hidden className="pointer-events-none absolute inset-x-6 top-0 h-px rounded-full bg-gradient-to-r from-transparent via-white/80 to-transparent" />
          {/* soft inner tint so the glass reads in both themes without hiding content */}
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[1.75rem] bg-gradient-to-b from-white/12 to-transparent" />
          <Sheen radius="rounded-[1.75rem]" />
          {tabs.map((it) => {
            const active = activeHref === it.href;
            return (
              <Link
                key={it.href}
                href={it.href}
                aria-label={t(it.label)}
                aria-current={active ? "page" : undefined}
                data-tour={`nav-${it.tour}`}
                className="relative flex h-full items-center justify-center"
              >
                {it.icon ? (
                  <span className={cx("flex size-10 items-center justify-center rounded-xl transition-all active:scale-90", active && "bg-primary-soft")}>
                    <it.icon className={cx("size-[22px] transition-transform", active ? "text-ink" : "text-muted")} strokeWidth={active ? 2.5 : 1.75} />
                  </span>
                ) : (
                  <Avatar name={name} active={active} />
                )}
              </Link>
            );
          })}
        </div>
      </nav>
      )}

      {/* First-run guided tour over the dock (home only, while Stories is on so all five show). */}
      <FeatureTour enabled={stories && path === homeHref} />
    </>
  );
}
