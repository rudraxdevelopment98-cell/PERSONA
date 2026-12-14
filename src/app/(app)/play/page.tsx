import Link from "next/link";
import { ArrowRight, GitBranch, Layers, Leaf, Map, NotebookPen, Play, Sparkles, Target, Trophy, TrendingUp, Mic, ClipboardList, ChevronRight } from "lucide-react";
import { IconTile, cx } from "@/components/ui";
import { getUserState, todaysFocus } from "@/lib/server/state";
import { isFeatureHidden } from "@/lib/server/features";
import { focusLabel } from "@/lib/domain/programme";
import type { CheckinRow, SessionRow } from "@/lib/server/types";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Play" };

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

type Item = { href: string; label: string; sub: string; icon: typeof Play; tone: "primary" | "accent" | "sky" | "coral" | "sun" };

const PRACTICE: Item[] = [
  { href: "/practice/cards", label: "Quick cards", sub: "Bite-size daily reps", icon: Layers, tone: "accent" },
  { href: "/communication-lab", label: "Communication", sub: "Practise speaking out loud", icon: Mic, tone: "coral" },
  { href: "/decision-lab", label: "Decision Lab", sub: "Think through tough calls", icon: GitBranch, tone: "sky" },
  { href: "/coach", label: "Coach", sub: "Talk it out with your coach", icon: Sparkles, tone: "primary" },
  { href: "/calm", label: "Calm", sub: "Breathe, vent, reset", icon: Leaf, tone: "primary" },
];

const REFLECT: Item[] = [
  { href: "/journal", label: "Journal", sub: "A private space to reflect", icon: NotebookPen, tone: "sky" },
  { href: "/progress", label: "Progress", sub: "See how your skills move", icon: TrendingUp, tone: "sky" },
  { href: "/programme", label: "90-day plan", sub: "Your full programme", icon: Map, tone: "accent" },
  { href: "/goals", label: "Goals", sub: "Set your growth targets", icon: Target, tone: "sun" },
  { href: "/achievements", label: "Achievements", sub: "Badges and streaks", icon: Trophy, tone: "sun" },
];

function ContentCard({ item }: { item: Item }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      className="group flex items-center gap-3.5 rounded-3xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-transparent hover:shadow-card active:scale-[0.99]"
    >
      <IconTile tone={item.tone} size="lg"><Icon className="size-5" /></IconTile>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold leading-tight text-ink">{item.label}</span>
        <span className="block truncate text-xs text-muted">{item.sub}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted/50 transition group-hover:translate-x-0.5 group-hover:text-muted" />
    </Link>
  );
}

export default async function PlayPage() {
  const t = await getT();
  const { db, user, state } = await getUserState();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: state.profile.timezone }).format(new Date()));
  const name = state.profile.display_name || "there";

  const goalsHidden = await isFeatureHidden("goals").catch(() => false);
  const reflect = goalsHidden ? REFLECT.filter((x) => x.href !== "/goals") : REFLECT;

  // Light hero state: what's today, and whether it's started / done.
  let heroEyebrow = t("Start here");
  let heroTitle = t("Your baseline assessment");
  let heroHref = "/assessment";
  let heroCta = t("Begin");
  let heroIcon: typeof Play = ClipboardList;

  if (state.baseline) {
    const focus = todaysFocus(state);
    const [{ data: checkin }, { data: session }] = await Promise.all([
      db.from("daily_checkins").select("completed_at").eq("user_id", user.id).eq("checkin_date", state.today).maybeSingle(),
      db.from("daily_sessions").select("completed_at").eq("user_id", user.id).eq("day_number", state.day).maybeSingle(),
    ]);
    const c = checkin as Pick<CheckinRow, "completed_at"> | null;
    const s = session as Pick<SessionRow, "completed_at"> | null;
    const started = Boolean(c?.completed_at || s);
    heroEyebrow = t("Day {0}", state.day);
    heroTitle = t(focusLabel(focus.title));
    heroHref = "/today";
    heroCta = s?.completed_at ? t("View") : started ? t("Continue") : t("Start");
    heroIcon = Play;
  }
  const HeroIcon = heroIcon;

  return (
    <div className="space-y-8">
      {/* greeting */}
      <header className="pt-1">
        <p className="text-sm text-muted">{t(greeting(hour))}, {name}</p>
        <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{t("What do you want to work on?")}</h1>
      </header>

      {/* hero: today's session */}
      <Link href={heroHref} className="group block">
        <section className="bg-brand relative overflow-hidden rounded-[28px] p-5 text-white shadow-raised transition-transform group-active:scale-[0.99] sm:p-7">
          <div className="float-y pointer-events-none absolute -right-10 -top-16 size-48 rounded-full bg-white/10 blur-2xl" />
          <div className="float-y pointer-events-none absolute -bottom-20 -left-12 size-40 rounded-full bg-accent/20 blur-2xl" style={{ animationDelay: "1.4s" }} />
          <div className="relative flex items-center gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/20">
              <HeroIcon className={cx("size-6", heroHref === "/today" && "ml-0.5 fill-current")} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wider text-white/70">{heroEyebrow}</p>
              <h2 className="mt-0.5 line-clamp-2 font-serif text-xl font-semibold leading-snug sm:text-2xl">{heroTitle}</h2>
            </div>
          </div>
          <span className="relative mt-5 inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-primary transition group-hover:gap-2.5">
            {heroCta} <ArrowRight className="size-4" />
          </span>
        </section>
      </Link>

      {/* practice */}
      <section>
        <h2 className="mb-3 text-lg font-extrabold tracking-tight text-ink">{t("Practice")}</h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {PRACTICE.map((it) => <ContentCard key={it.href} item={it} />)}
        </div>
      </section>

      {/* reflect & track */}
      <section>
        <h2 className="mb-3 text-lg font-extrabold tracking-tight text-ink">{t("Reflect & track")}</h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {reflect.map((it) => <ContentCard key={it.href} item={it} />)}
        </div>
      </section>
    </div>
  );
}
