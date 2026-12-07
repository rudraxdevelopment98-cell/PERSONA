"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/db/server";
import { isFeatureHidden } from "@/lib/server/features";
import * as memberships from "@/lib/server/memberships";

async function guard() {
  if (await isFeatureHidden("stories")) throw new memberships.MembershipError("Stories are not available.");
  if (await isFeatureHidden("memberships")) throw new memberships.MembershipError("Memberships are not available.");
  return requireUser();
}

const wrap = async <T>(fn: (userId: string) => Promise<T>): Promise<{ data?: T; error?: string }> => {
  try {
    const { user } = await guard();
    return { data: await fn(user.id) };
  } catch (err) {
    if (err instanceof memberships.MembershipError) return { error: err.message };
    console.error("[membership action]", err);
    return { error: "Something went wrong." };
  }
};

/** Creator sets up / edits / switches their membership offer. */
export async function saveMembershipOfferAction(input: { priceCoins: number; blurb?: string; active: boolean }) {
  return wrap(async (uid) => {
    await memberships.saveOffer(uid, { priceCoins: Math.round(Number(input.priceCoins)), blurb: input.blurb, active: Boolean(input.active) });
    revalidatePath("/stories/earnings");
    return { ok: true };
  });
}

/** Reader joins a creator's membership (debits coins). */
export async function subscribeAction(authorId: string, storyId?: string) {
  return wrap(async (uid) => {
    const r = await memberships.subscribe(uid, String(authorId));
    if (storyId) revalidatePath(`/stories/${storyId}`);
    revalidatePath("/me/members");
    return r;
  });
}

/** Reader stops auto-renewal (keeps access until the paid period ends). */
export async function cancelMembershipAction(authorId: string, storyId?: string) {
  return wrap(async (uid) => {
    await memberships.cancelMembership(uid, String(authorId));
    if (storyId) revalidatePath(`/stories/${storyId}`);
    revalidatePath("/me/members");
    return { ok: true };
  });
}
