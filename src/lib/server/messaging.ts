import "server-only";
import { getPool } from "@/lib/db/pool";
import { isBlocked } from "./social";

/**
 * Instagram-style direct messages. Every function runs on the owner pool and
 * enforces access itself (only the two participants ever see a thread). A thread
 * is a "request" to the recipient until they accept or reply, unless the
 * recipient already follows the initiator (or they are friends) — then it is
 * accepted immediately. A block (either direction) stops new messages entirely.
 */
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await getPool().query(sql, params)).rows as T[];

export class MessageError extends Error {}

const BODY_MAX = 4000;
const pair = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

export type ThreadCard = {
  otherId: string;
  name: string;
  username: string | null;
  avatar: string | null;
  lastBody: string | null;
  lastFromMe: boolean;
  lastAt: string | null;
  unread: number;
  isRequest: boolean;
};
export type DMMessage = { id: string; mine: boolean; body: string; at: string };
export type ThreadView = {
  otherId: string;
  name: string;
  username: string | null;
  avatar: string | null;
  accepted: boolean;
  isRequest: boolean;
  exists: boolean;
  messages: DMMessage[];
};

/** A thread auto-accepts when the recipient already follows the sender or they are friends. */
async function autoAccept(recipientId: string, senderId: string): Promise<boolean> {
  const [lo, hi] = pair(recipientId, senderId);
  const rows = await q(
    `select 1 where
       exists (select 1 from public.story_follows f where f.follower_id = $1 and f.author_id = $2 and f.status = 'accepted')
       or exists (select 1 from public.friendships fr where fr.user_low = $3 and fr.user_high = $4 and fr.status = 'accepted')`,
    [recipientId, senderId, lo, hi],
  );
  return rows.length > 0;
}

async function otherProfile(userId: string): Promise<{ id: string; name: string; username: string | null; avatar: string | null } | null> {
  const [p] = await q<Record<string, unknown>>(
    `select id, coalesce(nullif(display_name, ''), 'Member') as name, username, avatar_emoji as avatar from public.profiles where id = $1`,
    [userId],
  );
  return p ? { id: p.id as string, name: p.name as string, username: (p.username as string) ?? null, avatar: (p.avatar as string) ?? null } : null;
}

/** Send a message from `fromId` to `toId`, creating the thread on first contact. */
export async function sendMessage(fromId: string, toId: string, body: string): Promise<string> {
  const text = String(body ?? "").trim().slice(0, BODY_MAX);
  if (!text) throw new MessageError("Write a message first.");
  if (toId === fromId) throw new MessageError("You can't message yourself.");
  const them = await otherProfile(toId);
  if (!them) throw new MessageError("Person not found.");
  if (await isBlocked(fromId, toId)) throw new MessageError("You can't message this person.");
  const [lo, hi] = pair(fromId, toId);

  let [thread] = await q<{ id: string; initiator: string; accepted: boolean }>(
    "select id, initiator, accepted from public.dm_threads where user_low = $1 and user_high = $2",
    [lo, hi],
  );
  if (!thread) {
    const accepted = await autoAccept(toId, fromId);
    [thread] = await q<{ id: string; initiator: string; accepted: boolean }>(
      "insert into public.dm_threads (user_low, user_high, initiator, accepted) values ($1,$2,$3,$4) returning id, initiator, accepted",
      [lo, hi, fromId, accepted],
    );
  } else if (!thread.accepted && thread.initiator !== fromId) {
    // the recipient of a request replied → that accepts the thread
    await q("update public.dm_threads set accepted = true where id = $1", [thread.id]);
  }
  await q("insert into public.dm_messages (thread_id, sender_id, body) values ($1,$2,$3)", [thread.id, fromId, text]);
  await q("update public.dm_threads set last_message_at = now(), last_body = $2, last_sender = $3 where id = $1", [thread.id, text, fromId]);
  return thread.id;
}

