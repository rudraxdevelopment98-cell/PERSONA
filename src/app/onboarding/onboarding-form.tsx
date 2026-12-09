"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Cake, User } from "lucide-react";
import { Alert, Button, Card, Spinner, cx } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import { GENDERS, MIN_AGE, computeAge, dobError } from "@/lib/domain/identity";
import { saveOnboarding } from "./actions";

function isoDaysAgo(years: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d.toISOString().slice(0, 10);
}

export function OnboardingForm({ defaultName, next }: { defaultName: string; next: string }) {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState(defaultName);
  const [gender, setGender] = useState<string>("");
  const [dob, setDob] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // 13 and 120 year bounds for the native date picker.
  const maxDob = useMemo(() => isoDaysAgo(MIN_AGE), []);
  const minDob = useMemo(() => isoDaysAgo(120), []);
  const age = dob && !dobError(dob) ? computeAge(dob) : null;

  const canSubmit = name.trim().length >= 2 && Boolean(gender) && Boolean(dob) && !dobError(dob);

  const submit = () =>
    start(async () => {
      setError(null);
      const localDob = dobError(dob);
      if (localDob) {
        setError(localDob);
        return;
      }
      const r = await saveOnboarding({ display_name: name.trim(), gender, date_of_birth: dob });
      if (r.error) setError(r.error);
      else router.replace(next);
    });

  return (
    <Card className="p-6">
      <div className="space-y-5">
        <div>
          <label htmlFor="ob-name" className="text-sm font-medium">{t("Your name")}</label>
          <div className="relative mt-1">
            <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              id="ob-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder={t("Your name")}
              className="h-11 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
          </div>
        </div>

        <div>
          <p className="text-sm font-medium">{t("Gender")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {GENDERS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGender(g.id)}
                className={cx(
                  "rounded-full border px-4 py-2 text-sm font-medium transition",
                  gender === g.id ? "border-primary bg-primary-soft text-primary" : "border-line hover:border-line-strong",
                )}
              >
                {t(g.label)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="ob-dob" className="text-sm font-medium">{t("Date of birth")}</label>
          <div className="relative mt-1">
            <Cake className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              id="ob-dob"
              type="date"
              value={dob}
              min={minDob}
              max={maxDob}
              onChange={(e) => setDob(e.target.value)}
              className="h-11 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
          </div>
          {age != null && <p className="mt-1 text-xs text-muted">{t("You're {0}", String(age))}</p>}
        </div>

        {error && <Alert tone="danger">{t(error)}</Alert>}

        <Button className="w-full justify-center" disabled={pending || !canSubmit} onClick={submit}>
          {pending ? <Spinner /> : null} {t("Continue")} <ArrowRight className="size-4" />
        </Button>
        <p className="text-center text-xs text-muted">{t("You can edit this later in Settings.")}</p>
      </div>
    </Card>
  );
}
