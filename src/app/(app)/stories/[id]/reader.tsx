"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Coins, Crown, Eye, Flag, Gift, Loader2, Lock, MoreHorizontal, Pencil, Send, Sparkles, Trash2 } from "lucide-react";
import { Button, Textarea } from "@/components/ui";
import { LikeButton, SaveButton, FollowButton } from "@/components/stories";
import { ListenButton } from "@/components/listen-button";
import { coverAccent } from "@/lib/domain/moments";
import type { StoryFull, Comment } from "@/lib/server/stories";
import { recordReadAction, commentAction, removeCommentAction, reportStoryAction, publishStoryAction, unpublishStoryAction, deleteStoryAction } from "../../stories-actions";
import { unlockPartAction, tipAction } from "../../stories-coins-actions";
import { subscribeAction, cancelMembershipAction } from "../../stories-membership-actions";
import { useT } from "@/lib/i18n/client";

type GatedPart = { id: string; idx: number; title: string | null; isLocked: boolean; locked: boolean; body: string };

type Membership = {
  enabled: boolean;
  isMember: boolean;
  offer: { priceCoins: number; blurb: string | null } | null;
  renewsAt: string | null;
  canceled: boolean;
} | null;

function Avatar({ name, emoji }: { name: string; emoji: string | null }) {
  return <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-extrabold text-ink">{emoji || name.slice(0, 1).toUpperCase()}</span>;
}

function Body({ text }: { text: string }) {
  return <div className="story-body space-y-5 font-serif text-[18px] leading-[1.75] text-ink">{text.split(/\n{2,}/).map((p, i) => <p key={i}>{p.split("\n").map((l, j) => <span key={j}>{l}{j < p.split("\n").length - 1 && <br />}</span>)}</p>)}</div>;
}

function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return iso.slice(0, 10);
  }
}

