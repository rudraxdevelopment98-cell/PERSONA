import { defineConfig } from "vitest/config";
import { fileURLToPath } from "url";

/**
 * Integration tests — suffix `*.int.ts` — run against a REAL local Postgres.
 * They are deliberately kept out of the default `vitest run` (which globs
 * `*.test.ts` and stays DB-free and fast). Run them with:
 *
 *   DATABASE_URL=postgres://persona:persona@127.0.0.1:5432/persona \
 *     npx vitest run --config vitest.integration.config.mts
 *
 * The server modules import `server-only`; the `react-server` resolve condition
 * plus the alias below make that guard a no-op so the real code is importable in
 * the test runner. `globalSetup` migrates the database first; it refuses to run
 * against any non-local host.
 */
export default defineConfig({
  resolve: {
    conditions: ["react-server", "node", "import", "default"],
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    include: ["src/**/*.int.ts"],
    globalSetup: ["./src/test/int-global-setup.ts"],
    fileParallelism: false, // one shared DB — don't race test files
    hookTimeout: 30_000,
    testTimeout: 30_000,
  },
});
