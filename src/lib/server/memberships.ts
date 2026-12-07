import "server-only";
import { getPool } from "@/lib/db/pool";
import { MEMBERSHIP_PERIOD_DAYS, clampMembershipPrice, membershipAuthorPaise } from "@/lib/domain/memberships";

const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await getPool().query(sql, params)).rows as T[];

export class MembershipError extends Error {}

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

const PERIOD = `${MEMBERSHIP_PERIOD_DAYS} days`;

export type MembershipOffer = { priceCoins: number; blurb: string | null; active: boolean };

/** The creator's public membership offer (null if never set up). */
export async function getOffer(authorId: string): Promise<MembershipOffer | null> {
  const [r] = await q<{ price_coins: number; blurb: string | null; active: boolean }>(
    "select price_coins, blurb, active from public.creator_memberships where author_id = $1",
    [authorId],
  );
  return r ? { priceCoins: Number(r.price_coins), blurb: r.blurb, active: r.active } : null;
}

/** An offer a reader may actually join (set up and switched on). */
export async function getActiveOffer(authorId: string): Promise<MembershipOffer | null> {
  const o = await getOffer(authorId);
  return o && o.active ? o : null;
}

export async function saveOffer(authorId: string, data: { priceCoins: number; blurb?: string; active: boolean }): Promise<void> {
  const price = clampMembershipPrice(data.priceCoins);
  const blurb = (data.blurb ?? "").trim().slice(0, 280) || null;
  await q(
    `insert into public.creator_memberships (author_id, price_coins, blurb, active) values ($1,$2,$3,$4)
     on conflict (author_id) do update set price_coins = $2, blurb = $3, active = $4, updated_at = now()`,
    [authorId, price, blurb, data.active],
  );
}

export type MembershipState = { status: "active" | "canceled" | "lapsed"; renewsAt: string; priceCoins: number } | null;

/** The viewer's membership row with this creator (any status), or null. */
export async function membershipWith(viewerId: string, authorId: string): Promise<MembershipState> {
  const [r] = await q<{ status: "active" | "canceled" | "lapsed"; renews_at: string; price_coins: number }>(
    "select status, renews_at, price_coins from public.memberships where member_id = $1 and author_id = $2",
    [viewerId, authorId],
  );
  return r ? { status: r.status, renewsAt: r.renews_at, priceCoins: Number(r.price_coins) } : null;
}

/** True when the viewer currently has access (active, or canceled but still inside the paid period). */
export async function isMember(viewerId: string | null, authorId: string): Promise<boolean> {
  if (!viewerId || viewerId === authorId) return false;
  const [r] = await q<{ ok: boolean }>(
    `select exists(
       select 1 from public.memberships
       where member_id = $1 and author_id = $2 and status in ('active','canceled') and renews_at > now()
     ) as ok`,
    [viewerId, authorId],
  );
  return Boolean(r?.ok);
}

/** The set of creator ids the viewer currently has member access to (batch helper). */
export async function memberAuthorIds(viewerId: string | null): Promise<Set<string>> {
  if (!viewerId) return new Set();
  const rows = await q<{ author_id: string }>(
    "select author_id from public.memberships where member_id = $1 and status in ('active','canceled') and renews_at > now()",
    [viewerId],
  );
  return new Set(rows.map((r) => r.author_id));
}

