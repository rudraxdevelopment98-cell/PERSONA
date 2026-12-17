import "server-only";
import { getPool } from "@/lib/db/pool";
import { type AgeBand, type ContentRating, allowedRatingsFor, clampRating, profileAgeBand } from "@/lib/domain/identity";
import { isBlocked } from "./social";

/**
 * PERSONA Stories — creator library (Phase 1: publish, read, discover, engage).
 * Like social.ts / discover.ts, every function runs on the owner connection and
 * enforces access itself: the public only ever sees `published` stories; drafts
 * and edits are limited to their author. No money here — `is_locked` stays false.
 */
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await getPool().query(sql, params)).rows as T[];

/** A user's age band from their stored DOB (null for anonymous / no DOB). */
async function bandOf(userId: string | null): Promise<AgeBand | null> {
  if (!userId) return null;
  const [p] = await q<{ dob: string | null }>("select date_of_birth as dob from public.profiles where id = $1", [userId]);
  return p ? profileAgeBand({ date_of_birth: p.dob }) : null;
}

export class StoryError extends Error {}

export type Author = { id: string; name: string; username: string | null; avatar: string | null; cover: string | null };
export type StoryCard = {
  id: string;
  title: string;
  summary: string | null;
  cover: string | null;
  language: string;
  tags: string[];
  kind: "story" | "series";
  status: "draft" | "published" | "removed";
  rating: ContentRating;
  reads: number;
  likes: number;
  parts: number;
  publishedAt: string | null;
  updatedAt: string;
  author: Author;
  liked?: boolean;
  saved?: boolean;
};
export type StoryPart = { id: string; idx: number; title: string | null; body: string; isLocked: boolean; status: "draft" | "published" };
export type StoryFull = StoryCard & { isAuthor: boolean; following: boolean; parts_list: StoryPart[] };

const TITLE_MAX = 120, SUMMARY_MAX = 300, BODY_MAX = 40000, TAG_MAX = 24;
const clamp = (s: unknown, n: number) => String(s ?? "").trim().slice(0, n);
export const cleanTags = (tags: unknown): string[] =>
  Array.isArray(tags) ? [...new Set(tags.map((t) => clamp(t, TAG_MAX).toLowerCase()).filter(Boolean))].slice(0, 8) : [];

const AUTHOR_COLS = `p.id as a_id, coalesce(nullif(p.display_name, ''), 'Member') as a_name, p.username as a_username, p.avatar_emoji as a_avatar, p.cover as a_cover`;
const toAuthor = (r: Record<string, unknown>): Author => ({ id: r.a_id as string, name: r.a_name as string, username: (r.a_username as string) ?? null, avatar: (r.a_avatar as string) ?? null, cover: (r.a_cover as string) ?? null });
const toCard = (r: Record<string, unknown>): StoryCard => ({
  id: r.id as string,
  title: r.title as string,
  summary: (r.summary as string) ?? null,
  cover: (r.cover as string) ?? null,
  language: r.language as string,
  tags: (r.tags as string[]) ?? [],
  kind: r.kind as "story" | "series",
  status: r.status as StoryCard["status"],
  rating: ((r.rating as ContentRating) ?? "everyone"),
  reads: Number(r.reads ?? 0),
  likes: Number(r.likes ?? 0),
  parts: Number(r.parts ?? 0),
  publishedAt: (r.published_at as string) ?? null,
  updatedAt: r.updated_at as string,
  author: toAuthor(r),
  liked: r.liked != null ? Boolean(r.liked) : undefined,
  saved: r.saved != null ? Boolean(r.saved) : undefined,
});

const partsCount = `(select count(*)::int from public.story_parts sp where sp.story_id = s.id and sp.status = 'published') as parts`;

// ---- authoring -----------------------------------------------------------

export async function createStory(authorId: string, data: { title: string; summary?: string; cover?: string; language?: string; tags?: unknown; kind?: string; rating?: string }): Promise<string> {
  const title = clamp(data.title, TITLE_MAX);
  if (!title) throw new StoryError("Give your story a title.");
  const kind = data.kind === "series" ? "series" : "story";
  const rating = clampRating(data.rating, await bandOf(authorId));
  const [r] = await q<{ id: string }>(
    "insert into public.stories (author_id, title, summary, cover, language, tags, kind, rating) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id",
    [authorId, title, clamp(data.summary, SUMMARY_MAX) || null, clamp(data.cover, 24) || null, clamp(data.language, 12) || "en", cleanTags(data.tags), kind, rating],
  );
  return r.id;
}

