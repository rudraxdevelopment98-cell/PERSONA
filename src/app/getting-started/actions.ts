"use server";

import { requireUser } from "@/lib/db/server";
import { completeOnboarding, DiscoverError, saveDiscovery } from "@/lib/server/discover";
import { saveProfileCard } from "@/lib/server/moments";

type Input = {
  name?: string;
  avatar?: string | null;
  cover?: string;
  bio?: string;
  username?: string;
  isPublic?: boolean;
  items?: string[];
};

/** Saves everything from the profile onboarding wizard and marks it complete. */
export async function finishProfileSetupAction(input: Input): Promise<{ ok?: true; error?: string }> {
  const { user } = await requireUser();
  try {
    await saveProfileCard(user.id, { avatar_emoji: input.avatar ?? null, cover: input.cover, bio: input.bio });
    await saveDiscovery(user.id, {
      username: input.username || undefined,
      isPublic: Boolean(input.isPublic),
      items: input.items,
      bio: input.bio,
    });
    await completeOnboarding(user.id, input.name);
    return { ok: true };
  } catch (err) {
    if (err instanceof DiscoverError) return { error: err.message };
    console.error("[onboarding finish]", err);
    return { error: "Something went wrong. Please try again." };
  }
}

/** Skip the wizard without changing much, but don't nag again. */
export async function skipProfileSetupAction(): Promise<{ ok: true }> {
  const { user } = await requireUser();
  await completeOnboarding(user.id);
  return { ok: true };
}
