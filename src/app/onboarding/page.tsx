import { redirect } from "next/navigation";
import { requireUser } from "@/lib/db/server";
import { isProfileComplete } from "@/lib/domain/identity";
import { homeDest } from "@/lib/server/features";
import { getT } from "@/lib/i18n/server";
import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Complete your profile" };
export const dynamic = "force-dynamic";

/** Mandatory one-time identity step. The (app) layout redirects here until the
 *  profile is complete; this page lives outside (app) so there is no redirect loop. */
export default async function OnboardingPage() {
  const t = await getT();
  const { db, user } = await requireUser();
  const { data: profile } = await db
    .from("profiles")
    .select("display_name, gender, date_of_birth")
    .eq("id", user.id)
    .single();

  if (isProfileComplete(profile)) redirect(await homeDest());

  // After onboarding: first-time users continue to the baseline assessment; anyone
  // who already finished it (older accounts filling in age/gender) goes to the feed.
  const { data: baseline } = await db
    .from("assessments")
    .select("id")
    .eq("user_id", user.id)
    .eq("kind", "baseline")
    .eq("status", "completed")
    .limit(1)
    .maybeSingle();
  const next = baseline ? await homeDest() : "/getting-started";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-primary text-xl font-black text-white shadow-lg shadow-primary/25">
            P
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">{t("A few details about you")}</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
            {t("This personalises your feed and keeps content age-appropriate. Your age and gender stay private - only your name is shown to others.")}
          </p>
        </div>
        <OnboardingForm defaultName={profile?.display_name ?? ""} next={next} />
      </div>
    </main>
  );
}
