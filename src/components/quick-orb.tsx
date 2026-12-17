"use client";

// Quick Access Orb — global floating control (Stage 2) + compact contextual
// command menu (Stage 3). Mounted ONCE in the authenticated shell
// (`src/app/(app)/layout.tsx`). All routing/feature decisions live in the pure
// module `@/lib/domain/orb`; this file is the presentation + interaction shell.
//
// Scope: collapsed orb and compact-menu-open states only. No radial gesture,
// long-press, drag, or repositioning (a later stage). The two-state model and
// the `data-orb-state` hook are kept so that stage can extend this without a
// rewrite.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  Circle,
  Coins,
  Compass,
  Dumbbell,
  FlaskConical,
  Gem,
  Inbox,
  MessageCircle,
  MessagesSquare,
  NotebookPen,
  Plus,
  Settings,
  Sunrise,
  Target,
  Trophy,
  UserCheck,
  UserCircle,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { isActivePath, type Pillar } from "@/lib/domain/navigation";
import { orbDestinations, orbPillar, isImmersivePath } from "@/lib/domain/orb";
import type { FeatureId } from "@/lib/domain/features";
import { useT } from "@/lib/i18n/client";
import { haptic } from "./motion";

/** English pillar titles (i18n keys). Mirror of AppNav's PILLAR_UI labels. */
const PILLAR_LABEL: Record<Pillar, string> = {
  home: "Home",
  growth: "Growth",
  stories: "Stories",
  community: "Community",
  persona: "My Persona",
};

/** Per-destination icon. Presentational only — labels/features live in the pure module. */
const ICON: Record<string, LucideIcon> = {
  "/today": Sunrise,
  "/growth": Activity,
  "/progress": Activity,
  "/goals": Target,
  "/achievements": Trophy,
  "/practice": Dumbbell,
  "/decision-lab": FlaskConical,
  "/communication-lab": MessagesSquare,
  "/journal": NotebookPen,
  "/stories": BookOpen,
  "/stories/explore": Compass,
  "/stories/new": Plus,
  "/stories/earnings": Coins,
  "/stories/wallet": Wallet,
  "/friends": Users,
  "/circles": UsersRound,
  "/messages": MessageCircle,
  "/inbox": Inbox,
  "/follow-requests": UserPlus,
  "/me": UserCircle,
  "/me/persona": Gem,
  "/me/followers": Users,
  "/me/following": UserCheck,
  "/settings": Settings,
};

