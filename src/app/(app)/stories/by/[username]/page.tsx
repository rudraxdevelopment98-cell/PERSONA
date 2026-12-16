import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Legacy author route — the profile now lives at a single canonical URL (/u/[username])
 *  so a user's profile looks identical wherever it is opened from. */
export default async function AuthorRedirect({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  redirect(`/u/${encodeURIComponent(username)}`);
}
