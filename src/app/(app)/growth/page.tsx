import Link from "next/link";
import { ArrowRight, Award, Check, ChevronRight, Dumbbell, GitBranch, Layers, Leaf, MessagesSquare, PenLine, Play, Route, Sparkles, Target, TrendingUp } from "lucide-react";
import { Card, IconTile, PageHeader, cx } from "@/components/ui";
import { featureForPath } from "@/lib/domain/features";
import { hiddenFeatures } from "@/lib/server/features";
import { getUserState, todaysFocus } from "@/lib/server/state";
import { getGamification } from "@/lib/server/gamification";
import { overallScore } from "@/lib/domain/scoring";
import { PROGRAMME_LENGTH } from "@/lib/domain/programme";
import type { CheckinRow, SessionRow } from "@/lib/server/types";
import type { ReactNode } from "react";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Growth" };

type Tone = "primary" | "accent" | "sky" | "sun" | "coral";
type Tile = { href: string; title: string; text: string; icon: typeof Play; tone: Tone; badge?: ReactNode };

/** Every personal-development tool, grouped so the whole growth surface is discoverable
 *  from one place. Tiles for hidden features are filtered out (they 404 via gateFeature),
 *  so a disabled tool simply disappears without breaking the rest of the page. */
const GROUPS: { title: string; tiles: Tile[] }[] = [
  {
    title: "Daily journey",
    tiles: [
      { href: "/programme", title: "90-Day Programme", text: "Your full roadmap, phase by phase", icon: Route, tone: "primary" },
    ],
  },
  {
    title: "Practice & labs",
    tiles: [
      { href: "/practice", title: "Practice", text: "Short, focused skill workouts", icon: Dumbbell, tone: "accent" },
      { href: "/practice/cards", title: "Quick cards", text: "5 situations · 1 minute", icon: Layers, tone: "accent" },
      { href: "/decision-lab", title: "Decision Lab", text: "Make tough calls", icon: GitBranch, tone: "sky" },
      { href: "/communication-lab", title: "Communication Lab", text: "Say it out loud", icon: MessagesSquare, tone: "coral" },
      { href: "/coach", title: "AI Coach", text: "Talk it through", icon: Sparkles, tone: "accent" },
      { href: "/calm", title: "Calm Corner", text: "Breathe, vent, relax · 2 min", icon: Leaf, tone: "sun" },
    ],
  },
  {
    title: "Reflection",
    tiles: [{ href: "/journal", title: "Journal", text: "Private written reflection", icon: PenLine, tone: "sun" }],
  },
  {
    title: "Goals & progress",
    tiles: [
      { href: "/goals", title: "Growth goals", text: "Set the strength you aim for", icon: Target, tone: "accent" },
      { href: "/progress", title: "Progress", text: "Only from what you actually did", icon: TrendingUp, tone: "primary" },
      { href: "/achievements", title: "Achievements", text: "XP, levels and badges", icon: Award, tone: "sun" },
    ],
  },
];