export async function updateStory(authorId: string, storyId: string, data: { title?: string; summary?: string; cover?: string; language?: string; tags?: unknown; rating?: string }): Promise<void> {
  const own = await q("select 1 from public.stories where id = $1 and author_id = $2", [storyId, authorId]);
  if (!own.length) throw new StoryError("Story not found.");
  const rating = clampRating(data.rating, await bandOf(authorId));
  await q(
    `update public.stories set title = coalesce($3, title), summary = $4, cover = $5, language = coalesce($6, language), tags = $7, rating = $8, updated_at = now() where id = $1 and author_id = $2`,
    [storyId, authorId, data.title != null ? clamp(data.title, TITLE_MAX) || null : null, clamp(data.summary, SUMMARY_MAX) || null, clamp(data.cover, 24) || null, data.language != null ? clamp(data.language, 12) : null, cleanTags(data.tags), rating],
  );
}

/** Insert or update a part. If id is given it must belong to the author's story.
 *  Parts can be locked (premium) except the first — the first part is always a free teaser. */
export async function savePart(authorId: string, storyId: string, part: { id?: string; idx?: number; title?: string; body: string; isLocked?: boolean }): Promise<string> {
  const own = await q("select 1 from public.stories where id = $1 and author_id = $2", [storyId, authorId]);
  if (!own.length) throw new StoryError("Story not found.");
  const body = clamp(part.body, BODY_MAX);
  if (!body) throw new StoryError("Write something first.");
  const title = clamp(part.title, TITLE_MAX) || null;
  if (part.id) {
    // the first part (lowest idx) can never be locked
    const [cur] = await q<{ idx: number }>("select idx from public.story_parts where id = $1 and story_id = $2", [part.id, storyId]);
    const [{ min }] = await q<{ min: number }>("select coalesce(min(idx), 1) as min from public.story_parts where story_id = $1", [storyId]);
    const locked = Boolean(part.isLocked) && cur != null && cur.idx > min;
    const [r] = await q<{ id: string }>(
      "update public.story_parts set title = $3, body = $4, is_locked = $5, updated_at = now() where id = $1 and story_id = $2 returning id",
      [part.id, storyId, title, body, locked],
    );
    if (!r) throw new StoryError("Part not found.");
    await q("update public.stories set updated_at = now() where id = $1", [storyId]);
    return r.id;
  }
  const [{ next }] = await q<{ next: number }>("select coalesce(max(idx), 0) + 1 as next from public.story_parts where story_id = $1", [storyId]);
  const locked = Boolean(part.isLocked) && next > 1;
  const [r] = await q<{ id: string }>(
    "insert into public.story_parts (story_id, idx, title, body, status, is_locked, published_at) values ($1,$2,$3,$4,'published',$5, now()) returning id",
    [storyId, next, title, body, locked],
  );
  await q("update public.stories set updated_at = now() where id = $1", [storyId]);
  return r.id;
}

export async function deletePart(authorId: string, partId: string): Promise<void> {
  await q("delete from public.story_parts p using public.stories s where p.id = $1 and p.story_id = s.id and s.author_id = $2", [partId, authorId]);
}

export async function publishStory(authorId: string, storyId: string): Promise<void> {
  const parts = await q("select 1 from public.story_parts sp join public.stories s on s.id = sp.story_id where s.id = $1 and s.author_id = $2 and sp.status = 'published' limit 1", [storyId, authorId]);
  if (!parts.length) throw new StoryError("Add at least one part before publishing.");
  const [r] = await q("update public.stories set status = 'published', published_at = coalesce(published_at, now()), updated_at = now() where id = $1 and author_id = $2 and status <> 'removed' returning id", [storyId, authorId]);
  if (!r) throw new StoryError("Story not found.");
}

export async function unpublishStory(authorId: string, storyId: string): Promise<void> {
  await q("update public.stories set status = 'draft', updated_at = now() where id = $1 and author_id = $2 and status = 'published'", [storyId, authorId]);
}

