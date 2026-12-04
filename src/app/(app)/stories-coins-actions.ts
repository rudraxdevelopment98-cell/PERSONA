"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/db/server";
import { isFeatureHidden } from "@/lib/server/features";
import { getPlan } from "@/lib/server/plan";
import * as coins from "@/lib/server/coins";
import { StoryError } from "@/lib/server/stories";

async function guard() {
  if (await isFeatureHidden("stories")) throw new StoryError("Stories are not available.");
  return requireUser();
}

const wrap = async <T>(fn: (userId: string) => Promise<T>): Promise<{ data?: T; error?: string }> => {
  try {
    const { user } = await guard();
    return { data: await fn(user.id) };
  } catch (err) {
    if (err instanceof coins.CoinError || err instanceof StoryError) return { error: err.message };
    console.error("[coins action]", err);
    return { error: "Something went wrong." };
  }
};

export async function unlockPartAction(storyId: string, partId: string) {
  return wrap(async (uid) => {
    const r = await coins.unlockPart(uid, partId);
    revalidatePath(`/stories/${storyId}`);
    return r;
  });
}

export async function tipAction(authorId: string, amount: number, storyId?: string) {
  return wrap(async (uid) => {
    const r = await coins.tip(uid, authorId, Math.round(Number(amount)), storyId);
    if (storyId) revalidatePath(`/stories/${storyId}`);
    return r;
  });
}

export async function savePayoutDetailsAction(method: string, value: string) {
  return wrap(async (uid) => {
    await coins.savePayoutDetails(uid, String(method), String(value));
    revalidatePath("/stories/earnings");
    return { ok: true };
  });
}

export async function requestPayoutAction() {
  return wrap(async (uid) => {
    const r = await coins.requestPayout(uid);
    revalidatePath("/stories/earnings");
    return r;
  });
}

/** Records the premium-read credit when a Pro reader opens a locked part (idempotent). */
export async function premiumReadAction(partId: string) {
  return wrap(async (uid) => {
    if ((await getPlan(uid)).plan === "pro") await coins.premiumRead(uid, partId);
    return { ok: true };
  });
}