/** Reader joins a creator's membership: debit coins, credit the author 70%, start/renew the membership. */
export async function subscribe(memberId: string, authorId: string): Promise<{ renewsAt: string; balance: number }> {
  if (memberId === authorId) throw new MembershipError("You can't subscribe to yourself.");
  return tx(async (c) => {
    const [offer] = (await c.query("select price_coins, active from public.creator_memberships where author_id = $1 for update", [authorId])).rows as { price_coins: number; active: boolean }[];
    if (!offer || !offer.active) throw new MembershipError("This creator isn't offering memberships right now.");
    const price = Number(offer.price_coins);

    const [existing] = (await c.query("select status, renews_at from public.memberships where member_id = $1 and author_id = $2 for update", [memberId, authorId])).rows as { status: string; renews_at: string }[];
    if (existing && existing.status === "active" && new Date(existing.renews_at) > new Date()) {
      throw new MembershipError("You're already a member.");
    }

    const deducted = await c.query("update public.wallets set coins = coins - $2, updated_at = now() where user_id = $1 and coins >= $2 returning coins", [memberId, price]);
    if (!deducted.rowCount) throw new MembershipError("Not enough coins.");
    const balance = Number((deducted.rows[0] as { coins: number }).coins);

    const ref = `member:${memberId}:${authorId}:${Date.now()}`;
    await c.query("insert into public.coin_ledger (user_id, kind, coins, balance_after, ref) values ($1,'membership',$2,$3,$4)", [memberId, -price, balance, ref]);

    // Credit the creator's 70% share.
    const paise = membershipAuthorPaise(price);
    await c.query(
      "insert into public.wallets (user_id, earnings_paise, lifetime_earned_paise) values ($1,$2,$2) on conflict (user_id) do update set earnings_paise = public.wallets.earnings_paise + $2, lifetime_earned_paise = public.wallets.lifetime_earned_paise + $2, updated_at = now()",
      [authorId, paise],
    );
    await c.query("insert into public.author_ledger (author_id, kind, paise, coins, from_user, ref) values ($1,'membership',$2,$3,$4,$5)", [authorId, paise, price, memberId, ref]);

    const [m] = (await c.query(
      `insert into public.memberships (member_id, author_id, price_coins, status, started_at, renews_at, canceled_at, lapsed_at)
       values ($1,$2,$3,'active', now(), now() + interval '${PERIOD}', null, null)
       on conflict (member_id, author_id) do update set
         price_coins = excluded.price_coins, status = 'active', started_at = now(),
         renews_at = now() + interval '${PERIOD}', canceled_at = null, lapsed_at = null
       returning renews_at`,
      [memberId, authorId, price],
    )).rows as { renews_at: string }[];
    return { renewsAt: m.renews_at, balance };
  });
}

/** Stop auto-renewal. Access continues until the period already paid for ends. */
export async function cancelMembership(memberId: string, authorId: string): Promise<void> {
  const r = await q(
    "update public.memberships set status = 'canceled', canceled_at = now() where member_id = $1 and author_id = $2 and status = 'active' returning id",
    [memberId, authorId],
  );
  if (!r.length) throw new MembershipError("You don't have an active membership here.");
}

export type SupportedCreator = { authorId: string; name: string; username: string | null; avatar: string | null; status: "active" | "canceled" | "lapsed"; renewsAt: string; priceCoins: number };

/** Creators the user currently supports (active or still-in-period), newest first. */
export async function myMemberships(userId: string): Promise<SupportedCreator[]> {
  return q<SupportedCreator & { author_id: string; renews_at: string; price_coins: number }>(
    `select m.author_id, m.status, m.renews_at, m.price_coins,
            coalesce(nullif(p.display_name, ''), u.name, 'Writer') as name, p.username, p.avatar_emoji as avatar
     from public.memberships m
     join "user" u on u.id = m.author_id
     left join public.profiles p on p.id = m.author_id
     where m.member_id = $1 and m.status in ('active','canceled') and m.renews_at > now()
     order by m.started_at desc`,
    [userId],
  ).then((rows) => rows.map((r) => ({ authorId: r.author_id, name: r.name, username: r.username, avatar: r.avatar, status: r.status, renewsAt: r.renews_at, priceCoins: Number(r.price_coins) })));
}

export type Member = { memberId: string; name: string; username: string | null; avatar: string | null; status: "active" | "canceled" | "lapsed"; since: string; priceCoins: number };