export async function deleteStory(authorId: string, storyId: string): Promise<void> {
  await q("delete from public.stories where id = $1 and author_id = $2", [storyId, authorId]);
}

// ---- reading -------------------------------------------------------------

/** Full story for the reader. Published for everyone; the author also sees their own drafts. */
export async function getForRead(viewerId: string | null, storyId: string): Promise<StoryFull | null> {
  const [s] = await q<Record<string, unknown>>(
    `select s.*, ${partsCount}, ${AUTHOR_COLS},
       (exists (select 1 from public.story_likes l where l.story_id = s.id and l.user_id = $2)) as liked,
       (exists (select 1 from public.story_saves sv where sv.story_id = s.id and sv.user_id = $2)) as saved,
       (exists (select 1 from public.story_follows f where f.author_id = s.author_id and f.follower_id = $2 and f.status = 'accepted')) as following
     from public.stories s join public.profiles p on p.id = s.author_id where s.id = $1`,
    [storyId, viewerId],
  );
  if (!s) return null;
  const isAuthor = viewerId != null && s.author_id === viewerId;
  if (s.status !== "published" && !isAuthor) return null;
  // Age gate: non-authors may only open a story their age band allows.
  if (!isAuthor && !allowedRatingsFor(await bandOf(viewerId)).includes((s.rating as ContentRating) ?? "everyone")) return null;
  const parts = await q<Record<string, unknown>>(
    `select id, idx, title, body, is_locked, status from public.story_parts where story_id = $1 ${isAuthor ? "" : "and status = 'published'"} order by idx`,
    [storyId],
  );
  return {
    ...toCard(s),
    isAuthor,
    following: Boolean(s.following),
    parts_list: parts.map((p) => ({ id: p.id as string, idx: Number(p.idx), title: (p.title as string) ?? null, body: p.body as string, isLocked: Boolean(p.is_locked), status: p.status as "draft" | "published" })),
  };
}

export async function recordRead(userId: string, storyId: string, partId: string, progress: number): Promise<void> {
  const prior = await q("select 1 from public.story_reads where user_id = $1 and story_id = $2 limit 1", [userId, storyId]);
  await q(
    `insert into public.story_reads (user_id, part_id, story_id, progress) values ($1,$2,$3,$4)
     on conflict (user_id, part_id) do update set progress = greatest(public.story_reads.progress, excluded.progress), updated_at = now()`,
    [userId, partId, storyId, Math.max(0, Math.min(100, Math.round(progress)))],
  );
  if (!prior.length) await q("update public.stories set reads = reads + 1 where id = $1", [storyId]);
}

// ---- discovery -----------------------------------------------------------

export async function discover(viewerId: string | null, opts: { tab?: string; tag?: string; language?: string; q?: string; limit?: number; offset?: number } = {}): Promise<StoryCard[]> {
  const limit = Math.min(40, Math.max(1, opts.limit ?? 20));
  const offset = Math.max(0, opts.offset ?? 0);
  const where: string[] = ["s.status = 'published'"];
  const params: unknown[] = [viewerId];
  const add = (v: unknown) => params.push(v);
  // Age gate: only show ratings the viewer's age band allows.
  add(allowedRatingsFor(await bandOf(viewerId))); where.push(`s.rating = any($${params.length})`);
  if (opts.tag) { add(opts.tag.toLowerCase()); where.push(`s.tags @> array[$${params.length}]`); }
  if (opts.language) { add(opts.language); where.push(`s.language = $${params.length}`); }
  if (opts.q) { add(`%${opts.q.trim().slice(0, 60)}%`); where.push(`(s.title ilike $${params.length} or s.summary ilike $${params.length})`); }
  if (opts.tab === "following") {
    if (!viewerId) return [];
    where.push(`s.author_id in (select author_id from public.story_follows where follower_id = $1 and status = 'accepted')`);
  }
  const order =
    opts.tab === "explore" ? "((s.reads + s.likes * 3 + 1) * random()) desc" :
    opts.tab === "trending" ? "(s.reads + s.likes * 3) desc, s.published_at desc" :
    "s.published_at desc";
  add(limit); add(offset);
  const rows = await q<Record<string, unknown>>(
    `select s.*, ${partsCount}, ${AUTHOR_COLS},
       (exists (select 1 from public.story_likes l where l.story_id = s.id and l.user_id = $1)) as liked,
       (exists (select 1 from public.story_saves sv where sv.story_id = s.id and sv.user_id = $1)) as saved
     from public.stories s join public.profiles p on p.id = s.author_id
     where ${where.join(" and ")} order by ${order} limit $${params.length - 1} offset $${params.length}`,
    params,
  );
  return rows.map(toCard);
}

