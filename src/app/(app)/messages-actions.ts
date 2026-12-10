"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/db/server";
import { isFeatureHidden } from "@/lib/server/features";
import * as dm from "@/lib/server/messaging";

async function guard() {
  if (await isFeatureHidden("messaging")) throw new dm.MessageError("Messages are not available.");
  return requireUser();
}

export async function sendMessageAction(toId: string, body: string): Promise<{ ok?: true; error?: string }> {
  try {
    const { user } = await guard();
    await dm.sendMessage(user.id, String(toId), String(body ?? ""));
    revalidatePath(`/messages/${toId}`);
    revalidatePath("/messages");
    return { ok: true };
  } catch (err) {
    if (err instanceof dm.MessageError) return { error: err.message };
    console.error("[dm send]", err);
    return { error: "Could not send. Please try again." };
  }
}

export async function acceptRequestAction(otherId: string): Promise<{ ok?: true; error?: string }> {
  try {
    const { user } = await guard();
    await dm.acceptRequest(user.id, String(otherId));
    revalidatePath(`/messages/${otherId}`);
    revalidatePath("/messages");
    return { ok: true };
  } catch (err) {
    if (err instanceof dm.MessageError) return { error: err.message };
    console.error("[dm accept]", err);
    return { error: "Something went wrong." };
  }
}