export function QuickOrb({ hidden }: { hidden: FeatureId[] }) {
  const t = useT();
  const path = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false); // drives the entrance transition

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  // Hidden-feature set is stable per render; memoize the destination list.
  const pillar: Pillar = orbPillar(path);
  const immersive = isImmersivePath(path);
  const destinations = useMemo(() => orbDestinations(pillar, hidden), [pillar, hidden]);

  // Most-specific active destination (single highlight even when a parent also matches).
  const activeHref = useMemo(() => {
    const matches = destinations.filter((d) => isActivePath(path, d.href));
    matches.sort((a, b) => b.href.length - a.href.length);
    return matches[0]?.href ?? null;
  }, [destinations, path]);

  const close = useCallback((restore = true) => {
    setOpen(false);
    if (restore) triggerRef.current?.focus();
  }, []);

  // Close the menu whenever the route changes (covers selecting a destination).
  useEffect(() => {
    setOpen(false);
  }, [path]);

  // Entrance transition: mount the panel, then flip `shown` on the next frame.
  useEffect(() => {
    if (!open) {
      setShown(false);
      return;
    }
    const r = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(r);
  }, [open]);

  // Move focus into the menu when it opens.
  useEffect(() => {
    if (!open) return;
    const first = itemRefs.current.find(Boolean);
    first?.focus();
  }, [open]);

  // Global listeners attach ONLY while open (none linger when collapsed).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    const onPointer = (e: PointerEvent) => {
      const el = e.target as Node;
      if (menuRef.current?.contains(el) || triggerRef.current?.contains(el)) return;
      close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [open, close]);

  // Roving focus within the menu.
  const onItemKeyDown = useCallback(
    (e: React.KeyboardEvent, index: number) => {
      const items = itemRefs.current.filter(Boolean) as HTMLAnchorElement[];
      if (items.length === 0) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const dir = e.key === "ArrowDown" ? 1 : -1;
        const next = (index + dir + items.length) % items.length;
        items[next]?.focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        items[0]?.focus();
      } else if (e.key === "End") {
        e.preventDefault();
        items[items.length - 1]?.focus();
      }
    },
    [],
  );

  // Immersive surfaces: render nothing at all (no floating control, no listeners).
  if (immersive) return null;

  const toggle = () => {
    haptic();
    setOpen((v) => !v);
  };

  return (
    <div
      className="fixed right-4 bottom-[calc(env(safe-area-inset-bottom,0px)+5.25rem)] z-40 lg:right-6 lg:bottom-6"
      data-orb-state={open ? "compact-menu-open" : "collapsed"}
    >
      {open && (
        <div
          ref={menuRef}
          id="quick-orb-menu"
          role="menu"
          aria-label={t("Quick access")}
          className={[
            "absolute bottom-full right-0 mb-3 w-60 origin-bottom-right overflow-hidden rounded-2xl border border-white/12 bg-surface/80 p-1.5 shadow-[0_24px_60px_-20px_rgba(2,6,23,0.65)] ring-1 ring-black/[0.04] backdrop-blur-2xl backdrop-saturate-150",
            "transition duration-150 ease-out motion-reduce:transition-none motion-reduce:duration-0",
            shown ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-1 scale-95",
          ].join(" ")}
        >
          <div className="flex items-center justify-between px-2.5 pb-1.5 pt-1">
            <span className="text-[0.7rem] font-semibold uppercase tracking-wide text-muted">{t(PILLAR_LABEL[pillar])}</span>
            <button
              type="button"
              onClick={() => close()}
              aria-label={t("Close")}
              className="grid h-7 w-7 place-items-center rounded-full text-muted transition hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <ul className="flex flex-col gap-0.5">
            {destinations.map((d, i) => {
              const Icon = ICON[d.href] ?? Circle;
              const active = d.href === activeHref;
              return (
                <li key={d.href} role="none">
                  <Link
                    ref={(el) => {
                      itemRefs.current[i] = el;
                    }}
                    role="menuitem"
                    href={d.href}
                    aria-current={active ? "page" : undefined}
                    onKeyDown={(e) => onItemKeyDown(e, i)}
                    onClick={() => setOpen(false)}
                    className={[
                      "flex min-h-11 items-center gap-3 rounded-xl px-2.5 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                      active ? "bg-primary-soft font-semibold text-primary" : "text-ink hover:bg-ink/5",
                    ].join(" ")}
                  >
                    <Icon className="h-[1.05rem] w-[1.05rem] shrink-0" aria-hidden />
                    <span className="truncate">{t(d.label)}</span>
                    {active && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden />}
                    {active && <span className="sr-only">{t("Current page")}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? "quick-orb-menu" : undefined}
        aria-label={t("Quick access")}
        className={[
          "group relative grid h-14 w-14 place-items-center rounded-full",
          "border border-white/15 bg-gradient-to-br from-surface/90 to-bg/70 text-ink",
          "shadow-[inset_0_1px_1px_rgba(255,255,255,0.5),0_18px_40px_-16px_rgba(2,6,23,0.7)] ring-1 ring-black/[0.05] backdrop-blur-xl",
          "transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_22px_48px_-16px_rgba(2,6,23,0.75)] active:translate-y-0 active:scale-95",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
          "motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100",
        ].join(" ")}
      >
        {/* restrained glow — static, never pulsing */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-br from-primary/20 via-transparent to-accent/15 opacity-70"
        />
        <Compass className="relative h-6 w-6 text-primary transition-transform duration-200 group-hover:rotate-12 motion-reduce:transition-none motion-reduce:group-hover:rotate-0" aria-hidden />
      </button>
    </div>
  );
}
