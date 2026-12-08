"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { BookOpen, Bookmark, Eye, Heart, UserPlus, UserCheck } from "lucide-react";
import { coverAccent } from "@/lib/domain/moments";
import { likeStoryAction, saveStoryAction, followAuthorAction } from "@/app/(app)/stories-actions";
import type { StoryCard as Card } from "@/lib/server/stories";
import { cx } from "./ui";
import { haptic } from "./motion";
import { useT } from "@/lib/i18n/client";

function Avatar({ name, emoji, size = "size-6" }: { name: string; emoji: string | null; size?: string }) {
  return (
    <span className={cx("flex shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-extrabold text-ink", size)}>
      {emoji || name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** A light, bordered surface with a coloured left accent (no heavy fills). */
export function StoryCover({ cover, className, children }: { cover: string | null; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cx("relative flex items-end overflow-hidden rounded-2xl border border-line bg-surface", className)} style={{ borderLeftWidth: 5, borderLeftColor: coverAccent(cover) }}>
      {children}
    </div>
  );
}

export function LikeButton({ storyId, liked: liked0, likes: likes0 }: { storyId: string; liked: boolean; likes: number }) {
  const t = useT();
  const [liked, setLiked] = useState(liked0);
  const [likes, setLikes] = useState(likes0);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={t("Like")}
      onClick={(e) => { e.preventDefault(); haptic(); setLiked((v) => !v); setLikes((n) => n + (liked ? -1 : 1)); start(async () => { const r = await likeStoryAction(storyId); if (r.data) { setLiked(r.data.liked); setLikes(r.data.likes); } }); }}
      disabled={pending}
      className={cx("inline-flex min-h-6 items-center gap-1 text-sm font-semibold transition", liked ? "text-coral" : "text-muted hover:text-ink")}
    >
      <Heart className={cx("size-4", liked && "fill-current")} /> {likes}
    </button>
  );
}

export function SaveButton({ storyId, saved: saved0 }: { storyId: string; saved: boolean }) {
  const t = useT();
  const [saved, setSaved] = useState(saved0);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? t("Saved") : t("Save")}
      onClick={(e) => { e.preventDefault(); haptic(); setSaved((v) => !v); start(async () => { const r = await saveStoryAction(storyId); if (r.data) setSaved(r.data.saved); }); }}
      disabled={pending}
      className={cx("inline-flex min-h-6 min-w-6 items-center justify-center gap-1 text-sm font-semibold transition", saved ? "text-accent" : "text-muted hover:text-ink")}
    >
      <Bookmark className={cx("size-4", saved && "fill-current")} />
    </button>
  );
}

export function FollowButton({ authorId, following: f0, className }: { authorId: string; following: boolean; className?: string }) {
  const t = useT();
  const [f, setF] = useState(f0);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      onClick={() => { haptic(); setF((v) => !v); start(async () => { const r = await followAuthorAction(authorId); if (r.data) setF(r.data.following); }); }}
      disabled={pending}
      className={cx("inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold transition active:scale-95", f ? "bg-primary-soft text-ink" : "border-2 border-accent text-accent hover:bg-accent-soft", className)}
    >
      {f ? <><UserCheck className="size-4" /> {t("Following")}</> : <><UserPlus className="size-4" /> {t("Follow")}</>}
    </button>
  );
}

export function StoryCard({ card, canAct = true }: { card: Card; canAct?: boolean }) {
  const t = useT();
  const accent = coverAccent(card.cover);
  return (
    <Link href={`/stories/${card.id}`} className="group block">
      <article className="rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:shadow-card" style={{ borderLeftWidth: 4, borderLeftColor: accent }}>
        {(card.kind === "series" || card.status === "draft") && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {card.kind === "series" && <span className="rounded-full border px-2 py-0.5 text-[11px] font-bold" style={{ color: accent, borderColor: accent }}>{t("Series · {0}", card.parts)}</span>}
            {card.status === "draft" && <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-bold text-muted">{t("Draft")}</span>}
          </div>
        )}
        <h3 className="line-clamp-2 font-extrabold leading-snug text-ink">{card.title}</h3>
        {card.summary && <p className="mt-1 line-clamp-2 text-sm text-muted">{card.summary}</p>}
        <div className="mt-3 flex items-center gap-2">
          <Avatar name={card.author.name} emoji={card.author.avatar} />
          <span className="min-w-0 flex-1 truncate text-xs font-semibold text-muted">{card.author.name}</span>
          <span className="inline-flex items-center gap-1 text-xs text-muted"><Eye className="size-3.5" /> {card.reads}</span>
          {canAct ? (
            <span onClick={(e) => e.preventDefault()}><LikeButton storyId={card.id} liked={Boolean(card.liked)} likes={card.likes} /></span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-muted"><Heart className="size-3.5" /> {card.likes}</span>
          )}
        </div>
      </article>
    </Link>
  );
}