/** The signed-in author's own stories (drafts + published) for their dashboard. */
export async function myStories(authorId: string): Promise<StoryCard[]> {
  const rows = await q<Record<string, unknown>>(
    `select s.*, ${partsCount}, ${AUTHOR_COLS} from public.stories s join public.profiles p on p.id = s.author_id
     where s.author_id = $1 and s.status <> 'removed' order by s.updated_at desc`,
    [authorId],
  );
  return rows.map(toCard);
}

export async function savedStories(userId: string): Promise<StoryCard[]> {
  const rows = await q<Record<string, unknown>>(
    `select s.*, ${partsCount}, ${AUTHOR_COLS}, true as saved from public.stories s
     join public.story_saves sv on sv.story_id = s.id and sv.user_id = $1
     join public.profiles p on p.id = s.author_id where s.status = 'published' and s.rating = any($2) order by sv.created_at desc`,
    [userId, allowedRatingsFor(await bandOf(userId))],
  );
  return rows.map(toCard);
}

export async function authorByUsername(username: string): Promise<{ id: string; name: string; username: string | null; avatar: string | null; cover: string | null; bio: string | null; followers: number } | null> {
  const [p] = await q<Record<string, unknown>>(
    `select id, coalesce(nullif(display_name, ''), 'Member') as name, username, avatar_emoji as avatar, cover, bio,
       (select count(*)::int from public.story_follows f where f.author_id = profiles.id and f.status = 'accepted') as followers
     from public.profiles where lower(username) = lower($1)`,
    [username],
  );
  if (!p) return null;
  return { id: p.id as string, name: p.name as string, username: (p.username as string) ?? null, avatar: (p.avatar as string) ?? null, cover: (p.cover as string) ?? null, bio: (p.bio as string) ?? null, followers: Number(p.followers ?? 0) };
}

/** An author's published stories. When a `viewerId` other than the author is
 *  given, results are age-gated to what that viewer may see. */
export async function authorStories(authorId: string, viewerId?: string | null): Promise<StoryCard[]> {
  const gate = viewerId && viewerId !== authorId;
  const rows = await q<Record<string, unknown>>(
    `select s.*, ${partsCount}, ${AUTHOR_COLS} from public.stories s join public.profiles p on p.id = s.author_id
     where s.author_id = $1 and s.status = 'published'${gate ? " and s.rating = any($2)" : ""} order by s.published_at desc`,
    gate ? [authorId, allowedRatingsFor(await bandOf(viewerId))] : [authorId],
  );
  return rows.map(toCard);
}

// ---- engagement ----------------------------------------------------------

export async function toggleLike(userId: string, storyId: string): Promise<{ liked: boolean; likes: number }> {
  const existing = await q("delete from public.story_likes where user_id = $1 and story_id = $2 returning 1", [userId, storyId]);
  if (existing.length) {
    const [r] = await q<{ likes: number }>("update public.stories set likes = greatest(0, likes - 1) where id = $1 returning likes", [storyId]);
    return { liked: false, likes: Number(r?.likes ?? 0) };
  }
  await q("insert into public.story_likes (user_id, story_id) values ($1,$2) on conflict do nothing", [userId, storyId]);
  const [r] = await q<{ likes: number }>("update public.stories set likes = likes + 1 where id = $1 returning likes", [storyId]);
  return { liked: true, likes: Number(r?.likes ?? 0) };
}

export async function toggleSave(userId: string, storyId: string): Promise<boolean> {
  const existing = await q("delete from public.story_saves where user_id = $1 and story_id = $2 returning 1", [userId, storyId]);
  if (existing.length) return false;
  await q("insert into public.story_saves (user_id, story_id) values ($1,$2) on conflict do nothing", [userId, storyId]);
  return true;
}

export type FollowState = { following: boolean; requested: boolean };

