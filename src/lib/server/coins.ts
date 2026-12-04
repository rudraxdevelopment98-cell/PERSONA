import "server-only";
import { getPool } from "@/lib/db/pool";
import { AUTHOR_SHARE, COIN_PAISE, MIN_PAYOUT_PAISE, PREMIUM_READ_PAISE, UNLOCK_COST, authorPaise } from "@/lib/domain/coins";

const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await getPool().query(sql, params)).rows as T[];

export class CoinError extends Error {}

/** Run fn inside a DB transaction with its own client. */
async function tx<T>(fn: (c: import("pg").PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const r = await fn(client);
    await client.query("commit");
    return r;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export type Wallet = { coins: number; earningsPaise: number; lifetimePaise: number };

export async function getWallet(userId: string): Promise<Wallet> {
  const [w] = await q<{ coins: number; earnings_paise: string; lifetime_earned_paise: string }>(
    `insert into public.wallets (user_id) values ($1) on conflict (user_id) do update set user_id = excluded.user_id
     returning coins, earnings_paise, lifetime_earned_paise`,
    [userId],
  );
  return { coins: Number(w.coins), earningsPaise: Number(w.earnings_paise), lifetimePaise: Number(w.lifetime_earned_paise) };
}

/** Credit coins to a reader (Paddle purchase, admin grant, refund). Idempotent on `ref`. */
export async function grantCoins(userId: string, coins: number, kind: "purchase" | "grant" | "refund", ref: string): Promise<{ credited: boolean; balance: number }> {
  if (coins <= 0) throw new CoinError("Coins must be positive.");
  return tx(async (c) => {
    const dup = await c.query("select 1 from public.coin_ledger where ref = $1", [ref]);
    if (dup.rowCount) {
      const [w] = (await c.query("select coins from public.wallets where user_id = $1", [userId])).rows as { coins: number }[];
      return { credited: false, balance: Number(w?.coins ?? 0) };
    }
    await c.query("insert into public.wallets (user_id, coins) values ($1,$2) on conflict (user_id) do update set coins = public.wallets.coins + $2, updated_at = now()", [userId, coins]);
    const [w] = (await c.query("select coins from public.wallets where user_id = $1", [userId])).rows as { coins: number }[];
    await c.query("insert into public.coin_ledger (user_id, kind, coins, balance_after, ref) values ($1,$2,$3,$4,$5)", [userId, kind, coins, w.coins, ref]);
    return { credited: true, balance: Number(w.coins) };
  });
}

export async function unlockedParts(userId: string, storyId: string): Promise<Set<string>> {
  const rows = await q<{ part_id: string }>("select part_id from public.story_unlocks where user_id = $1 and story_id = $2", [userId, storyId]);
  return new Set(rows.map((r) => r.part_id));
}

/** Reader spends coins to unlock one premium part; author gets the 70% share. Idempotent per (user, part). */
export async function unlockPart(userId: string, partId: string): Promise<{ ok: true; balance: number }> {
  return tx(async (c) => {
    const [part] = (await c.query(
      `select p.id, p.is_locked, p.status, s.id as story_id, s.author_id from public.story_parts p
       join public.stories s on s.id = p.story_id where p.id = $1`,
      [partId],
    )).rows as { id: string; is_locked: boolean; status: string; story_id: string; author_id: string }[];
    if (!part || part.status !== "published") throw new CoinError("Part not found.");
    if (!part.is_locked) throw new CoinError("This part is free.");
    if (part.author_id === userId) throw new CoinError("You wrote this.");

    const already = await c.query("select 1 from public.story_unlocks where user_id = $1 and part_id = $2", [userId, partId]);
    if (already.rowCount) {
      const [w] = (await c.query("select coins from public.wallets where user_id = $1", [userId])).rows as { coins: number }[];
      return { ok: true as const, balance: Number(w?.coins ?? 0) };
    }

    const deducted = await c.query("update public.wallets set coins = coins - $2, updated_at = now() where user_id = $1 and coins >= $2 returning coins", [userId, UNLOCK_COST]);
    if (!deducted.rowCount) throw new CoinError("Not enough coins.");
    const balance = Number((deducted.rows[0] as { coins: number }).coins);

    await c.query("insert into public.story_unlocks (user_id, part_id, story_id, coins) values ($1,$2,$3,$4)", [userId, partId, part.story_id, UNLOCK_COST]);
    await c.query("insert into public.coin_ledger (user_id, kind, coins, balance_after, ref) values ($1,'spend',$2,$3,$4)", [userId, -UNLOCK_COST, balance, `unlock:${partId}:${userId}`]);
    // credit the author
    const paise = authorPaise(UNLOCK_COST);
    await c.query("insert into public.wallets (user_id, earnings_paise, lifetime_earned_paise) values ($1,$2,$2) on conflict (user_id) do update set earnings_paise = public.wallets.earnings_paise + $2, lifetime_earned_paise = public.wallets.lifetime_earned_paise + $2, updated_at = now()", [part.author_id, paise]);
    await c.query("insert into public.author_ledger (author_id, kind, paise, coins, from_user, ref) values ($1,'unlock',$2,$3,$4,$5)", [part.author_id, paise, UNLOCK_COST, userId, `unlock:${partId}:${userId}`]);
    return { ok: true as const, balance };
  });
}

/** A Pro reader opened a locked part (free for them); the author earns a small premium-pool credit. Idempotent. */
export async function premiumRead(proUserId: string, partId: string): Promise<void> {
  const [part] = await q<{ author_id: string; is_locked: boolean }>(
    "select s.author_id, p.is_locked from public.story_parts p join public.stories s on s.id = p.story_id where p.id = $1",
    [partId],
  );
  if (!part || !part.is_locked || part.author_id === proUserId) return;
  await tx(async (c) => {
    const ref = `premread:${proUserId}:${partId}`;
    const dup = await c.query("select 1 from public.author_ledger where ref = $1", [ref]);
    if (dup.rowCount) return;
    await c.query("insert into public.wallets (user_id, earnings_paise, lifetime_earned_paise) values ($1,$2,$2) on conflict (user_id) do update set earnings_paise = public.wallets.earnings_paise + $2, lifetime_earned_paise = public.wallets.lifetime_earned_paise + $2, updated_at = now()", [part.author_id, PREMIUM_READ_PAISE]);
    await c.query("insert into public.author_ledger (author_id, kind, paise, from_user, ref) values ($1,'premium_read',$2,$3,$4)", [part.author_id, PREMIUM_READ_PAISE, proUserId, ref]);
  });
}

export async function tip(userId: string, authorId: string, coins: number, storyId?: string): Promise<{ balance: number }> {
  if (userId === authorId) throw new CoinError("You can't tip yourself.");
  if (!Number.isInteger(coins) || coins <= 0 || coins > 100000) throw new CoinError("Pick a tip amount.");
  return tx(async (c) => {
    const deducted = await c.query("update public.wallets set coins = coins - $2, updated_at = now() where user_id = $1 and coins >= $2 returning coins", [userId, coins]);
    if (!deducted.rowCount) throw new CoinError("Not enough coins.");
    const balance = Number((deducted.rows[0] as { coins: number }).coins);
    await c.query("insert into public.coin_ledger (user_id, kind, coins, balance_after, ref) values ($1,'tip',$2,$3,$4)", [userId, -coins, balance, `tip:${userId}:${authorId}:${Date.now()}`]);
    const paise = authorPaise(coins);
    await c.query("insert into public.wallets (user_id, earnings_paise, lifetime_earned_paise) values ($1,$2,$2) on conflict (user_id) do update set earnings_paise = public.wallets.earnings_paise + $2, lifetime_earned_paise = public.wallets.lifetime_earned_paise + $2, updated_at = now()", [authorId, paise]);
    await c.query("insert into public.author_ledger (author_id, kind, paise, coins, from_user, ref) values ($1,'tip',$2,$3,$4,$5)", [authorId, paise, coins, userId, `tip:${userId}:${authorId}:${Date.now()}`]);
    return { balance };
  });
}

export type LedgerEntry = { kind: string; coins: number; paise?: number; createdAt: string };

export async function coinHistory(userId: string): Promise<LedgerEntry[]> {
  const rows = await q<{ kind: string; coins: number; created_at: string }>("select kind, coins, created_at from public.coin_ledger where user_id = $1 order by created_at desc limit 50", [userId]);
  return rows.map((r) => ({ kind: r.kind, coins: Number(r.coins), createdAt: r.created_at }));
}

export type Earnings = { available: number; lifetime: number; entries: { kind: string; paise: number; coins: number; createdAt: string }[]; payouts: { id: string; amount: number; status: string; requestedAt: string }[]; details: { method: string; value: string } | null };

export async function authorEarnings(authorId: string): Promise<Earnings> {
  const w = await getWallet(authorId);
  const [entries, payouts, details] = await Promise.all([
    q<{ kind: string; paise: string; coins: number; created_at: string }>("select kind, paise, coins, created_at from public.author_ledger where author_id = $1 order by created_at desc limit 50", [authorId]),
    q<{ id: string; amount_paise: string; status: string; requested_at: string }>("select id, amount_paise, status, requested_at from public.payouts where author_id = $1 order by requested_at desc limit 20", [authorId]),
    q<{ method: string; details: { value?: string } }>("select method, details from public.payout_details where author_id = $1", [authorId]),
  ]);
  return {
    available: w.earningsPaise,
    lifetime: w.lifetimePaise,
    entries: entries.map((e) => ({ kind: e.kind, paise: Number(e.paise), coins: Number(e.coins), createdAt: e.created_at })),
    payouts: payouts.map((p) => ({ id: p.id, amount: Number(p.amount_paise), status: p.status, requestedAt: p.requested_at })),
    details: details[0] ? { method: details[0].method, value: String(details[0].details?.value ?? "") } : null,
  };
}

export async function savePayoutDetails(authorId: string, method: string, value: string): Promise<void> {
  const m = ["upi", "bank"].includes(method) ? method : "upi";
  const v = String(value).trim().slice(0, 120);
  if (!v) throw new CoinError("Enter your payout details.");
  await q("insert into public.payout_details (author_id, method, details, updated_at) values ($1,$2,$3,now()) on conflict (author_id) do update set method = excluded.method, details = excluded.details, updated_at = now()", [authorId, m, JSON.stringify({ value: v })]);
}

/** Withdraw the whole available balance. Held until an admin marks it paid (RazorpayX / bank transfer). */
export async function requestPayout(authorId: string): Promise<{ id: string; amount: number }> {
  return tx(async (c) => {
    const [det] = (await c.query("select method, details from public.payout_details where author_id = $1", [authorId])).rows as { method: string; details: { value?: string } }[];
    if (!det?.details?.value) throw new CoinError("Add your UPI or bank details first.");
    const [w] = (await c.query("select earnings_paise from public.wallets where user_id = $1 for update", [authorId])).rows as { earnings_paise: string }[];
    const avail = Number(w?.earnings_paise ?? 0);
    if (avail < MIN_PAYOUT_PAISE) throw new CoinError(`You need at least ${MIN_PAYOUT_PAISE / 100} rupees to withdraw.`);
    await c.query("update public.wallets set earnings_paise = 0, updated_at = now() where user_id = $1", [authorId]);
    const [p] = (await c.query("insert into public.payouts (author_id, amount_paise, method, details) values ($1,$2,$3,$4) returning id", [authorId, avail, det.method, det.details.value])).rows as { id: string }[];
    await c.query("insert into public.author_ledger (author_id, kind, paise, ref) values ($1,'payout',$2,$3)", [authorId, -avail, `payout:${p.id}`]);
    return { id: p.id, amount: avail };
  });
}

// ---- admin ----
export async function listPayouts(status: "requested" | "paid" | "rejected" = "requested") {
  return q<{ id: string; author_id: string; amount_paise: string; method: string; details: string; status: string; requested_at: string; name: string | null }>(
    `select p.id, p.author_id, p.amount_paise, p.method, p.details, p.status, p.requested_at, pr.display_name as name
     from public.payouts p left join public.profiles pr on pr.id = p.author_id where p.status = $1 order by p.requested_at`,
    [status],
  );
}

export async function decidePayout(payoutId: string, decision: "paid" | "rejected", decidedBy: string, note: string): Promise<void> {
  await tx(async (c) => {
    const [p] = (await c.query("update public.payouts set status = $2, decided_at = now(), decided_by = $3, note = $4 where id = $1 and status = 'requested' returning author_id, amount_paise", [payoutId, decision, decidedBy, note.slice(0, 200)])).rows as { author_id: string; amount_paise: string }[];
    if (!p) throw new CoinError("Payout not found or already decided.");
    if (decision === "rejected") {
      // refund the held balance
      await c.query("update public.wallets set earnings_paise = earnings_paise + $2, updated_at = now() where user_id = $1", [p.author_id, Number(p.amount_paise)]);
      await c.query("insert into public.author_ledger (author_id, kind, paise, ref) values ($1,'adjust',$2,$3)", [p.author_id, Number(p.amount_paise), `payout-refund:${payoutId}`]);
    }
  });
}

export { COIN_PAISE };
