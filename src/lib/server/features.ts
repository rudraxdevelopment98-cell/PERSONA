import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getPool } from "@/lib/db/pool";
import { DEFAULT_HIDDEN, isFeatureId, type FeatureId } from "@/lib/domain/features";

const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await getPool().query(sql, params)).rows as T[];

/** The set of features currently hidden from users (admin-controlled). Request-cached. */
export const hiddenFeatures = cache(async (): Promise<Set<FeatureId>> => {
  try {
    const rows = await q<{ value: { hidden?: string[] } }>("select value from public.app_settings where key = 'feature_flags'");
    const stored = rows[0]?.value?.hidden;
    if (Array.isArray(stored)) return new Set(stored.filter(isFeatureId));
  } catch {
    /* table/row may not exist yet — fall back to defaults */
  }
  return new Set(DEFAULT_HIDDEN);
});

export async function isFeatureHidden(id: FeatureId): Promise<boolean> {
  return (await hiddenFeatures()).has(id);
}

/** Call at the top of a gated page/server action — 404s if the feature is turned off. */
export async function gateFeature(id: FeatureId): Promise<void> {
  if (await isFeatureHidden(id)) notFound();
}

/** Where a signed-in user's "home" points: the Stories feed when it's on, else the dashboard. */
export async function homeDest(): Promise<string> {
  return (await isFeatureHidden("stories")) ? "/dashboard" : "/stories";
}