/**
 * Follow / unfollow, Instagram-style. Public accounts are followed instantly;
 * a private account gets a pending request the owner must approve. Tapping again
 * in any state (following or requested) clears it.
 */
export async function toggleFollow(followerId: string, authorId: string): Promise<FollowState> {
  if (followerId === authorId) throw new StoryError("You can't follow yourself.");
  const existing = await q("delete from public.story_follows where follower_id = $1 and author_id = $2 returning 1", [followerId, authorId]);
  if (existing.length) return { following: false, requested: false };
  // A block (either direction) prevents starting a new follow or follow request.
  if (await isBlocked(followerId, authorId)) throw new StoryError("You can't follow this person.");
  const [author] = await q<{ profile_public: boolean }>("select profile_public from public.profiles where id = $1", [authorId]);
  const pending = !author?.profile_public;
  await q(
    "insert into public.story_follows (follower_id, author_id, status) values ($1,$2,$3) on conflict do nothing",
    [followerId, authorId, pending ? "pending" : "accepted"],
  );
  return { following: !pending, requested: pending };
}

/** People who have asked to follow `ownerId`'s private account (status = pending). */
export async function pendingFollowers(ownerId: string): Promise<{ id: string; name: string; username: string | null; avatar: string | null; at: string }[]> {
  const rows = await q<Record<string, unknown>>(
    `select p.id, coalesce(nullif(p.display_name, ''), 'Member') as name, p.username, p.avatar_emoji as avatar, f.created_at as at
       from public.story_follows f join public.profiles p on p.id = f.follower_id
      where f.author_id = $1 and f.status = 'pending'
      order by f.created_at desc limit 200`,
    [ownerId],
  );
  return rows.map((r) => ({ id: r.id as string, name: r.name as string, username: (r.username as string) ?? null, avatar: (r.avatar as string) ?? null, at: new Date(r.at as string).toISOString() }));
}

export async function pendingFollowerCount(ownerId: string): Promise<number> {
  const [r] = await q<{ n: number }>("select count(*)::int as n from public.story_follows where author_id = $1 and status = 'pending'", [ownerId]);
  return r?.n ?? 0;
}

/** The owner approves or declines a pending follow request. */
export async function respondFollow(ownerId: string, followerId: string, accept: boolean): Promise<void> {
  if (accept) {
    await q("update public.story_follows set status = 'accepted' where author_id = $1 and follower_id = $2 and status = 'pending'", [ownerId, followerId]);
  } else {
    await q("delete from public.story_follows where author_id = $1 and follower_id = $2 and status = 'pending'", [ownerId, followerId]);
  }
}

// ---- comments (moderated) ------------------------------------------------

export type Comment = { id: string; body: string; createdAt: string; author: Author; mine: boolean };

export async function listComments(viewerId: string | null, storyId: string): Promise<Comment[]> {
  const rows = await q<Record<string, unknown>>(
    `select c.id, c.body, c.created_at, ${AUTHOR_COLS} from public.story_comments c join public.profiles p on p.id = c.user_id
     where c.story_id = $1 and c.removed_at is null order by c.created_at desc limit 200`,
    [storyId],
  );
  return rows.map((r) => ({ id: r.id as string, body: r.body as string, createdAt: r.created_at as string, author: toAuthor(r), mine: viewerId != null && r.a_id === viewerId }));
}

export async function addComment(userId: string, storyId: string, body: string): Promise<void> {
  const text = clamp(body, 1000);
  if (!text) throw new StoryError("Write a comment first.");
  const [story] = await q<{ author_id: string }>("select author_id from public.stories where id = $1 and status = 'published'", [storyId]);
  if (!story) throw new StoryError("Story not found.");
  // A block (either direction) prevents commenting on that author's story.
  if (await isBlocked(userId, story.author_id)) throw new StoryError("You can't comment on this story.");
  await q("insert into public.story_comments (story_id, user_id, body) values ($1,$2,$3)", [storyId, userId, text]);
}

/** A commenter can delete their own; the story's author can remove any comment on their story. */
export async function removeComment(userId: string, commentId: string): Promise<void> {
  await q(
    `update public.story_comments c set removed_at = now()
     from public.stories s where c.id = $1 and c.story_id = s.id and (c.user_id = $2 or s.author_id = $2) and c.removed_at is null`,
    [commentId, userId],
  );
}
