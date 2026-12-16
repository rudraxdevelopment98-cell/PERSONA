"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Search, X } from "lucide-react";
import { EmptyState, Spinner, cx } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import type { ThreadCard } from "@/lib/server/messaging";
import type { PersonResult } from "@/lib/server/discover";
import { searchUsersAction } from "@/app/(app)/discover-actions";

function Avatar({ name, emoji, size = "size-14" }: { name: string; emoji: string | null; size?: string }) {
  return (
    <span className={cx("flex shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-extrabold text-ink", size)}>
      {emoji || name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function ago(iso: string | null): string {
  if (!iso) return "";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return `${Math.floor(s / 604800)}w`;
}

/** Instagram-style conversation row: avatar, bold name, "preview · time", blue unread dot. */
function Row({ c }: { c: ThreadCard }) {
  const t = useT();
  const unread = c.unread > 0;
  const preview = c.lastBody ? `${c.lastFromMe ? `${t("You")}: ` : ""}${c.lastBody}` : t("Say hello");
  return (
    <Link href={`/messages/${c.otherId}`} className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-bg">
      <Avatar name={c.name} emoji={c.avatar} />
      <div className="min-w-0 flex-1">
        <p className={cx("truncate text-[15px] text-ink", unread ? "font-bold" : "font-semibold")}>{c.name}</p>
        <p className={cx("flex items-center gap-1 truncate text-sm", unread ? "font-semibold text-ink" : "text-muted")}>
          <span className="truncate">{preview}</span>
          {c.lastAt && <span className="shrink-0 text-muted">· {ago(c.lastAt)}</span>}
        </p>
      </div>
      {unread && <span aria-label={t("Unread")} className="ml-1 size-2.5 shrink-0 rounded-full bg-sky" />}
    </Link>
  );
}

function PersonRow({ p }: { p: PersonResult }) {
  return (
    <Link href={`/messages/${p.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-bg">
      <Avatar name={p.name} emoji={p.avatar_emoji} size="size-11" />
      <div className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-ink">{p.name}</span>
        <span className="block truncate text-sm text-muted">@{p.username}</span>
      </div>
    </Link>
  );
}

type Tab = "primary" | "general" | "requests";

function Pill({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        "relative inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-bold transition",
        active ? "bg-ink/[0.07] text-ink" : "text-muted hover:text-ink",
      )}
    >
      {label}
      {count ? <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-coral px-1 text-[11px] font-bold leading-[18px] text-white">{count}</span> : null}
    </button>
  );
}

export function MessagesInbox({ threads, requests }: { threads: ThreadCard[]; requests: ThreadCard[] }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>("primary");
  const [people, setPeople] = useState<PersonResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);
  const q = query.trim().toLowerCase();

  // Find any person by name / @username to start a new chat (like Instagram).
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setPeople(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const id = ++seq.current;
    const h = setTimeout(async () => {
      const r = await searchUsersAction(term);
      if (id === seq.current) {
        setPeople(r.error ? [] : (r.results ?? []));
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(h);
  }, [query]);

  const searching = q.length > 0;
  const threadMatches = searching
    ? threads.filter((c) => c.name.toLowerCase().includes(q) || (c.lastBody ?? "").toLowerCase().includes(q))
    : threads;
  const threadIds = new Set(threads.map((c) => c.otherId));
  const newPeople = (people ?? []).filter((p) => !threadIds.has(p.id));
  const unreadThreads = threads.reduce((n, c) => n + (c.unread > 0 ? 1 : 0), 0);

  const list = tab === "requests" ? requests : tab === "general" ? [] : threads;

  return (
    <div className="mx-auto max-w-xl">
      {/* Search */}
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Search")}
          aria-label={t("Search messages")}
          className="h-10 w-full rounded-xl border border-transparent bg-bg pl-10 pr-10 text-sm outline-none transition focus:border-line"
        />
        {query ? (
          <button type="button" aria-label={t("Clear")} onClick={() => setQuery("")} className="absolute right-2.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted transition hover:bg-surface">
            <X className="size-4" />
          </button>
        ) : (
          loading && <Spinner className="absolute right-4 top-1/2 -translate-y-1/2" />
        )}
      </div>

      {searching ? (
        threadMatches.length === 0 && newPeople.length === 0 && !loading ? (
          <EmptyState icon={<Search className="size-6" />} title={t("No results")} description={t("No chats or public profiles match. They may be private.")} />
        ) : (
          <div className="space-y-4">
            {threadMatches.length > 0 && <div className="space-y-0.5">{threadMatches.map((c) => <Row key={c.otherId} c={c} />)}</div>}
            {newPeople.length > 0 && (
              <div>
                <p className="mb-1 px-2 text-xs font-bold uppercase tracking-wide text-muted">{t("Start a new chat")}</p>
                <div className="space-y-0.5">{newPeople.map((p) => <PersonRow key={p.id} p={p} />)}</div>
              </div>
            )}
          </div>
        )
      ) : (
        <>
          {/* Primary / General / Requests tabs */}
          <div className="mb-2 flex items-center gap-1.5">
            <Pill active={tab === "primary"} onClick={() => setTab("primary")} label={t("Primary")} count={tab === "primary" ? 0 : unreadThreads} />
            <Pill active={tab === "general"} onClick={() => setTab("general")} label={t("General")} />
            <Pill active={tab === "requests"} onClick={() => setTab("requests")} label={t("Requests")} count={requests.length} />
          </div>

          {list.length === 0 ? (
            tab === "requests" ? (
              <EmptyState icon={<MessageCircle className="size-6" />} title={t("No message requests")} description={t("Requests from people you don't follow show up here.")} />
            ) : tab === "general" ? (
              <EmptyState icon={<MessageCircle className="size-6" />} title={t("Nothing in General")} description={t("Messages you move to General show up here.")} />
            ) : (
              <EmptyState icon={<MessageCircle className="size-6" />} title={t("No messages yet")} description={t("Search a name above, or open someone's profile and tap Message to start a conversation.")} />
            )
          ) : (
            <div className="space-y-0.5">{list.map((c) => <Row key={c.otherId} c={c} />)}</div>
          )}
        </>
      )}
    </div>
  );
}
