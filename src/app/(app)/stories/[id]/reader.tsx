"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Coins, Eye, Flag, Gift, Loader2, Lock, MoreHorizontal, Pencil, Send, Sparkles, Trash2 } from "lucide-react";
import { Button, Textarea, cx } from "@/components/ui";
import { LikeButton, SaveButton, FollowButton } from "@/components/stories";
import { coverAccent } from "@/lib/domain/moments";
import type { StoryFull, Comment } from "@/lib/server/stories";
import { recordReadAction, commentAction, removeCommentAction, reportStoryAction, publishStoryAction, unpublishStoryAction, deleteStoryAction } from "../../stories-actions";
import { unlockPartAction, tipAction } from "../../stories-coins-actions";
import { useT } from "@/lib/i18n/client";

type GatedPart = { id: string; idx: number; title: string | null; isLocked: boolean; locked: boolean; body: string };

function Avatar({ name, emoji }: { name: string; emoji: string | null }) {
  return <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-extrabold text-ink">{emoji || name.slice(0, 1).toUpperCase()}</span>;
}

function Body({ text }: { text: string }) {
  return <div className="space-y-4 text-[17px] leading-relaxed text-ink">{text.split(/\n{2,}/).map((p, i) => <p key={i}>{p.split("\n").map((l, j) => <span key={j}>{l}{j < p.split("\n").length - 1 && <br />}</span>)}</p>)}</div>;
}

