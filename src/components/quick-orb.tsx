"use client";

// Quick Access Orb — global floating control (Stage 2) + compact contextual
// command menu (Stage 3) + optional press-and-hold radial selector (Stage 4).
// Mounted ONCE in the authenticated shell (`src/app/(app)/layout.tsx`). All
// routing/feature decisions and the radial geometry live in the pure module
// `@/lib/domain/orb`; this file is the presentation + interaction shell.
//
// Interaction model (states exposed via `data-orb-state`):
//   collapsed → tap opens the compact menu (the reliable, accessible default).
//   collapsed → press-and-hold (~475ms, stationary) opens the radial selector;
//   moving the pointer highlights a sector, releasing over it navigates, and
//   releasing in the centre / outside the fan / Escape cancels.
// The radial layer is a pointer-gesture enhancement only: it is aria-hidden and
// never required — every destination stays reachable through the compact menu
// and the keyboard. The radial and compact layers are mutually exclusive.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
import { orbDestinations, orbPillar, isImmersivePath, radialLayout, radialSelection } from "@/lib/domain/orb";
import type { FeatureId } from "@/lib/domain/features";
import { useT } from "@/lib/i18n/client";
import { haptic } from "./motion";

// Press-and-hold tuning. The hold threshold is deliberately long enough to avoid
// accidental activation on a quick tap or the start of a scroll.
const HOLD_MS = 475;
const MOVE_SLOP = 10; // px of movement before the hold fires that cancels it
const RADIAL_RADIUS = 150; // px from orb centre to a sector icon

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
  const router = useRouter();
  const path = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false); // drives the compact entrance transition

  // Radial selector (Stage 4) state.
  const [radial, setRadial] = useState(false);
  const [radialIndex, setRadialIndex] = useState<number | null>(null);
  const [center, setCenter] = useState<{ x: number; y: number } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  // Transient gesture state kept in refs so high-frequency pointer moves don't
  // re-render and closures never go stale.
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clickResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const radialRef = useRef(false); // mirrors `radial` for use inside pointer handlers
  const navigatedRef = useRef(false); // guards against double navigation
  const suppressClickRef = useRef(false); // consume the click that follows a gesture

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

  // ---- Radial selector (Stage 4) ----
  const closeRadial = useCallback(() => {
    radialRef.current = false;
    setRadial(false);
    setRadialIndex(null);
    setCenter(null);
  }, []);

  // While the radial is active, track the pointer on the window so a release
  // anywhere resolves it. Listeners exist ONLY during an active gesture.
  useEffect(() => {
    if (!radial) return;
    const count = destinations.length;
    const pick = (e: PointerEvent) => radialSelection(e.clientX - centerRef.current.x, e.clientY - centerRef.current.y, count);
    const onMove = (e: PointerEvent) => {
      const idx = pick(e);
      setRadialIndex((prev) => (prev === idx ? prev : idx));
    };
    const onUp = (e: PointerEvent) => {
      const idx = pick(e);
      closeRadial();
      if (idx != null && !navigatedRef.current) {
        navigatedRef.current = true;
        router.push(destinations[idx].href);
      }
    };
    const onCancel = () => closeRadial();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRadial();
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
    };
  }, [radial, destinations, router, closeRadial]);

  // Clear any pending timers if the orb unmounts mid-gesture.
  useEffect(
    () => () => {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
      if (clickResetRef.current) clearTimeout(clickResetRef.current);
    },
    [],
  );

  // Immersive surfaces: render nothing at all (no floating control, no listeners).
  if (immersive) return null;

  // Clear the gesture's click-suppression flag shortly after a pointer gesture
  // so a later keyboard activation is never swallowed.
  const armClickReset = () => {
    if (clickResetRef.current) clearTimeout(clickResetRef.current);
    clickResetRef.current = setTimeout(() => {
      suppressClickRef.current = false;
    }, 400);
  };

  const onOrbPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return; // primary button only
    if (open || radialRef.current) return;
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    centerRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    startRef.current = { x: e.clientX, y: e.clientY };
    navigatedRef.current = false;
    suppressClickRef.current = false;
    if (destinations.length === 0) return; // nothing to fan out → remain tap-only
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = setTimeout(() => {
      holdTimerRef.current = null;
      suppressClickRef.current = true; // the click after a hold must not toggle the compact menu
      radialRef.current = true;
      setCenter(centerRef.current);
      setRadialIndex(null);
      setRadial(true);
      haptic(18);
    }, HOLD_MS);
  };

  const onOrbPointerMove = (e: React.PointerEvent) => {
    if (radialRef.current || !holdTimerRef.current) return;
    const s = startRef.current;
    if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > MOVE_SLOP) {
      // Drift before the threshold = a scroll/drag, not a hold. Cancel the pending
      // hold and suppress the click so the compact menu doesn't pop unexpectedly.
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
      suppressClickRef.current = true;
      armClickReset();
    }
  };

  const onOrbPointerUp = () => {
    if (radialRef.current) return; // window listener resolves an active radial release
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    armClickReset();
  };

  const onOrbPointerCancel = () => {
    if (radialRef.current) return;
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    suppressClickRef.current = true;
    armClickReset();
  };

  const toggle = () => {
    // A click that concludes a hold/drag gesture must not toggle the compact menu.
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    haptic();
    setOpen((v) => !v);
  };

  const radialSectors = radial ? radialLayout(destinations.length).sectors : [];

  return (
    <>
    <div
      className="fixed right-4 bottom-[calc(env(safe-area-inset-bottom,0px)+5.25rem)] z-40 lg:right-6 lg:bottom-6"
      data-orb-state={radial ? "radial-active" : open ? "compact-menu-open" : "collapsed"}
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
        onPointerDown={onOrbPointerDown}
        onPointerMove={onOrbPointerMove}
        onPointerUp={onOrbPointerUp}
        onPointerCancel={onOrbPointerCancel}
        onContextMenu={(e) => e.preventDefault()}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? "quick-orb-menu" : undefined}
        aria-label={t("Quick access")}
        className={[
          "group relative grid h-14 w-14 touch-none select-none place-items-center rounded-full",
          "border border-white/15 bg-gradient-to-br from-surface/90 to-bg/70 text-ink",
          "shadow-[inset_0_1px_1px_rgba(255,255,255,0.5),0_18px_40px_-16px_rgba(2,6,23,0.7)] ring-1 ring-black/[0.05] backdrop-blur-xl",
          "transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_22px_48px_-16px_rgba(2,6,23,0.75)] active:translate-y-0 active:scale-95",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
          "motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100",
          radial ? "scale-95 ring-2 ring-primary/50" : "",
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

    {/* Radial selector overlay. aria-hidden + pointer-events-none: a gesture
        enhancement only, never the accessible path. Selection is computed from
        pointer coordinates (window listeners), not DOM hover, so this layer never
        steals the orb's pointer capture. */}
    {radial && center && (
      <div aria-hidden data-orb-radial className="pointer-events-none fixed inset-0 z-50">
        <div className="absolute inset-0 bg-ink/30 backdrop-blur-[2px] transition-opacity duration-150 motion-reduce:transition-none" />
        <div className="fixed" style={{ left: center.x, top: center.y }}>
          {/* centre = cancel/dead zone; surfaces the active destination's label */}
          <div className="absolute flex h-[4.25rem] w-[4.25rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-surface/85 px-2 text-center shadow-[0_18px_40px_-16px_rgba(2,6,23,0.7)] backdrop-blur-xl">
            <span className="text-[0.6rem] font-semibold uppercase leading-tight tracking-wide text-muted">
              {radialIndex == null ? t("Release to cancel") : t(destinations[radialIndex].label)}
            </span>
          </div>
          {radialSectors.map((s) => {
            const d = destinations[s.index];
            const Icon = ICON[d.href] ?? Circle;
            const active = s.index === radialIndex;
            return (
              <div
                key={d.href}
                data-orb-sector={d.href}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
                style={{ left: s.x * RADIAL_RADIUS, top: s.y * RADIAL_RADIUS }}
              >
                <span
                  className={[
                    "grid h-11 w-11 place-items-center rounded-full border backdrop-blur-xl transition duration-150 motion-reduce:transition-none",
                    active
                      ? "scale-110 border-primary/60 bg-primary text-white shadow-[0_0_0_4px_rgba(99,102,241,0.18),0_14px_30px_-12px_rgba(2,6,23,0.7)] motion-reduce:scale-100"
                      : "border-white/20 bg-surface/85 text-ink",
                  ].join(" ")}
                >
                  <Icon className="h-[1.15rem] w-[1.15rem]" />
                </span>
                {/* Only the active sector shows its label inline, so labels never
                    collide; every destination's label is still conveyed (centre +
                    on highlight), and the accessible path is the compact menu. */}
                {active && (
                  <span className="max-w-[6rem] truncate rounded-md bg-ink/80 px-1.5 py-0.5 text-[0.68rem] font-medium text-white shadow-sm">
                    {t(d.label)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    )}
    </>
  );
}
