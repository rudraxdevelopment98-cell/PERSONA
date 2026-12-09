"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/db/server";
import { GENDER_IDS, dobError } from "@/lib/domain/identity";

const schema = z.object({
  display_name: z.string().trim().min(2, "Enter your name (at least 2 characters).").max(80),
  gender: z.enum(GENDER_IDS as [string, ...string[]]),
  date_of_birth: z.string(),
});

export async function saveOnboarding(input: unknown): Promise<{ error?: string }> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check your details." };
  const dobErr = dobError(parsed.data.date_of_birth);
  if (dobErr) return { error: dobErr };

  const { db, user } = await requireUser();
  const { error } = await db
    .from("profiles")
    .update({
      display_name: parsed.data.display_name,
      gender: parsed.data.gender,
      date_of_birth: parsed.data.date_of_birth,
      onboarded_at: new Date().toISOString(),
    })
    .eq("id", user.id);
  if (error) return { error: "Could not save your profile. Please try again." };

  revalidatePath("/", "layout");
  return {};
}
