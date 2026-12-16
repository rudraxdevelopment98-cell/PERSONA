"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/db/server";
import { isFeatureHidden } from "@/lib/server/features";
import * as stories from "@/lib/server/stories";
import { report as fileReport } from "@/lib/server/social";
import { getUserAI } from "@/lib/server/ai-connection";
import { getPlan } from "@/lib/server/plan";
import { getUserState } from "@/lib/server/state";
import { generateStructured, runWithAIContext, runWithUserAI, AIError } from "@/lib/ai/client";
import { STORY_WRITER_SYSTEM } from "@/lib/ai/prompts";

async function guard() {
  if (await isFeatureHidden("stories")) throw new stories.StoryError("Stories are not available.");
  return requireUser();
}

const wrap = async <T>(fn: (user: { id: string }) => Promise<T>): Promise<{ data?: T; error?: string }> => {
  try {
    const { user } = await guard();
    return { data: await fn(user) };
  } catch (err) {
    if (err instanceof stories.StoryError || err instanceof AIError) return { error: err.message };
    console.error("[stories action]", err);
    return { error: "Something went wrong." };
  }
};

export async function createStoryAction(input: unknown) {
  const s = z.object({ title: z.string(), summary: z.string().optional(), cover: z.string().optional(), language: z.string().optional(), tags: z.array(z.string()).optional(), kind: z.string().optional(), rating: z.string().optional() }).safeParse(input);
  if (!s.success) return { error: "Check the story details." };
  return wrap(async (u) => {
    const id = await stories.createStory(u.id, s.data);
    revalidatePath("/stories");
    return { id };
  });
}

export async function updateStoryAction(storyId: string, input: unknown) {
  const s = z.object({ title: z.string().optional(), summary: z.string().optional(), cover: z.string().optional(), language: z.string().optional(), tags: z.array(z.string()).optional(), rating: z.string().optional() }).safeParse(input);
  if (!s.success) return { error: "Check the story details." };
  return wrap(async (u) => { await stories.updateStory(u.id, storyId, s.data); revalidatePath(`/stories/${storyId}`); return { ok: true }; });
}

export async function savePartAction(storyId: string, input: unknown) {
  const s = z.object({ id: z.string().optional(), title: z.string().optional(), body: z.string(), isLocked: z.boolean().optional() }).safeParse(input);
  if (!s.success) return { error: "Write something first." };
  return wrap(async (u) => { const id = await stories.savePart(u.id, storyId, s.data); revalidatePath(`/stories/${storyId}`); return { id }; });
}

export async function deletePartAction(partId: string) {
  return wrap(async (u) => { await stories.deletePart(u.id, partId); return { ok: true }; });
}

export async function publishStoryAction(storyId: string) {
  return wrap(async (u) => { await stories.publishStory(u.id, storyId); revalidatePath("/stories"); revalidatePath(`/stories/${storyId}`); return { ok: true }; });
}

export async function unpublishStoryAction(storyId: string) {
  return wrap(async (u) => { await stories.unpublishStory(u.id, storyId); revalidatePath("/stories"); return { ok: true }; });
}

export async function deleteStoryAction(storyId: string) {
  return wrap(async (u) => { await stories.deleteStory(u.id, storyId); revalidatePath("/stories"); return { ok: true }; });
}

export async function likeStoryAction(storyId: string) {
  return wrap((u) => stories.toggleLike(u.id, storyId));
}

export async function saveStoryAction(storyId: string) {
  return wrap(async (u) => ({ saved: await stories.toggleSave(u.id, storyId) }));
}

export async function followAuthorAction(authorId: string) {
  return wrap((u) => stories.toggleFollow(u.id, authorId));
}

export async function respondFollowAction(followerId: string, accept: boolean) {
  return wrap(async (u) => {
    await stories.respondFollow(u.id, followerId, Boolean(accept));
    revalidatePath("/follow-requests");
    return { ok: true };
  });
}

export async function commentAction(storyId: string, body: string) {
  return wrap(async (u) => { await stories.addComment(u.id, storyId, String(body)); revalidatePath(`/stories/${storyId}`); return { ok: true }; });
}

export async function removeCommentAction(storyId: string, commentId: string) {
  return wrap(async (u) => { await stories.removeComment(u.id, commentId); revalidatePath(`/stories/${storyId}`); return { ok: true }; });
}

export async function recordReadAction(storyId: string, partId: string, progress: number) {
  return wrap(async (u) => { await stories.recordRead(u.id, storyId, partId, Number(progress) || 0); return { ok: true }; });
}

export async function reportStoryAction(storyId: string, title: string, reason: string) {
  return wrap(async (u) => {
    // Report files against the story's author, with the story noted — reuses the admin moderation queue.
    const author = await (await import("@/lib/server/stories")).getForRead(u.id, storyId);
    if (!author) throw new stories.StoryError("Story not found.");
    await fileReport(u.id, { userId: author.author.id }, String(reason).slice(0, 80) || "inappropriate", `Story: "${String(title).slice(0, 100)}" (${storyId})`);
    return { ok: true };
  });
}

/** AI writing assist. mode: draft (incident → story), continue, titles, polish. */
export async function assistAction(mode: "draft" | "continue" | "titles" | "polish", payload: { text?: string; direction?: string; length?: "short" | "medium" | "long" }) {
  return wrap(async (u) => {
    const { db } = await requireUser();
    const state = await getUserState().then((r) => r.state).catch(() => null);
    const lang = state?.profile.language ?? "en";
    const ai = await getUserAI(db, u.id);
    const tier = (await getPlan(u.id)).plan;
    const text = String(payload.text ?? "").slice(0, 8000);
    const len = payload.length === "long" ? "600-900 words" : payload.length === "short" ? "150-300 words" : "300-550 words";

    const run = <S extends z.ZodType>(prompt: string, schema: S) =>
      runWithAIContext({ userId: u.id, feature: "stories", tier }, () => runWithUserAI(ai, () => generateStructured({ system: STORY_WRITER_SYSTEM, prompt, schema, effort: "medium", language: lang })));

    if (mode === "draft") {
      if (!text.trim()) throw new stories.StoryError("Tell me what happened first.");
      const out = await run(
        `Turn this into a ${len} story for the library. Give a short catchy title, a one-line summary, and the story body.\n\nWhat the user shared:\n${text}`,
        z.object({ title: z.string(), summary: z.string(), body: z.string() }),
      );
      return { title: out.title.slice(0, 120), summary: out.summary.slice(0, 300), body: out.body.slice(0, 40000) };
    }
    if (mode === "continue") {
      if (!text.trim()) throw new stories.StoryError("Write a little first, then I'll continue.");
      const out = await run(
        `Continue this story naturally for a few more paragraphs${payload.direction ? ` (${String(payload.direction).slice(0, 200)})` : ""}. Return only the new continuation, not the earlier text.\n\nStory so far:\n${text}`,
        z.object({ body: z.string() }),
      );
      return { body: out.body.slice(0, 20000) };
    }
    if (mode === "polish") {
      if (!text.trim()) throw new stories.StoryError("Nothing to polish yet.");
      const out = await run(`Rewrite this more vividly and cleanly, keeping the meaning, length and voice.\n\n${text}`, z.object({ body: z.string() }));
      return { body: out.body.slice(0, 40000) };
    }
    // titles
    const out = await run(`Suggest 5 short, catchy titles for this story. Return a list.\n\n${text || payload.direction || ""}`, z.object({ titles: z.array(z.string()) }));
    return { titles: out.titles.slice(0, 5).map((s) => s.slice(0, 120)) };
  });
}
