"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/lib/i18n/client";
import { cx } from "./ui";

export const TOUR_KEY = "persona_tour_v1";

type Step = { sel: string; title: string; body: string };

/** First-run guided tour: spotlights each dock tab with a short explainer.
 *  Shows once per device (localStorage), only on the home feed. */
export function FeatureTour({ enabled }: { enabled: boolean }) {
  const t = useT();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const steps: Step[] = [
    { sel: '[data-tour="nav-home"]', title: t("Your home"), body: t("Today's session, your streak and quick actions — all in one place.") },
    { sel: '[data-tour="nav-growth"]', title: t("Grow every day"), body: t("Daily practice, labs, goals and your 90-day plan live here.") },
    { sel: '[data-tour="nav-stories"]', title: t("Stories"), body: t("Read stories from the community, and tap + up top to share your own.") },
    { sel: '[data-tour="nav-community"]', title: t("Community"), body: t("Friends, circles and races — connect, share and compete.") },
    { sel: '[data-tour="nav-persona"]', title: t("Your space"), body: t("Your profile, assessment, achievements and settings.") },
  ];

  useEffect(() => setMounted(true), []);

  // Start the tour shortly after mount, once, if not seen before.
  useEffect(() => {
    if (!enabled) return;
    let seen = false;
    try {
      seen = localStorage.getItem(TOUR_KEY) === "1";
    } catch {
      seen = false;
    }
    if (seen) return;
    const id = setTimeout(() => setOpen(true), 650);
    return () => clearTimeout(id);
  }, [enabled]);

  const measure = useCallback(() => {
    const el = document.querySelector(steps[i]?.sel ?? "");
    setRect(el ? el.getBoundingClientRect() : null);
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (open) measure();
  }, [open, measure]);

  useEffect(() => {
    if (!open) return;
    const on = () => measure();
    window.addEventListener("resize", on);
    window.addEventListener("scroll", on, true);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("scroll", on, true);
    };
  }, [open, measure]);

  const finish = useCallback(() => {
    try {
      localStorage.setItem(TOUR_KEY, "1");
    } catch {
      /* ignore */
    }
    setOpen(false);
    setI(0);
  }, []);

  if (!mounted || !open) return null;

  const step = steps[i];
  const first = i === 0;
  const last = i === steps.length - 1;

  // Spotlight hole + tooltip geometry (dock sits at the bottom, so the card goes above it).
  const pad = 10;
  const vw = typeof window !== "undefined" ? window.innerWidth : 390;
  const cardW = Math.min(300, vw - 32);
  let holeStyle: React.CSSProperties | null = null;
  let cardStyle: React.CSSProperties;
  let pointerStyle: React.CSSProperties | null = null;

  if (rect) {
    holeStyle = {
      top: rect.top - pad,
      left: rect.left - pad,
      width: rect.width + pad * 2,
      height: rect.height + pad * 2,
    };
    const centerX = rect.left + rect.width / 2;
    const left = Math.max(16, Math.min(centerX - cardW / 2, vw - cardW - 16));
    cardStyle = { left, width: cardW, bottom: window.innerHeight - rect.top + 18 };
    pointerStyle = { left: Math.max(left + 20, Math.min(centerX - 7, left + cardW - 34)), bottom: window.innerHeight - rect.top + 7 };
  } else {
    // Fallback: centre the card if the target can't be found.
    cardStyle = { left: (vw - cardW) / 2, width: cardW, bottom: "6rem" };
  }

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={t("Feature tour")}>
      {/* Dimmer with a spotlight cut-out over the active target */}
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[1px]" onClick={finish} aria-hidden />
      {holeStyle && (
        <div
          className="pointer-events-none absolute rounded-[1.25rem] ring-2 ring-white/80 transition-all duration-300"
          style={{ ...holeStyle, boxShadow: "0 0 0 9999px rgba(2,6,23,0.55)" }}
          aria-hidden
        />
      )}

      {/* Pointer triangle */}
      {pointerStyle && (
        <div
          className="absolute size-3.5 rotate-45 rounded-[3px] bg-surface"
          style={pointerStyle}
          aria-hidden
        />
      )}

      {/* Explainer card */}
      <div
        className="absolute rounded-2xl border border-line bg-surface p-4 shadow-[0_20px_50px_-12px_rgba(2,6,23,0.6)]"
        style={cardStyle}
      >
        <div className="mb-3 flex items-center gap-1.5">
          {steps.map((_, n) => (
            <span
              key={n}
              className={cx("h-1.5 rounded-full transition-all", n === i ? "w-5 bg-brand" : "w-1.5 bg-line")}
            />
          ))}
        </div>
        <h3 className="text-[15px] font-extrabold tracking-tight text-ink">{step.title}</h3>
        <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{step.body}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={finish}
            className="rounded-full px-2 py-1 text-xs font-semibold text-muted transition-colors hover:text-ink"
          >
            {t("Skip tour")}
          </button>
          <div className="flex items-center gap-2">
            {!first && (
              <button
                type="button"
                onClick={() => setI((n) => Math.max(0, n - 1))}
                className="rounded-full border border-line px-3.5 py-1.5 text-xs font-bold text-ink transition-colors hover:bg-bg"
              >
                {t("Back")}
              </button>
            )}
            <button
              type="button"
              onClick={() => (last ? finish() : setI((n) => Math.min(steps.length - 1, n + 1)))}
              className="bg-brand rounded-full px-4 py-1.5 text-xs font-bold text-white transition-transform active:scale-95"
            >
              {last ? t("Got it") : t("Next")}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