export function Reader({ story, parts, comments: comments0, canComment, coins: coins0, unlockCost, tipOptions, membership }: { story: StoryFull; parts: GatedPart[]; comments: Comment[]; canComment: boolean; coins: number; unlockCost: number; tipOptions: number[]; membership: Membership }) {
  const t = useT();
  const router = useRouter();
  const [comments, setComments] = useState(comments0);
  const [coins, setCoins] = useState(coins0);
  const [text, setText] = useState("");
  const [menu, setMenu] = useState(false);
  const [reported, setReported] = useState(false);
  const [tipOpen, setTipOpen] = useState(false);
  const [tipMsg, setTipMsg] = useState<string | null>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinMsg, setJoinMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const firstPart = parts[0];

  // Reading-progress bar + reading-time, like the in-session story reader.
  const articleRef = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);
  const words = useMemo(
    () => parts.reduce((n, p) => n + (!p.locked && p.body ? p.body.trim().split(/\s+/).filter(Boolean).length : 0), 0),
    [parts],
  );
  const minutes = Math.max(1, Math.round(words / 220));
  useEffect(() => {
    const onScroll = () => {
      const el = articleRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : rect.bottom <= window.innerHeight ? 1 : 0;
      setProgress(Math.round(p * 100));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // The text a listener can actually hear = the parts they can read, in order.
  const paragraphs = useMemo(() => {
    const out: string[] = [story.title];
    for (const p of parts) {
      if (p.locked || !p.body) continue;
      if (p.title) out.push(p.title);
      for (const para of p.body.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)) out.push(para);
    }
    return out;
  }, [story.title, parts]);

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
      if (!r.error) { setTipOpen(false); if (r.data) setCoins(r.data.balance); router.refresh(); }
    });
  const join = () =>
    start(async () => {
      const r = await subscribeAction(story.author.id, story.id);
      if (r.error) { setJoinMsg(r.error); return; }
      setJoinOpen(false);
      if (r.data) setCoins(r.data.balance);
      router.refresh();
    });
  const cancelMembership = () =>
    start(async () => {
      const r = await cancelMembershipAction(story.author.id, story.id);
      if (!r.error) router.refresh();
    });

  const offer = membership?.offer ?? null;
  const isMember = Boolean(membership?.isMember);

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-50 h-[3px] bg-line/25 motion-reduce:hidden" aria-hidden>
        <div className="h-full origin-left bg-primary transition-transform duration-150 ease-out" style={{ transform: `scaleX(${progress / 100})` }} />
      </div>
      <article ref={articleRef} className="mx-auto max-w-[680px] pb-10">
      <div>
        {(story.kind === "series" || story.status !== "published") && (
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            {story.kind === "series" && <span className="rounded-full border px-2.5 py-0.5 text-xs font-bold" style={{ color: coverAccent(story.cover), borderColor: coverAccent(story.cover) }}>{t("Series · {0}", parts.length)}</span>}
            {story.status !== "published" && <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-bold text-muted">{t("Draft")}</span>}
          </div>
        )}
        <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink sm:text-[30px]">{story.title}</h1>
        {story.summary && <p className="mt-1.5 text-muted">{story.summary}</p>}
        {words > 0 && <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted">{t("Story · {0} words · about {1} min", words.toLocaleString(), minutes)}</p>}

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

        {isMember && (
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold" style={{ color: coverAccent(story.cover), borderColor: coverAccent(story.cover) }}>
            <Crown className="size-3.5" /> {membership?.canceled && membership.renewsAt ? t("Member until {0}", fmtDate(membership.renewsAt)) : t("Member")}
          </div>
        )}

        {story.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {story.tags.map((tag) => <Link key={tag} href={`/stories/explore?q=${encodeURIComponent(tag)}`} className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-muted hover:text-ink">#{tag}</Link>)}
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
            <button type="button" onClick={() => { if (confirm(t("Delete this story? This can't be undone."))) start(async () => { await deleteStoryAction(story.id); router.push("/stories/explore?tab=mine"); }); }} className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-danger"><Trash2 className="size-4" /> {t("Delete")}</button>
          </div>
        )}
      </div>

      {/* audio narration */}
      {story.status === "published" && paragraphs.length > 1 && (
        <div className="mt-4">
          <ListenButton paragraphs={paragraphs} ai={null} />
        </div>
      )}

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
                  {offer && (
                    <button type="button" onClick={() => { setJoinMsg(null); setJoinOpen(true); }} className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent"><Crown className="size-4" /> {t("Or join members · {0} coins/mo", offer.priceCoins)}</button>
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

      {/* membership offer (when the reader can see content but isn't a member yet) */}
      {offer && !isMember && story.status === "published" && (
        <div className="mt-8 rounded-2xl border p-5" style={{ borderColor: coverAccent(story.cover) }}>
          <p className="flex items-center gap-2 font-extrabold text-ink"><Crown className="size-4" style={{ color: coverAccent(story.cover) }} /> {t("Become a member of {0}", story.author.name)}</p>
          <p className="mt-1 text-sm text-muted">{offer.blurb || t("Read every premium part from this writer, free, while you're a member.")}</p>
          <div className="mt-3 flex items-center gap-3">
            <Button onClick={() => { setJoinMsg(null); setJoinOpen(true); }} disabled={pending}><Crown className="size-4" /> {t("Join · {0} coins/mo", offer.priceCoins)}</Button>
            <span className="text-xs text-muted">{t("Cancel any time")}</span>
          </div>
        </div>
      )}

      {/* member: manage */}
      {isMember && !membership?.canceled && story.status === "published" && (
        <div className="mt-8 flex items-center justify-between rounded-2xl border border-line bg-surface p-4">
          <p className="text-sm text-muted">{membership?.renewsAt ? t("Renews {0}", fmtDate(membership.renewsAt)) : t("You're a member.")}</p>
          <button type="button" onClick={cancelMembership} disabled={pending} className="text-sm font-semibold text-muted hover:text-danger">{t("Cancel membership")}</button>
        </div>
      )}

      {/* join confirm sheet */}
      {joinOpen && offer && (
        <div className="mt-4 rounded-2xl border p-4" style={{ borderColor: coverAccent(story.cover) }}>
          <p className="mb-1 flex items-center gap-2 font-bold text-ink"><Crown className="size-4" style={{ color: coverAccent(story.cover) }} /> {t("Join {0}", story.author.name)}</p>
          <p className="mb-3 text-xs text-muted">{t("{0} coins now, then every month. You have {1} coins. The writer keeps 70%.", offer.priceCoins, coins)}</p>
          <div className="flex flex-wrap items-center gap-2">
            {coins >= offer.priceCoins ? (
              <Button onClick={join} disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Crown className="size-4" />} {t("Confirm · {0} coins", offer.priceCoins)}</Button>
            ) : (
              <Link href="/stories/wallet" className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-bold text-white"><Coins className="size-4" /> {t("Get coins")}</Link>
            )}
            <button type="button" onClick={() => setJoinOpen(false)} className="text-sm font-semibold text-muted">{t("Not now")}</button>
          </div>
          {joinMsg && <p className="mt-2 text-sm font-semibold text-danger">{joinMsg}</p>}
        </div>
      )}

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
    </>
  );
}