export function Reader({ story, parts, comments: comments0, canComment, coins, pro, unlockCost, tipOptions }: { story: StoryFull; parts: GatedPart[]; comments: Comment[]; canComment: boolean; coins: number; pro: boolean; unlockCost: number; tipOptions: number[] }) {
  const t = useT();
  const router = useRouter();
  const [comments, setComments] = useState(comments0);
  const [text, setText] = useState("");
  const [menu, setMenu] = useState(false);
  const [reported, setReported] = useState(false);
  const [tipOpen, setTipOpen] = useState(false);
  const [tipMsg, setTipMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const firstPart = parts[0];

  const recorded = useRef(false);
  useEffect(() => {
    if (recorded.current || story.isAuthor || !firstPart) return;
    recorded.current = true;
    recordReadAction(story.id, firstPart.id, 100).catch(() => {});
  }, [story.id, story.isAuthor, firstPart]);

  const submitComment = () =>
    start(async () => {
      const body = text.trim();
      if (!body) return;
      const r = await commentAction(story.id, body);
      if (!r.error) { setText(""); router.refresh(); }
    });
  const removeC = (id: string) => start(async () => { await removeCommentAction(story.id, id); setComments((c) => c.filter((x) => x.id !== id)); });
  const report = () => start(async () => { await reportStoryAction(story.id, story.title, "inappropriate"); setReported(true); setMenu(false); });
  const unlock = (partId: string) => start(async () => { const r = await unlockPartAction(story.id, partId); if (!r.error) router.refresh(); });
  const sendTip = (amount: number) =>
    start(async () => {
      const r = await tipAction(story.author.id, amount, story.id);
      setTipMsg(r.error ?? t("Thank you! 🎁"));
      if (!r.error) { setTipOpen(false); router.refresh(); }
    });

  return (
    <article className="pb-10">
      <div>
        {(story.kind === "series" || story.status !== "published") && (
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            {story.kind === "series" && <span className="rounded-full border px-2.5 py-0.5 text-xs font-bold" style={{ color: coverAccent(story.cover), borderColor: coverAccent(story.cover) }}>{t("Series · {0}", parts.length)}</span>}
            {story.status !== "published" && <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-bold text-muted">{t("Draft")}</span>}
          </div>
        )}
        <h1 className="text-2xl font-extrabold leading-tight text-ink">{story.title}</h1>
        {story.summary && <p className="mt-1.5 text-muted">{story.summary}</p>}

        <div className="mt-3 flex items-center gap-2.5">
          <Avatar name={story.author.name} emoji={story.author.avatar} />
          <Link href={story.author.username ? `/stories/by/${story.author.username}` : "#"} className="min-w-0 flex-1">
            <p className="truncate font-bold text-ink">{story.author.name}</p>
            {story.author.username && <p className="truncate text-xs text-muted">@{story.author.username}</p>}
          </Link>
          {story.isAuthor ? (
            <Link href={`/stories/${story.id}/edit`} className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3.5 py-1.5 text-sm font-bold text-ink"><Pencil className="size-4" /> {t("Edit")}</Link>
          ) : (
            <FollowButton authorId={story.author.id} following={story.following} />
          )}
        </div>

        {story.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {story.tags.map((tag) => <Link key={tag} href={`/stories?tab=foryou&q=${encodeURIComponent(tag)}`} className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-muted hover:text-ink">#{tag}</Link>)}
          </div>
        )}

        {story.isAuthor && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-3">
            {story.status === "published" ? (
              <Button variant="secondary" onClick={() => start(async () => { await unpublishStoryAction(story.id); router.refresh(); })} disabled={pending}>{t("Unpublish")}</Button>
            ) : (
              <Button onClick={() => start(async () => { const r = await publishStoryAction(story.id); if (!r.error) router.refresh(); })} disabled={pending}>{t("Publish")}</Button>
            )}
            <Link href="/stories/earnings" className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent"><Coins className="size-4" /> {t("Earnings")}</Link>
            <button type="button" onClick={() => { if (confirm(t("Delete this story? This can't be undone."))) start(async () => { await deleteStoryAction(story.id); router.push("/stories?tab=mine"); }); }} className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-danger"><Trash2 className="size-4" /> {t("Delete")}</button>
          </div>
        )}
      </div>

      {/* parts */}
      <div className="mt-6 space-y-8">
        {parts.map((p, i) => (
          <section key={p.id}>
            {(story.kind === "series" || parts.length > 1) && (
              <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-muted">
                {p.title || t("Part {0}", i + 1)}
                {p.isLocked && <Lock className="size-3.5 text-accent" />}
              </h2>
            )}
            {p.locked ? (
              <div className="rounded-2xl border border-accent/25 bg-accent-soft/40 p-6 text-center">
                <div className="mx-auto mb-2 flex size-11 items-center justify-center rounded-full bg-accent/15 text-accent"><Lock className="size-5" /></div>
                <p className="font-extrabold text-ink">{t("Premium part")}</p>
                <p className="mx-auto mt-1 max-w-xs text-sm text-muted">{t("Unlock to keep reading, and support the writer.")}</p>
                <div className="mt-4 flex flex-col items-center gap-2">
                  {coins >= unlockCost ? (
                    <Button onClick={() => unlock(p.id)} disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Coins className="size-4" />} {t("Unlock for {0} coins", unlockCost)}</Button>
                  ) : (
                    <Link href="/stories/wallet" className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-bold text-white"><Coins className="size-4" /> {t("Get coins to unlock")}</Link>
                  )}
                  <Link href="/pricing" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary"><Sparkles className="size-4" /> {t("Or read all premium free with Pro")}</Link>
                </div>
              </div>
            ) : (
              <Body text={p.body} />
            )}
          </section>
        ))}
        {parts.length === 0 && <p className="text-muted">{t("This story has no parts yet.")}</p>}
      </div>

      {/* engagement + tip */}
      {story.status === "published" && (
        <div className="mt-8 flex items-center gap-4 border-y border-line py-3">
          <LikeButton storyId={story.id} liked={Boolean(story.liked)} likes={story.likes} />
          <SaveButton storyId={story.id} saved={Boolean(story.saved)} />
          <span className="inline-flex items-center gap-1 text-sm text-muted"><Eye className="size-4" /> {story.reads}</span>
          {!story.isAuthor && (
            <button type="button" onClick={() => setTipOpen((v) => !v)} className="inline-flex items-center gap-1.5 text-sm font-bold text-accent"><Gift className="size-4" /> {t("Tip")}</button>
          )}
          {!story.isAuthor && (
            <div className="relative ml-auto">
              <button type="button" aria-label={t("More")} onClick={() => setMenu((v) => !v)} className="rounded-full p-1.5 text-muted hover:bg-primary-soft"><MoreHorizontal className="size-5" /></button>
              {menu && (
                <div className="absolute right-0 top-9 z-10 w-40 overflow-hidden rounded-xl border border-line bg-surface shadow-card">
                  <button type="button" onClick={report} disabled={reported} className="flex w-full items-center gap-2 px-3 py-2.5 text-sm font-semibold text-ink hover:bg-primary-soft disabled:text-muted"><Flag className="size-4" /> {reported ? t("Reported") : t("Report")}</button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* tip sheet */}
      {tipOpen && !story.isAuthor && (
        <div className="mt-3 rounded-2xl border border-accent/25 bg-accent-soft/40 p-4">
          <p className="mb-2 flex items-center gap-2 font-bold text-ink"><Gift className="size-4 text-accent" /> {t("Tip {0}", story.author.name)}</p>
          <p className="mb-3 text-xs text-muted">{t("You have {0} coins. The writer keeps 70%.", coins)}</p>
          <div className="flex flex-wrap gap-2">
            {tipOptions.map((amt) => (
              <button key={amt} type="button" onClick={() => sendTip(amt)} disabled={pending || coins < amt} className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-surface px-3.5 py-2 text-sm font-bold text-ink disabled:opacity-40"><Coins className="size-4 text-accent" /> {amt}</button>
            ))}
            <Link href="/stories/wallet" className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold text-primary">{t("Get coins")}</Link>
          </div>
          {tipMsg && <p className="mt-2 text-sm font-semibold text-success">{tipMsg}</p>}
        </div>
      )}

      {/* comments */}
      {story.status === "published" && (
        <section className="mt-6">
          <h2 className="mb-3 font-bold text-ink">{t("Comments ({0})", comments.length)}</h2>
          {canComment && (
            <div className="mb-4 flex items-start gap-2">
              <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder={t("Add a kind comment…")} className="min-h-12" />
              <Button onClick={submitComment} disabled={pending || !text.trim()} aria-label={t("Post")}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}</Button>
            </div>
          )}
          <ul className="space-y-3">
            {comments.map((c) => (
              <li key={c.id} className="flex items-start gap-2.5">
                <Avatar name={c.author.name} emoji={c.author.avatar} />
                <div className="min-w-0 flex-1 rounded-2xl bg-primary-soft/60 px-3.5 py-2.5">
                  <p className="text-sm font-bold text-ink">{c.author.name}</p>
                  <p className="whitespace-pre-wrap break-words text-sm text-ink">{c.body}</p>
                </div>
                {(c.mine || story.isAuthor) && <button type="button" onClick={() => removeC(c.id)} aria-label={t("Remove")} className="mt-1 text-muted hover:text-danger"><Trash2 className="size-4" /></button>}
              </li>
            ))}
            {comments.length === 0 && <li className="text-sm text-muted">{t("No comments yet. Be the first.")}</li>}
          </ul>
        </section>
      )}
    </article>
  );
}