/** People who are members of this creator (currently in-period), newest first. */
export async function myMembers(authorId: string): Promise<Member[]> {
  return q<{ member_id: string; name: string; username: string | null; avatar: string | null; status: "active" | "canceled" | "lapsed"; started_at: string; price_coins: number }>(
    `select m.member_id, m.status, m.started_at, m.price_coins,
            coalesce(nullif(p.display_name, ''), u.name, 'Reader') as name, p.username, p.avatar_emoji as avatar
     from public.memberships m
     join "user" u on u.id = m.member_id
     left join public.profiles p on p.id = m.member_id
     where m.author_id = $1 and m.status in ('active','canceled') and m.renews_at > now()
     order by m.started_at desc`,
    [authorId],
  ).then((rows) => rows.map((r) => ({ memberId: r.member_id, name: r.name, username: r.username, avatar: r.avatar, status: r.status, since: r.started_at, priceCoins: Number(r.price_coins) })));
}

/** Count of the creator's current members and their combined monthly coin value. */
export async function memberStats(authorId: string): Promise<{ count: number; monthlyCoins: number }> {
  const [r] = await q<{ count: number; coins: string }>(
    "select count(*)::int as count, coalesce(sum(price_coins),0) as coins from public.memberships where author_id = $1 and status = 'active' and renews_at > now()",
    [authorId],
  );
  return { count: Number(r?.count ?? 0), monthlyCoins: Number(r?.coins ?? 0) };
}

/**
 * Cron: charge every active membership whose period has ended. If the member's
 * wallet covers the price, take it, credit the creator and push the next charge
 * out one period; otherwise the membership lapses (access stops, no debt).
 */
export async function renewDue(limit = 500): Promise<{ renewed: number; lapsed: number }> {
  const due = await q<{ id: string; member_id: string; author_id: string; price_coins: number }>(
    "select id, member_id, author_id, price_coins from public.memberships where status = 'active' and renews_at <= now() order by renews_at limit $1",
    [limit],
  );
  let renewed = 0;
  let lapsed = 0;
  for (const m of due) {
    try {
      const done = await tx(async (c) => {
        // Only the creator's switched-on offer renews; a withdrawn offer lets members lapse.
        const [offer] = (await c.query("select active from public.creator_memberships where author_id = $1", [m.author_id])).rows as { active: boolean }[];
        const price = Number(m.price_coins);
        const deducted = offer?.active
          ? await c.query("update public.wallets set coins = coins - $2, updated_at = now() where user_id = $1 and coins >= $2 returning coins", [m.member_id, price])
          : { rowCount: 0, rows: [] as { coins: number }[] };
        if (!deducted.rowCount) {
          await c.query("update public.memberships set status = 'lapsed', lapsed_at = now() where id = $1", [m.id]);
          return "lapsed" as const;
        }
        const balance = Number((deducted.rows[0] as { coins: number }).coins);
        const ref = `member-renew:${m.id}:${Date.now()}`;
        await c.query("insert into public.coin_ledger (user_id, kind, coins, balance_after, ref) values ($1,'membership',$2,$3,$4)", [m.member_id, -price, balance, ref]);
        const paise = membershipAuthorPaise(price);
        await c.query(
          "insert into public.wallets (user_id, earnings_paise, lifetime_earned_paise) values ($1,$2,$2) on conflict (user_id) do update set earnings_paise = public.wallets.earnings_paise + $2, lifetime_earned_paise = public.wallets.lifetime_earned_paise + $2, updated_at = now()",
          [m.author_id, paise],
        );
        await c.query("insert into public.author_ledger (author_id, kind, paise, coins, from_user, ref) values ($1,'membership',$2,$3,$4,$5)", [m.author_id, paise, price, m.member_id, ref]);
        await c.query(`update public.memberships set renews_at = renews_at + interval '${PERIOD}' where id = $1`, [m.id]);
        return "renewed" as const;
      });
      if (done === "renewed") renewed++;
      else lapsed++;
    } catch {
      // Leave this one for the next run rather than block the batch.
    }
  }
  return { renewed, lapsed };
}