export function StoryGrid({ cards, empty }: { cards: Card[]; empty?: React.ReactNode }) {
  if (!cards.length) return <>{empty}</>;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {cards.map((c) => <StoryCard key={c.id} card={c} />)}
    </div>
  );
}

/** A compact tile for the dense, two-up Explore grid. */
export function ExploreCard({ card }: { card: Card }) {
  const t = useT();
  const accent = coverAccent(card.cover);
  return (
    <Link href={`/stories/${card.id}`} className="group block">
      <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface transition hover:-translate-y-0.5 hover:shadow-card">
        <div className="flex min-h-20 flex-col justify-end p-3" style={{ background: `${accent}12`, borderLeftWidth: 4, borderLeftColor: accent }}>
          {card.kind === "series" && <span className="mb-1 w-fit rounded-full border px-1.5 py-0.5 text-[10px] font-bold" style={{ color: accent, borderColor: accent }}>{t("Series · {0}", card.parts)}</span>}
          <h3 className="line-clamp-3 text-sm font-extrabold leading-snug text-ink">{card.title}</h3>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-2">
          <Avatar name={card.author.name} emoji={card.author.avatar} size="size-5" />
          <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-muted">{card.author.name}</span>
          <span className="inline-flex items-center gap-0.5 text-[11px] text-muted"><Heart className="size-3" /> {card.likes}</span>
        </div>
      </article>
    </Link>
  );
}

export function ExploreGrid({ cards, empty }: { cards: Card[]; empty?: React.ReactNode }) {
  if (!cards.length) return <>{empty}</>;
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {cards.map((c) => <ExploreCard key={c.id} card={c} />)}
    </div>
  );
}

/** A large, single-column card for the Instagram-style home feed. */
export function FeedCard({ card }: { card: Card }) {
  const t = useT();
  const accent = coverAccent(card.cover);
  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center gap-2.5 px-4 py-3">
        <Avatar name={card.author.name} emoji={card.author.avatar} size="size-9" />
        <Link href={card.author.username ? `/stories/by/${card.author.username}` : `/stories/${card.id}`} className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-ink">{card.author.name}</p>
          {card.author.username && <p className="truncate text-xs text-muted">@{card.author.username}</p>}
        </Link>
        {card.kind === "series" && <span className="shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold" style={{ color: accent, borderColor: accent }}>{t("Series · {0}", card.parts)}</span>}
      </div>
      <Link href={`/stories/${card.id}`} className="group block">
        <div className="relative flex min-h-36 flex-col justify-end border-y border-line p-4 transition group-hover:brightness-[0.98]" style={{ background: `${accent}12`, borderLeftWidth: 5, borderLeftColor: accent }}>
          <h3 className="line-clamp-3 text-lg font-extrabold leading-snug text-ink">{card.title}</h3>
          {card.summary && <p className="mt-1 line-clamp-2 text-sm text-muted">{card.summary}</p>}
        </div>
      </Link>
      <div className="flex items-center gap-3 px-4 py-3">
        <LikeButton storyId={card.id} liked={Boolean(card.liked)} likes={card.likes} />
        <SaveButton storyId={card.id} saved={Boolean(card.saved)} />
        <span className="inline-flex items-center gap-1 text-xs text-muted"><Eye className="size-3.5" /> {card.reads}</span>
        <Link href={`/stories/${card.id}`} className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-white transition active:scale-95">
          <BookOpen className="size-4" /> {t("Read")}
        </Link>
      </div>
    </article>
  );
}

export function StoryFeed({ cards, empty }: { cards: Card[]; empty?: React.ReactNode }) {
  if (!cards.length) return <>{empty}</>;
  return <div className="mx-auto max-w-xl space-y-4">{cards.map((c) => <FeedCard key={c.id} card={c} />)}</div>;
}

export function WriteCta() {
  const t = useT();
  return (
    <Link href="/stories/new" className="flex items-center justify-center gap-2 rounded-2xl border-2 border-accent px-4 py-3 text-sm font-bold text-accent transition active:scale-[0.99] hover:bg-accent-soft">
      <BookOpen className="size-5" /> {t("Write a story")}
    </Link>
  );
}
