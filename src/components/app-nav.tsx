"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, Dumbbell, Flame, Gem, Home, LogOut, MessageCircle, Play, Plus, Search, ShieldCheck, TrendingUp } from "lucide-react";
import { Logo } from "./logo";
import { FeatureTour } from "./feature-tour";
import { LanguageMenu } from "./language-menu";
import type { Language } from "@/lib/ai/prompts";
import { ProgressRing, cx } from "./ui";
import { useT } from "@/lib/i18n/client";

export type NavStats = { level: number; levelName: string; progress: number; toNext: number; xp: number; streak: number };

type Tab = { href: string; label: string; icon: typeof Home | null; match: string[]; hero?: boolean };

/** Legacy self-development layout (used when the Stories feature is off). */
const LEGACY_TABS: Tab[] = [
  { href: "/dashboard", label: "Home", icon: Home, match: ["/dashboard", "/welcome"] },
  { href: "/progress", label: "Progress", icon: TrendingUp, match: ["/progress", "/goals"] },
  { href: "/today", label: "Today", icon: Play, match: ["/today"], hero: true },
  { href: "/practice", label: "Practice", icon: Dumbbell, match: ["/practice", "/decision-lab", "/communication-lab", "/coach", "/calm"] },
  { href: "/me", label: "You", icon: null, match: ["/me", "/achievements", "/journal", "/programme", "/assessment", "/settings", "/friends", "/circles", "/races", "/u", "/stories"] },
];

/** Instagram-style layout (used when the Stories feature is on): Stories feed is home,
 *  a + button in the centre writes a story, and the self-development screens live in You. */
const IG_TABS: Tab[] = [
  { href: "/stories", label: "Home", icon: Home, match: ["/stories"] },
  { href: "/stories/explore", label: "Search", icon: Search, match: ["/stories/explore"] },
  { href: "/stories/new", label: "Create", icon: Plus, match: ["/stories/new"], hero: true },
  { href: "/dashboard", label: "Play", icon: Play, match: ["/dashboard", "/play", "/today", "/practice", "/decision-lab", "/communication-lab", "/coach", "/calm", "/journal", "/programme", "/progress", "/goals", "/achievements"] },
  { href: "/me", label: "Profile", icon: null, match: ["/me", "/welcome", "/assessment", "/settings", "/friends", "/circles", "/races", "/u", "/stories/earnings", "/stories/wallet"] },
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
  ["/today", "Today"],
  ["/me", "Profile"],
  ["/dashboard", "Play"],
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
  ["/friends", "Friends"],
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

/** Resolve the single active tab href for a path, most-specific first (handles the
 *  overlap between /stories, /stories/explore, /stories/new and /stories/earnings). */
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
  /** When the Stories feature is on, show the Instagram-style layout. */
  stories?: boolean;
  /** When Direct messages are on, show the DM entry points. */
  messaging?: boolean;
  dmUnread?: number;
}) {
  const t = useT();
  const path = usePathname();
  const { scrolled } = useHeaderState();
  const TABS = stories ? IG_TABS : LEGACY_TABS;
  const homeHref = TABS[0].href;
  const activeHref = resolveActive(TABS, path);
  const title = pageTitle(path);
  // Show the compact name only once the big in-page title has scrolled away.
  const showTitle = Boolean(title) && path !== homeHref && scrolled;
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
          {TABS.map((it) => {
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
                  <span className={cx("flex size-7 items-center justify-center rounded-full", "hero" in it && it.hero && "bg-brand text-white")}>
                    <it.icon className={cx("size-[19px] transition-transform group-hover:scale-110", "hero" in it && it.hero && "size-3.5 fill-current")} strokeWidth={active ? 2.4 : 1.8} />
                  </span>
                ) : (
                  <Avatar name={name} active={active} />
                )}
                {t(it.label)}
              </Link>
            );
          })}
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
        {/* Soft frosted glass covering the whole bar (behind the title, up to the top) and
            melting into the content below. Pure blur that fades out — no colour-wash gradient,
            so content stays visible (blurred) instead of fading to white. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-px -bottom-16 backdrop-blur-2xl backdrop-saturate-[1.7] [mask-image:linear-gradient(to_bottom,#000_0%,#000_52%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,#000_0%,#000_52%,transparent_100%)]"
        />
        {/* Whisper-thin uniform tint (single alpha, no gradient stops → no banding) just for text legibility. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-px -bottom-16 bg-bg/20 [mask-image:linear-gradient(to_bottom,#000_0%,#000_52%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,#000_0%,#000_52%,transparent_100%)]"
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
            {messaging && <DmLink unread={dmUnread} />}
            <BellLink unread={unread} />
          </div>
        </div>
      </header>

      {/* Mobile tab bar — floating Apple-style liquid-glass dock */}
      <nav
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-5 lg:hidden"
        style={{ paddingBottom: "max(0.85rem, calc(env(safe-area-inset-bottom) + 0.25rem))" }}
        aria-label={t("Main")}
      >
        <div className="pointer-events-auto relative grid h-[3.5rem] w-full max-w-[21rem] transform-gpu grid-cols-5 items-center rounded-[1.75rem] border border-white/40 bg-surface/55 px-1.5 shadow-[inset_0_1.5px_1.5px_rgba(255,255,255,0.75),inset_0_-2px_6px_rgba(255,255,255,0.12),0_18px_48px_-14px_rgba(15,23,42,0.55)] ring-1 ring-black/[0.04] backdrop-blur-2xl backdrop-saturate-[1.8]">
          {/* specular rim light across the top of the glass */}
          <span aria-hidden className="pointer-events-none absolute inset-x-6 top-0 h-px rounded-full bg-gradient-to-r from-transparent via-white/80 to-transparent" />
          {/* soft inner tint so the glass reads in both themes without hiding content */}
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[1.75rem] bg-gradient-to-b from-white/12 to-transparent" />
          <Sheen radius="rounded-[1.75rem]" />
          {TABS.map((it) => {
            const active = activeHref === it.href;
            const hero = Boolean(it.hero);
            const HeroIcon = it.icon ?? Play;
            return (
              <Link
                key={it.href}
                href={it.href}
                aria-label={t(it.label)}
                aria-current={active ? "page" : undefined}
                data-tour={`nav-${it.label.toLowerCase()}`}
                className="relative flex h-full items-center justify-center"
              >
                  {hero ? (
                    <span className={cx("bg-brand flex size-11 items-center justify-center rounded-[1.1rem] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.4),0_8px_20px_-6px_rgba(15,23,42,0.5)] transition-transform active:scale-90", active && "ring-2 ring-primary/30 ring-offset-2 ring-offset-surface")}>
                      <HeroIcon className={cx("size-[18px]", it.href === "/today" ? "ml-0.5 fill-current" : "")} strokeWidth={2.5} />
                    </span>
                  ) : it.icon ? (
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

      {/* First-run guided tour over the dock (home feed only). */}
      <FeatureTour enabled={stories && path === homeHref} />
    </>
  );
}
