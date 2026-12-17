import { execSync } from "node:child_process";

/**
 * vitest globalSetup for the integration suite: migrate the local database once
 * before any test. Refuses to touch anything that is not a local host, so these
 * tests can never run against a shared or production database.
 */
export default function setup(): void {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Integration tests require DATABASE_URL pointing at a LOCAL Postgres.");
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error("DATABASE_URL is not a valid URL.");
  }
  if (!["localhost", "127.0.0.1", "::1", ""].includes(host)) {
    throw new Error(`Refusing to run integration tests against non-local DB host "${host}".`);
  }
  execSync("node scripts/migrate.mjs", { stdio: "inherit" });
}
