import Link from "next/link";
import { ArrowRight, BookOpen, Check, ChevronRight, ClipboardCheck, GitBranch, Layers, Lightbulb, Mic, Leaf, PenLine, Settings, ShieldCheck, Sparkles, Target, UserPlus, Zap } from "lucide-react";
import { BadgeIcon } from "@/components/badge-icon";
import { BaselineGate } from "@/components/baseline-gate";
import { SkillsDial } from "@/components/skills-dial";
import { StoryCard } from "@/components/stories";
import { discover, pendingFollowerCount } from "@/lib/server/stories";
import { isFeatureHidden } from "@/lib/server/features";
import { Card, PageHeader, ProgressRing, cx } from "@/components/ui";
import { PROGRAMME_LENGTH } from "@/lib/domain/programme";
import { overallScore } from "@/lib/domain/scoring";
import { ACHIEVEMENTS, getGamification } from "@/lib/server/gamification";
import { getUserState, todaysFocus } from "@/lib/server/state";
import { focusRanking, targetPreset } from "@/lib/domain/targets";
import { DIMENSION_META } from "@/lib/domain/dimensions";
import { myRaces, listNotifications } from "@/lib/server/social";
import { GENRES, WORLDS, byId, seasonFor } from "@/lib/domain/variety";
import { REST_WINDOW } from "@/lib/domain/programme";
import { pickSponsor } from "@/lib/server/sponsors";
import { SponsorCard } from "@/components/sponsor-card";
import { InstallApp } from "@/components/install-app";
import { DailyPoll } from "@/components/daily-poll";
import { LifePicker } from "@/components/life-picker";
import { todayPoll } from "@/lib/server/poll";
import { recoveryStatus } from "@/lib/server/recovery";
import type { CheckinRow, SessionRow } from "@/lib/server/types";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Home" };

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function Dashboard() {
  const t = await getT();
  const [{ db, user, state }, { stats, level }] = await Promise.all([getUserState(), getGamification()]);
  const name = state.profile.display_name || "there";

  if (!state.baseline) {
    return (
      <>
        <PageHeader title={t("Hi, {0} 👋", name)} />
        <BaselineGate feature="Your 90-day programme" />
      </>
    );
  }

  const focus = todaysFocus(state);
  const [{ data: checkin }, { data: session }, { data: achievements }] = await Promise.all([
    db.from("daily_checkins").select("completed_at, analysis").eq("user_id", user.id).eq("checkin_date", state.today).maybeSingle(),
    db
      .from("daily_sessions")
      .select("id, story_completed_at, scenarios_completed_at, challenge_status, completed_at")
      .eq("user_id", user.id)
      .eq("day_number", state.day)
      .maybeSingle(),
    db.from("achievements").select("code, earned_at").eq("user_id", user.id).order("earned_at", { ascending: false }).limit(4),
  ]);
  // Latest story episode, for the "Your series" card.
  const { data: latestRows } = await db
    .from("daily_sessions")
    .select("day_number, variety, completed_at")
    .eq("user_id", user.id)
    .order("day_number", { ascending: false })
    .limit(1);
  const latest = (latestRows?.[0] ?? null) as Pick<SessionRow, "day_number" | "variety" | "completed_at"> | null;

  const c = checkin as Pick<CheckinRow, "completed_at" | "analysis"> | null;
  const s = session as Pick<SessionRow, "id" | "story_completed_at" | "scenarios_completed_at" | "challenge_status" | "completed_at"> | null;
  const overall = overallScore(state.skills) ?? 0;
  const baselineOverall = overallScore(state.skills.map((k) => ({ current: k.baseline }))) ?? 0;

  const steps = [
    { label: "Check-in", detail: "3 min", done: Boolean(c?.completed_at), icon: ClipboardCheck, tone: "sky" as const },
    { label: "Story", detail: "10 min", done: Boolean(s?.story_completed_at), icon: BookOpen, tone: "primary" as const },
    { label: "Scenarios", detail: "7 min", done: Boolean(s?.scenarios_completed_at), icon: GitBranch, tone: "accent" as const },
    { label: "Reflection", detail: "3 min", done: Boolean(s?.completed_at), icon: PenLine, tone: "sun" as const },
    { label: "Challenge", detail: "in real life", done: s?.challenge_status === "completed", icon: Target, tone: "coral" as const },
  ];
  const done = steps.filter((x) => x.done).length;
  const nextIndex = steps.findIndex((x) => !x.done);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: state.profile.timezone }).format(new Date()));
  const badgeDefs = new Map(ACHIEVEMENTS.map((a) => [a.code, a]));
  const restUsed = stats.restDays.some((d) => state.day - d < REST_WINDOW);
  const sponsor = (await isFeatureHidden("sponsors")) ? null : await pickSponsor(user.id, "dashboard", { language: state.profile.language, skill: focus.dimension, day: state.today });
  const storiesHidden = await isFeatureHidden("stories");
  const publicStories = storiesHidden ? [] : await discover(user.id, { tab: "trending", limit: 4 }).catch(() => []);

  // --- Command-centre previews (all from existing, permission-safe data) ---
  const [goalsHidden, racesHidden, discoverHidden, followRequests, myRacesRows, notifs] = await Promise.all([
    isFeatureHidden("goals"),
    isFeatureHidden("races"),
    isFeatureHidden("discover"),
    pendingFollowerCount(user.id).catch(() => 0),
    myRaces(user.id).catch(() => []),
    listNotifications(user.id).catch(() => []),
  ]);
  // Goals preview: pure, from already-loaded state — no extra query.
  const targets = state.profile.skill_targets ?? null;
  const currentByDim = Object.fromEntries(state.skills.map((s) => [s.dimension, s.current]));
  const goalRows = !goalsHidden && targets ? focusRanking(targets, currentByDim).slice(0, 3) : [];
  const presetName = targetPreset(state.profile.target_preset)?.name ?? null;
  // Community preview: own pending follow requests (the active request system) + own
  // live races. Both are the viewer's own data; follow requests reuse the same count as
  // the Friends "Requests" chip and the /follow-requests inbox.
  const liveRaces = myRacesRows.filter((r) => Date.parse(r.ends_at) > Date.now());
  // Recent notifications: the three most recent from the existing inbox feed.
  const recentNotifs = notifs.slice(0, 3);

  // Series card: today's episode if built, otherwise a teaser of the next one.
  const lv = latest?.variety ?? null;
  const series = lv
    ? latest!.day_number === state.day
      ? { label: `Season ${lv.season} · Episode ${lv.episode}${lv.finale ? " · Finale" : ""}`, title: lv.episode_title ?? "Today's episode", line: latest!.completed_at ? (lv.teaser || "Season finale done - pick the next world on Today.") : "Your episode is ready.", cta: latest!.completed_at ? "See today" : "Continue" }
      : {
          label: (() => {
            const next = seasonFor(state.day);
            return next.season === lv.season ? `Up next · Season ${lv.season} · Episode ${lv.episode + 1}` : `Up next · Season ${next.season} begins`;
          })(),
          title: seasonFor(state.day).season === lv.season ? (lv.teaser || "The story continues today.") : "A new world, new characters.",
          line: `${byId(WORLDS, lv.world)?.label ?? ""} · ${byId(GENRES, lv.genre)?.label ?? ""}`,
          cta: "Start today",
        }
    : null;

  const quick = [
    { href: "/practice/cards", label: "Cards", icon: Layers, tone: "bg-accent text-white" },
    { href: "/decision-lab", label: "Decide", icon: GitBranch, tone: "bg-sky-soft text-sky" },
    { href: "/communication-lab", label: "Speak", icon: Mic, tone: "bg-coral-soft text-coral" },
    { href: "/coach", label: "Coach", icon: Sparkles, tone: "bg-accent-soft text-accent" },
    { href: "/journal", label: "Journal", icon: PenLine, tone: "bg-sun-soft text-warning" },
    { href: "/calm", label: "Calm", icon: Leaf, tone: "bg-primary-soft text-primary" },
  ];
  const delta = Math.round((overall - baselineOverall) * 10) / 10;

  return (
    <div className="space-y-7">
      {/* Header: greeting, day (tap for the full 90-day plan), level, rest, settings.
          Identity lives in the Profile tab, so no duplicate name/avatar block here. */}
      <header className="flex items-start justify-between gap-3 pt-1">
        <div className="min-w-0">
          <p className="text-sm text-muted">{t(greeting(hour))}, {name}</p>
          <Link href="/programme" className="mt-0.5 inline-flex items-baseline gap-1 text-3xl font-extrabold tracking-tight transition active:opacity-70">
            {t("Day")}{" "}{state.day}
            <span className="text-base font-bold text-muted">/ {PROGRAMME_LENGTH}</span>
          </Link>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-xs font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1.5 text-primary" title={t("{0} XP", stats.xp)}>
            <Zap className="size-3.5" />{" "}{t("Lv")}{" "}{level.level}
          </span>
          <span
            className={cx("inline-flex items-center rounded-full px-2.5 py-1.5", restUsed ? "bg-bg text-muted/50" : "bg-sky-soft")}
            title={restUsed ? t("Rest day used this week") : t("1 rest day available: miss a day, keep your streak")}
            aria-label={restUsed ? t("Rest day used this week") : t("1 rest day available")}
          >
            ❄️
          </span>
          <Link href="/settings" aria-label={t("Settings")} className="flex size-9 items-center justify-center rounded-full text-muted transition hover:bg-primary-soft hover:text-ink">
            <Settings className="size-5" />
          </Link>
        </div>
      </header>

      {/* Small asks wait until the first episode is done, so day 1 is only about the episode. */}
      {stats.sessionsCompleted > 0 && (await recoveryStatus(db, user.id)).total === 0 && (
        <Link href="/welcome" className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4 transition hover:shadow-raised">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <ShieldCheck className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{t("Account secure karo · 1 min")}</span>
            <span className="block text-xs text-muted">{t("Password bhool gaye to bhi wapas aa sako: recovery codes save karo.")}</span>
          </span>
        </Link>
      )}
      {stats.sessionsCompleted > 0 && <InstallApp />}

      {/* Today's episode: the one thing to do */}
      <Link href="/today" className="group block">
        <section className="bg-brand relative overflow-hidden rounded-[28px] p-5 text-white shadow-raised transition-transform group-active:scale-[0.99] sm:p-7">
          <div className="float-y pointer-events-none absolute -right-10 -top-16 size-48 rounded-full bg-white/10 blur-2xl" />
          <div className="float-y pointer-events-none absolute -bottom-20 -left-12 size-40 rounded-full bg-accent/20 blur-2xl" style={{ animationDelay: "1.4s" }} />
          <p className="text-xs font-bold uppercase tracking-wider text-white/70">
            {series ? t(series.label) : t("Phase {0} · {1}", focus.phase.number, t(focus.phase.name))}
          </p>
          <h2 className="mt-1.5 line-clamp-2 font-serif text-2xl font-semibold leading-snug sm:text-3xl">{series ? t(series.title) : t(focus.title)}</h2>
          <div className="mt-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-1.5" aria-label={t("{0} of {1} done today", done, steps.length)}>
              {steps.map((st, i) => (
                <span
                  key={st.label}
                  title={t(st.label)}
                  className={cx(
                    "flex size-8 items-center justify-center rounded-full transition",
                    st.done ? "bg-white text-primary" : i === nextIndex ? "bg-white/25 ring-2 ring-white" : "bg-white/15 text-white/70",
                  )}
                >
                  {st.done ? <Check className="size-4" strokeWidth={3} /> : <st.icon className="size-4" />}
                </span>
              ))}
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-sm font-bold text-primary transition group-hover:gap-2.5">
              {nextIndex === -1 ? t("View") : nextIndex === 0 ? t("Start") : t("Continue")} <ArrowRight className="size-4" />
            </span>
          </div>
        </section>
      </Link>

      {c?.analysis?.suggestion_for_today && (
        <div className="flex items-start gap-3 rounded-3xl bg-accent-soft px-4 py-3.5">
          <Lightbulb className="mt-0.5 size-5 shrink-0 text-accent" />
          <p className="text-sm leading-relaxed">{t(c.analysis.suggestion_for_today)}</p>
        </div>
      )}

      {!state.profile.life_stage && <LifePicker />}

      <DailyPoll initial={await todayPoll(user.id)} />

      {/* Quick practice, story-row style */}
      <nav aria-label={t("Quick practice")} className="no-scrollbar -mx-4 flex justify-between gap-3 overflow-x-auto px-4 sm:mx-0 sm:justify-start sm:gap-5 sm:px-0">
        {quick.map((q) => (
          <Link key={q.href} href={q.href} className="group flex w-14 shrink-0 flex-col items-center gap-1.5">
            <span className={cx("flex size-14 items-center justify-center rounded-full transition-transform group-hover:scale-105 group-active:scale-95", q.tone)}>
              <q.icon className="size-6" />
            </span>
            <span className="text-xs font-semibold">{t(q.label)}</span>
          </Link>
        ))}
      </nav>

      {sponsor && <SponsorCard s={sponsor} />}

      {/* Score + skills */}
      <Card className="p-5">
        <Link href="/progress" className="group flex items-center gap-4">
          <ProgressRing value={overall} size={72} stroke={7} label={t("Overall score {0}", overall)}>
            <span className="text-xl font-extrabold tabular-nums">{Math.round(overall)}</span>
          </ProgressRing>
          <div className="min-w-0 flex-1">
            <p className="font-bold">{t("Your skills")}</p>
            <p className="text-sm">
              <span className={cx("font-bold", delta >= 0 ? "text-success" : "text-danger")}>
                {delta >= 0 ? "+" : ""}
                {delta}
              </span>{" "}
              <span className="text-muted">{t("since day 1")}</span>
            </p>
          </div>
          <ChevronRight className="size-5 text-muted transition group-hover:translate-x-0.5" />
        </Link>
        <div className="mt-5 border-t border-line pt-5">
          <SkillsDial rows={state.skills} />
        </div>
        {!goalsHidden &&
          (goalRows.length > 0 ? (
            <div className="mt-4 border-t border-line pt-4">
              <div className="mb-2.5 flex items-center justify-between">
                <p className="flex items-center gap-2 text-sm font-bold text-ink">
                  <Target className="size-4 text-accent" /> {t("Your goals")}{presetName ? ` · ${t(presetName)}` : ""}
                </p>
                <Link href="/goals" className="text-xs font-semibold text-primary">{t("Edit")}</Link>
              </div>
              <div className="space-y-2.5">
                {goalRows.map((r) => (
                  <div key={r.dimension}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold">{t(DIMENSION_META[r.dimension].short)}</span>
                      <span className="tabular-nums text-muted">{r.current}<span className="text-muted/60"> / {r.target}</span></span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-bg">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.round((r.current / Math.max(1, r.target)) * 100))}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <Link href="/goals" className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-primary-soft/50 px-4 py-3 transition hover:bg-primary-soft">
              <span className="flex items-center gap-2.5">
                <Target className="size-5 text-accent" />
                <span className="text-sm font-bold text-ink">{t("Set your growth targets")}</span>
              </span>
              <ChevronRight className="size-5 text-muted" />
            </Link>
          ))}
      </Card>

      {((!discoverHidden && followRequests > 0) || (!racesHidden && liveRaces.length > 0)) && (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-extrabold tracking-tight text-ink">{t("Community")}</h2>
            <Link href="/friends" className="inline-flex items-center gap-1 text-sm font-semibold text-primary">{t("Open")} <ChevronRight className="size-4" /></Link>
          </div>
          <Card className="divide-y divide-line">
            {!discoverHidden && followRequests > 0 && (
              <Link href="/follow-requests" className="flex items-center gap-3 px-4 py-3 transition hover:bg-bg">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"><UserPlus className="size-[18px]" /></span>
                <span className="min-w-0 flex-1 text-sm font-semibold">{t("{0} follow request{1}", followRequests, followRequests === 1 ? "" : "s")}</span>
                <ChevronRight className="size-4 shrink-0 text-muted" />
              </Link>
            )}
            {!racesHidden && liveRaces.length > 0 && (
              <Link href="/friends?tab=races" className="flex items-center gap-3 px-4 py-3 transition hover:bg-bg">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sun-soft text-lg">🏁</span>
                <span className="min-w-0 flex-1 text-sm font-semibold">{t("{0} live race{1}", liveRaces.length, liveRaces.length === 1 ? "" : "s")}</span>
                <ChevronRight className="size-4 shrink-0 text-muted" />
              </Link>
            )}
          </Card>
        </section>
      )}

      {recentNotifs.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-extrabold tracking-tight text-ink">{t("Recent")}</h2>
            <Link href="/inbox" className="inline-flex items-center gap-1 text-sm font-semibold text-primary">{t("See all")} <ChevronRight className="size-4" /></Link>
          </div>
          <Card className="divide-y divide-line">
            {recentNotifs.map((n) => (
              <Link key={n.id} href={n.payload.url || "/inbox"} className="flex items-start gap-3 px-4 py-3 transition hover:bg-bg">
                <span className={cx("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-coral")} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{t(n.payload.title)}</span>
                  {n.payload.body && <span className="block truncate text-xs text-muted">{n.payload.body}</span>}
                </span>
              </Link>
            ))}
          </Card>
        </section>
      )}

      {!storiesHidden && (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-extrabold tracking-tight text-ink">{t("From PERSONA Stories")}</h2>
            <Link href="/stories" className="inline-flex items-center gap-1 text-sm font-semibold text-primary">{t("See all")} <ChevronRight className="size-4" /></Link>
          </div>
          {publicStories.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {publicStories.map((c) => <StoryCard key={c.id} card={c} />)}
            </div>
          ) : (
            <Link href="/stories/new" className="flex items-center gap-3 rounded-2xl border border-dashed border-line p-4 text-sm text-muted hover:border-accent/50">
              <BookOpen className="size-5 text-accent" /> {t("Read real-life stories — or write your own")}
            </Link>
          )}
        </section>
      )}

      {(achievements ?? []).length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-extrabold tracking-tight text-ink">{t("Badges")}</h2>
            <Link href="/achievements" className="text-sm font-semibold text-primary">{t("See all")}</Link>
          </div>
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            {(achievements ?? []).map((a) => {
              const def = badgeDefs.get(a.code as string);
              return (
                <div key={a.code} className="flex w-20 shrink-0 flex-col items-center gap-1.5 text-center" title={t(def?.description ?? "")}>
                  <span className="flex size-14 items-center justify-center rounded-full bg-sun text-white shadow-card">
                    <BadgeIcon name={def?.icon ?? "trophy"} className="size-6" />
                  </span>
                  <span className="line-clamp-2 text-[11px] font-semibold leading-tight">{t(def?.title ?? "") || a.code}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