/** Accepted conversations for the inbox (plus ones this user started), newest first. */
export async function listThreads(userId: string): Promise<ThreadCard[]> {
  const rows = await q<Record<string, unknown>>(
    `select t.*, case when t.user_low = $1 then t.user_high else t.user_low end as other_id,
       coalesce(nullif(p.display_name, ''), 'Member') as name, p.username, p.avatar_emoji as avatar,
       (select count(*)::int from public.dm_messages m where m.thread_id = t.id and m.sender_id <> $1 and m.read_at is null) as unread
     from public.dm_threads t
     join public.profiles p on p.id = (case when t.user_low = $1 then t.user_high else t.user_low end)
     where (t.user_low = $1 or t.user_high = $1) and (t.accepted or t.initiator = $1) and t.last_message_at is not null
     order by t.last_message_at desc`,
    [userId],
  );
  return rows.map((r) => ({
    otherId: r.other_id as string,
    name: r.name as string,
    username: (r.username as string) ?? null,
    avatar: (r.avatar as string) ?? null,
    lastBody: (r.last_body as string) ?? null,
    lastFromMe: r.last_sender === userId,
    lastAt: (r.last_message_at as string) ?? null,
    unread: Number(r.unread ?? 0),
    isRequest: false,
  }));
}

/** Pending message requests: someone messaged this user and they haven't accepted. */
export async function listRequests(userId: string): Promise<ThreadCard[]> {
  const rows = await q<Record<string, unknown>>(
    `select t.*, case when t.user_low = $1 then t.user_high else t.user_low end as other_id,
       coalesce(nullif(p.display_name, ''), 'Member') as name, p.username, p.avatar_emoji as avatar
     from public.dm_threads t
     join public.profiles p on p.id = (case when t.user_low = $1 then t.user_high else t.user_low end)
     where (t.user_low = $1 or t.user_high = $1) and not t.accepted and t.initiator <> $1 and t.last_message_at is not null
     order by t.last_message_at desc`,
    [userId],
  );
  return rows.map((r) => ({
    otherId: r.other_id as string,
    name: r.name as string,
    username: (r.username as string) ?? null,
    avatar: (r.avatar as string) ?? null,
    lastBody: (r.last_body as string) ?? null,
    lastFromMe: false,
    lastAt: (r.last_message_at as string) ?? null,
    unread: 0,
    isRequest: true,
  }));
}

/** Open a conversation with `otherId`, marking incoming messages read. */
export async function getThread(userId: string, otherId: string): Promise<ThreadView | null> {
  const them = await otherProfile(otherId);
  if (!them || otherId === userId) return null;
  const [lo, hi] = pair(userId, otherId);
  const [thread] = await q<{ id: string; initiator: string; accepted: boolean }>(
    "select id, initiator, accepted from public.dm_threads where user_low = $1 and user_high = $2",
    [lo, hi],
  );
  const base: ThreadView = { otherId, name: them.name, username: them.username, avatar: them.avatar, accepted: false, isRequest: false, exists: false, messages: [] };
  if (!thread) return base;
  await q("update public.dm_messages set read_at = now() where thread_id = $1 and sender_id <> $2 and read_at is null", [thread.id, userId]);
  const msgs = await q<Record<string, unknown>>(
    "select id, sender_id, body, created_at from public.dm_messages where thread_id = $1 order by created_at",
    [thread.id],
  );
  return {
    ...base,
    accepted: thread.accepted,
    isRequest: !thread.accepted && thread.initiator !== userId,
    exists: true,
    messages: msgs.map((m) => ({ id: m.id as string, mine: m.sender_id === userId, body: m.body as string, at: m.created_at as string })),
  };
}

/** Accept a pending request from `otherId`. */
export async function acceptRequest(userId: string, otherId: string): Promise<void> {
  const [lo, hi] = pair(userId, otherId);
  await q("update public.dm_threads set accepted = true where user_low = $1 and user_high = $2 and initiator <> $3", [lo, hi, userId]);
}

/** Badge count: unread messages in accepted threads + number of pending requests. */
export async function unreadDmCount(userId: string): Promise<number> {
  const [r] = await q<{ n: number }>(
    `select (
       (select count(*) from public.dm_messages m
          join public.dm_threads t on t.id = m.thread_id
          where (t.user_low = $1 or t.user_high = $1) and (t.accepted or t.initiator = $1)
            and m.sender_id <> $1 and m.read_at is null)
       + (select count(*) from public.dm_threads t
          where (t.user_low = $1 or t.user_high = $1) and not t.accepted and t.initiator <> $1 and t.last_message_at is not null)
     )::int as n`,
    [userId],
  );
  return Number(r?.n ?? 0);
}
