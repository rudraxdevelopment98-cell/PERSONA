"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { BookOpen, Bookmark, Clock, Eye, Heart, UserPlus, UserCheck } from "lucide-react";
import { coverAccent, coverGradient } from "@/lib/domain/moments";
import { likeStoryAction, saveStoryAction, followAuthorAction } from "@/app/(app)/stories-actions";
import type { StoryCard as Card } from "@/lib/server/stories";
import { cx } from "./ui";
import { haptic } from "./motion";
import { useT } from "@/lib/i18n/client";

function Avatar({ name, emoji, size = "size-6", ring = false }: { name: string; emoji: string | null; size?: string; ring?: boolean }) {
  const inner = (
    <span className={cx("flex shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-extrabold text-ink", size)}>
      {emoji || name.slice(0, 1).toUpperCase()}
    </span>
  );
  if (!ring) return inner;
  return (
    <span className="inline-flex shrink-0 rounded-full bg-gradient-to-tr from-accent via-coral to-primary p-[2px]">
      <span className="rounded-full border-2 border-surface">{inner}</span>
    </span>
  );
}

/** Rich gradient "cover art" with the title overlaid in white — the core of the
 *  image-forward feed. Dark scrim + highlight keep white text legible on any hue. */
function CoverArt({ cover, title, kind, parts, draft, rating, className, titleClass }: { cover: string | null; title: string; kind?: string; parts?: number | null; draft?: boolean; rating?: string; className?: string; titleClass?: string }) {
  const t = useT();
  const [a, b] = coverGradient(cover);
  return (
    <div className={cx("relative isolate flex flex-col justify-end overflow-hidden", className)} style={{ backgroundImage: `linear-gradient(140deg, ${a}, ${b})` }}>
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: "radial-gradient(85% 60% at 82% 6%, rgba(255,255,255,.22), transparent 60%)" }} />
      {/* Soft depth so a photoless gradient reads as designed cover art, not a flat block. */}
      <span aria-hidden className="pointer-events-none absolute -right-6 -top-8 size-28 rounded-full bg-white/10 blur-2xl" />
      <span aria-hidden className="pointer-events-none absolute -bottom-10 -left-8 size-24 rounded-full bg-black/10 blur-2xl" />
      <BookOpen aria-hidden strokeWidth={1.25} className="pointer-events-none absolute -bottom-3 -right-2 z-0 size-20 text-white/[0.08]" />
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: "linear-gradient(to top, rgba(0,0,0,.42), rgba(0,0,0,0) 66%)" }} />
      {rating === "mature" && <span className="absolute right-2.5 top-2.5 z-10 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-sm">{t("18+")}</span>}
      {(kind === "series" || draft) && (
        <div className="relative z-10 mb-1.5 flex flex-wrap gap-1.5">
          {kind === "series" && <span className="w-fit rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">{t("Series · {0}", parts ?? 0)}</span>}
          {draft && <span className="w-fit rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">{t("Draft")}</span>}
        </div>
      )}
      <h3 className={cx("relative z-10 font-extrabold leading-snug text-white [text-wrap:balance] drop-shadow-sm", titleClass)}>{title}</h3>
    </div>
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

export function FollowButton({
  authorId,
  following: f0,
  requested: r0 = false,
  isPrivate = false,
  className,
}: {
  authorId: string;
  following: boolean;
  requested?: boolean;
  isPrivate?: boolean;
  className?: string;
}) {
  const t = useT();
  const [state, setState] = useState<"none" | "following" | "requested">(f0 ? "following" : r0 ? "requested" : "none");
  const [pending, start] = useTransition();

  const toggle = () => {
    haptic();
    // Optimistic: follow a private account => request; a public one => follow.
    setState((s) => (s === "none" ? (isPrivate ? "requested" : "following") : "none"));
    start(async () => {
      const r = await followAuthorAction(authorId);
      if (r.data) setState(r.data.following ? "following" : r.data.requested ? "requested" : "none");
    });
  };

  const soft = state !== "none";
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      className={cx("inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold transition active:scale-95", soft ? "bg-primary-soft text-ink" : "border-2 border-accent text-accent hover:bg-accent-soft", className)}
    >
      {state === "following" ? <><UserCheck className="size-4" /> {t("Following")}</> : state === "requested" ? <><Clock className="size-4" /> {t("Requested")}</> : <><UserPlus className="size-4" /> {t("Follow")}</>}
    </button>
  );
}

export function StoryCard({ card, canAct = true }: { card: Card; canAct?: boolean }) {
  return (
    <Link href={`/stories/${card.id}`} className="group block">
      <article className="overflow-hidden rounded-2xl border border-line bg-surface transition hover:-translate-y-0.5 hover:shadow-card">
        <CoverArt cover={card.cover} title={card.title} kind={card.kind} parts={card.parts} draft={card.status === "draft"} rating={card.rating} className="aspect-[16/10] p-3.5" titleClass="text-base line-clamp-3" />
        <div className="flex items-center gap-2 px-3.5 py-2.5">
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

/** A tall, image-forward tile for the dense, two-up Explore grid. */
export function ExploreCard({ card }: { card: Card }) {
  return (
    <Link href={`/stories/${card.id}`} className="group block">
      <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface transition hover:-translate-y-0.5 hover:shadow-card">
        <CoverArt cover={card.cover} title={card.title} kind={card.kind} parts={card.parts} rating={card.rating} className="aspect-[4/5] p-3" titleClass="text-sm line-clamp-4" />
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
  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
      <div className="flex items-center gap-2.5 px-4 py-3">
        <Avatar name={card.author.name} emoji={card.author.avatar} size="size-9" ring />
        <Link href={card.author.username ? `/stories/by/${card.author.username}` : `/stories/${card.id}`} className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-ink">{card.author.name}</p>
          {card.author.username && <p className="truncate text-xs text-muted">@{card.author.username}</p>}
        </Link>
      </div>
      <Link href={`/stories/${card.id}`} className="group block">
        <CoverArt cover={card.cover} title={card.title} kind={card.kind} parts={card.parts} rating={card.rating} className="min-h-48 p-5 transition group-active:brightness-95" titleClass="text-xl line-clamp-3" />
      </Link>
      <div className="px-4 pb-3 pt-3">
        {card.summary && <p className="mb-3 line-clamp-2 text-sm text-muted">{card.summary}</p>}
        <div className="flex items-center gap-3">
          <LikeButton storyId={card.id} liked={Boolean(card.liked)} likes={card.likes} />
          <SaveButton storyId={card.id} saved={Boolean(card.saved)} />
          <span className="inline-flex items-center gap-1 text-xs text-muted"><Eye className="size-3.5" /> {card.reads}</span>
          <Link href={`/stories/${card.id}`} className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-white transition active:scale-95">
            <BookOpen className="size-4" /> {t("Read")}
          </Link>
        </div>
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
