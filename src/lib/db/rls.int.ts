import { describe, it, expect, afterAll } from "vitest";
import { createTestUser, deleteTestUsers, dbForUser, raw } from "@/test/db";

/**
 * Row-Level Security probe. Proves that `dbForUser` genuinely scopes a
 * connection to its own user's rows — the safety net the whole first-person
 * data model relies on. If a policy or grant regresses, these fail loudly.
 */
describe("RLS via dbForUser", () => {
  const ids: string[] = [];
  afterAll(() => deleteTestUsers(ids));

  it("one user's rows are invisible to another, and visible to themselves", async () => {
    const a = await createTestUser();
    const b = await createTestUser();
    ids.push(a, b);

    const ins = await dbForUser(b).from("journal_entries").insert({ user_id: b, title: "secret", body: "B only" }).select("id");
    expect(ins.error).toBeNull();

    const asA = await dbForUser(a).from("journal_entries").select("id, user_id");
    expect(asA.error).toBeNull();
    expect((asA.data ?? []).some((r: { user_id: string }) => r.user_id === b)).toBe(false);

    const asB = await dbForUser(b).from("journal_entries").select("id, user_id");
    expect((asB.data ?? []).some((r: { user_id: string }) => r.user_id === b)).toBe(true);
  });

  it("a user cannot insert a row owned by someone else (RLS WITH CHECK)", async () => {
    const a = await createTestUser();
    const b = await createTestUser();
    ids.push(a, b);

    const res = await dbForUser(a).from("journal_entries").insert({ user_id: b, title: "forged", body: "x" }).select("id");
    expect(res.error).not.toBeNull();

    const check = await raw<{ n: number }>("select count(*)::int as n from public.journal_entries where user_id = $1", [b]);
    expect(check[0].n).toBe(0);
  });
});