export default async function GrowthPage() {
  const t = await getT();
  const [{ db, user, state }, { level }, hidden] = await Promise.all([getUserState(), getGamification(), hiddenFeatures()]);

  const focus = todaysFocus(state);

  // Today's 5 steps — real data only; computed just like the dashboard episode card.
  let done = 0;
  let nextIndex = 0;
  const totalSteps = 5;
  if (state.baseline) {
    const [{ data: checkin }, { data: session }] = await Promise.all([
      db.from("daily_checkins").select("completed_at").eq("user_id", user.id).eq("checkin_date", state.today).maybeSingle(),
      db.from("daily_sessions").select("story_completed_at, scenarios_completed_at, challenge_status, completed_at").eq("user_id", user.id).eq("day_number", state.day).maybeSingle(),
    ]);
    const c = checkin as Pick<CheckinRow, "completed_at"> | null;
    const s = session as Pick<SessionRow, "story_completed_at" | "scenarios_completed_at" | "challenge_status" | "completed_at"> | null;
    const flags = [Boolean(c?.completed_at), Boolean(s?.story_completed_at), Boolean(s?.scenarios_completed_at), Boolean(s?.completed_at), s?.challenge_status === "completed"];
    done = flags.filter(Boolean).length;
    nextIndex = flags.findIndex((x) => !x);
  }

  const heroHref = state.baseline ? "/today" : "/assessment";
  const heroCta = !state.baseline ? t("Take the assessment") : nextIndex === -1 ? t("Review today") : nextIndex === 0 ? t("Start today") : t("Continue");

  // Real progress badges (shown only where backed by actual data).
  const overall = overallScore(state.skills);
  const baseOverall = overallScore(state.skills.map((s) => ({ current: s.baseline })));
  const delta = overall != null && baseOverall != null ? Math.round((overall - baseOverall) * 10) / 10 : null;
  const badges: Record<string, ReactNode> = {
    "/programme": state.day > 0 ? t("Day {0}/{1}", state.day, PROGRAMME_LENGTH) : null,
    "/progress": overall != null ? <span className="tabular-nums">{Math.round(overall)}{delta != null && delta !== 0 && <span className={cx("ml-1 text-[11px]", delta > 0 ? "text-success" : "text-danger")}>{delta > 0 ? "+" : ""}{delta}</span>}</span> : null,
    "/achievements": t("Lv {0}", level.level),
  };

  return (
    <>
      <PageHeader eyebrow={t("Growth")} title={t("Grow every day")} description={t("Every personal-development tool in one place. Pick up today's journey, or train a specific skill.")} />

      {/* Hero — Daily Journey is the prominent action. */}
      <Link href={heroHref} className="group block">
        <section className="bg-brand relative mb-6 overflow-hidden rounded-[28px] p-5 text-white shadow-raised transition-transform group-active:scale-[0.99] sm:p-7">
          <div className="float-y pointer-events-none absolute -right-10 -top-16 size-48 rounded-full bg-white/10 blur-2xl" />
          <div className="float-y pointer-events-none absolute -bottom-20 -left-12 size-40 rounded-full bg-accent/20 blur-2xl" style={{ animationDelay: "1.4s" }} />
          <p className="text-xs font-bold uppercase tracking-wider text-white/70">
            {t("Daily Journey")}{state.baseline && state.day > 0 ? ` · ${t("Day {0}/{1}", state.day, PROGRAMME_LENGTH)}` : ""}
          </p>
          <h2 className="mt-1.5 line-clamp-2 font-serif text-2xl font-semibold leading-snug sm:text-3xl">
            {state.baseline ? t(focus.title) : t("Start with your initial assessment")}
          </h2>
          <div className="mt-5 flex items-center justify-between gap-4">
            {state.baseline ? (
              <div className="flex items-center gap-1.5" aria-label={t("{0} of {1} done today", done, totalSteps)}>
                {Array.from({ length: totalSteps }).map((_, i) => (
                  <span key={i} className={cx("flex size-7 items-center justify-center rounded-full transition", i < done ? "bg-white text-primary" : i === nextIndex ? "bg-white/25 ring-2 ring-white" : "bg-white/15 text-white/70")}>
                    {i < done ? <Check className="size-3.5" strokeWidth={3} /> : <span className="size-1.5 rounded-full bg-current" />}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-sm text-white/80">{t("About 10 minutes")}</span>
            )}
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-sm font-bold text-primary transition group-hover:gap-2.5">
              {heroCta} <ArrowRight className="size-4" />
            </span>
          </div>
        </section>
      </Link>

      {GROUPS.map((group) => {
        const tiles = group.tiles.filter((tile) => {
          const f = featureForPath(tile.href);
          return !f || !hidden.has(f);
        });
        if (tiles.length === 0) return null;
        return (
          <section key={group.title} className="mb-6 last:mb-0">
            <h2 className="mb-2.5 text-sm font-bold uppercase tracking-wide text-muted">{t(group.title)}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tiles.map((tile) => {
                const badge = badges[tile.href];
                return (
                  <Link key={tile.href} href={tile.href} className="block">
                    <Card className="flex h-full items-center gap-3.5 p-4 transition hover:-translate-y-0.5 hover:shadow-raised">
                      <IconTile tone={tile.tone} size="md">
                        <tile.icon className="size-5" />
                      </IconTile>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-bold">{t(tile.title)}</p>
                        <p className="truncate text-xs text-muted">{t(tile.text)}</p>
                      </div>
                      {badge ? <span className="shrink-0 text-sm font-bold text-ink">{badge}</span> : <ChevronRight className="size-4 shrink-0 text-muted" />}
                    </Card>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}
