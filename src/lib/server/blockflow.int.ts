import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createTestUser, deleteTestUsers } from "@/test/db";
import { sendMessage } from "@/lib/server/messaging";
import { toggleFollow, addComment, createStory, savePart, publishStory } from "@/lib/server/stories";
import { blockUser, unblockUser } from "@/lib/server/social";

/**
 * Block enforcement (Batch 1) as a permanent regression test. Exercises the real
 * server functions against the local Postgres: normal contact works, a block
 * refuses new DMs / follows / comments in both directions, and unblocking
 * restores contact.
 */
describe("block enforcement across DMs, follows and comments", () => {
  let A = "";
  let B = "";
  let storyB = "";

  beforeAll(async () => {
    A = await createTestUser();
    B = await createTestUser();
    storyB = await createStory(B, { title: "B's story" });
    await savePart(B, storyB, { body: "A first part long enough to publish." });
    await publishStory(B, storyB);
  });

  afterAll(() => deleteTestUsers([A, B]));

  it("before any block: A can DM, follow and comment", async () => {
    await expect(sendMessage(A, B, "hello")).resolves.toBeTypeOf("string");
    await expect(toggleFollow(A, B)).resolves.toMatchObject({});
    await expect(addComment(A, storyB, "nice story")).resolves.toBeUndefined();
  });

  it("after B blocks A: new contact is refused in both directions", async () => {
    await blockUser(B, A);
    await expect(sendMessage(A, B, "hi again")).rejects.toThrow(/can't message/i);
    await expect(sendMessage(B, A, "hi")).rejects.toThrow(/can't message/i); // symmetric
    // An existing follow can still be toggled OFF while blocked...
    await expect(toggleFollow(A, B)).resolves.toMatchObject({ following: false });
    // ...but a new follow cannot be created.
    await expect(toggleFollow(A, B)).rejects.toThrow(/can't follow/i);
    await expect(addComment(A, storyB, "again")).rejects.toThrow(/can't comment/i);
  });

  it("after unblock: contact works again", async () => {
    await unblockUser(B, A);
    await expect(sendMessage(A, B, "friends again")).resolves.toBeTypeOf("string");
    await expect(toggleFollow(A, B)).resolves.toMatchObject({});
  });
});
