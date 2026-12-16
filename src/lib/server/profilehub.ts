import "server-only";
import { getPool } from "@/lib/db/pool";

/** Profile relationship graph for the Instagram/Spotify-style "You" page.
 *  - followers / following: the public follow graph (public.story_follows)
 *  - friends: close friends (public.friendships, mutual, private sharing)
 *  - members: premium subscribers — placeholder until Phase 3 (recurring membership) */
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await getPool().query(sql, params)).rows as T[];

export type ProfileStats = { followers: number; following: number; friends: number; members: number };

export async function profileStats(userId: string): Promise<ProfileStats> {
  const [r] = await q<{ followers: string; following: string; friends: string }>(
    `select
       (select count(*) from public.story_follows where author_id = $1 and status = 'accepted') as followers,
       (select count(*) from public.story_follows where follower_id = $1 and status = 'accepted') as following,
       (select count(*) from public.friendships where (user_low = $1 or user_high = $1) and status = 'accepted') as friends`,
    [userId],
  );
  return { followers: Number(r?.followers ?? 0), following: Number(r?.following ?? 0), friends: Number(r?.friends ?? 0), members: 0 };
}

export type Person = { id: string; name: string; username: string | null; avatar: string | null };

const PEOPLE_COLS = `p.id, coalesce(nullif(p.display_name, ''), 'Member') as name, p.username, p.avatar_emoji as avatar`;
const toPerson = (r: Record<string, unknown>): Person => ({ id: r.id as string, name: r.name as string, username: (r.username as string) ?? null, avatar: (r.avatar as string) ?? null });

/** People who follow this user. */
export async function followersList(userId: string): Promise<Person[]> {
  const rows = await q<Record<string, unknown>>(
    `select ${PEOPLE_COLS} from public.story_follows f join public.profiles p on p.id = f.follower_id where f.author_id = $1 and f.status = 'accepted' order by f.created_at desc limit 500`,
    [userId],
  );
  return rows.map(toPerson);
}

/** People this user follows. */
export async function followingList(userId: string): Promise<Person[]> {
  const rows = await q<Record<string, unknown>>(
    `select ${PEOPLE_COLS} from public.story_follows f join public.profiles p on p.id = f.author_id where f.follower_id = $1 and f.status = 'accepted' order by f.created_at desc limit 500`,
    [userId],
  );
  return rows.map(toPerson);
}
