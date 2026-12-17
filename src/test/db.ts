import { randomUUID } from "node:crypto";
import { getPool } from "@/lib/db/pool";
import { dbForUser } from "@/lib/db/server";

/**
 * Shared helpers for the integration suite (*.int.ts). Everything here runs
 * against the real local Postgres migrated by the global setup.
 */

export { dbForUser };

/** Raw owner-pool query (test setup/teardown and assertions only). */
export const raw = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> =>
  (await getPool().query(sql, params)).rows as T[];

/**
 * Creates a throwaway user. The `on_user_created` trigger adds the matching
 * profile row automatically; pass overrides to make the profile public / named.
 */
export async function createTestUser(overrides?: { public?: boolean; username?: string }): Promise<string> {
  const id = randomUUID();
  await raw('insert into "user" (id, name, email, "emailVerified") values ($1, $2, $3, true)', [
    id,
    "Test " + id.slice(0, 6),
    `${id}@example.test`,
  ]);
  if (overrides?.public || overrides?.username) {
    await raw("update public.profiles set profile_public = $2, username = $3 where id = $1", [
      id,
      Boolean(overrides.public),
      overrides.username ?? null,
    ]);
  }
  return id;
}

/** Deletes users (every application row cascades from "user"). */
export async function deleteTestUsers(ids: string[]): Promise<void> {
  if (ids.length) await raw('delete from "user" where id = any($1)', [ids]);
}
