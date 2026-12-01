"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Button, Card, cx } from "@/components/ui";
import { FEATURES, type FeatureId } from "@/lib/domain/features";
import { saveFeatureFlagsAction } from "../actions";

export function FeatureFlags({ hidden: initial }: { hidden: string[] }) {
  const [hidden, setHidden] = useState<Set<string>>(new Set(initial));
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const toggle = (id: FeatureId) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setDirty(true);
    setMsg(null);
  };

  const save = () =>
    start(async () => {
      const res = await saveFeatureFlagsAction([...hidden]);
      setMsg(res.error ? res.error : "Saved. Changes are live.");
      if (!res.error) setDirty(false);
    });

  const groups = [...new Set(FEATURES.map((f) => f.group))];

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        Turn a feature off to hide it from everyone and 404 its pages. Core flows (home, today&apos;s session, assessment, progress, settings, pricing) can never be hidden. Changes apply immediately.
      </p>
      {groups.map((g) => (
        <Card key={g} className="p-4">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-muted">{g}</h2>
          <ul className="space-y-2">
            {FEATURES.filter((f) => f.group === g).map((f) => {
              const on = !hidden.has(f.id);
              return (
                <li key={f.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{f.label}</p>
                    <p className="text-xs text-muted">{f.description}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={`${f.label}: ${on ? "shown" : "hidden"}`}
                    onClick={() => toggle(f.id)}
                    className={cx("relative h-7 w-12 shrink-0 rounded-full transition-colors", on ? "bg-accent" : "bg-line-strong")}
                  >
                    <span className={cx("absolute top-1 size-5 rounded-full bg-white shadow transition-transform", on ? "translate-x-6" : "translate-x-1")} />
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
      <div className="sticky bottom-4 flex items-center gap-3 rounded-2xl border border-line bg-surface/95 p-3 backdrop-blur">
        <Button onClick={save} disabled={pending || !dirty}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        {msg && (
          <span className={cx("flex items-center gap-1 text-sm font-medium", msg.startsWith("Saved") ? "text-success" : "text-danger")}>
            {msg.startsWith("Saved") && <Check className="size-4" />} {msg}
          </span>
        )}
        <span className="ml-auto text-xs text-muted">{hidden.size} hidden</span>
      </div>
    </div>
  );
}
