"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Search, X } from "lucide-react";
import { EmptyState, Spinner, cx } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import type { ThreadCard } from "@/lib/server/messaging";
import type { PersonResult } from "@/lib/server/discover";
import { searchUsersAction } from "@/app/(app)/discover-actions";

function Avatar({ name, emoji }: { name: string; emoji: string | null }) {
  return (
    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-extrabold text-ink">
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

function Row({ c }: { c: ThreadCard }) {
  const t = useT();
  return (
    <Link href={`/messages/${c.otherId}`} className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-bg">
      <Avatar name={c.name} emoji={c.avatar} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-bold text-ink">{c.name}</span>
          {c.lastAt && <span className="ml-auto shrink-0 text-xs text-muted">{ago(c.lastAt)}</span>}
        </div>
        <p className={cx("truncate text-sm", c.unread > 0 ? "font-semibold text-ink" : "text-muted")}>
          {c.lastFromMe && c.lastBody ? `${t("You")}: ` : ""}{c.lastBody ?? t("Say hello")}
        </p>
      </div>
      {c.unread > 0 && <span className="ml-1 inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-white">{c.unread}</span>}
    </Link>
  );
}

function PersonRow({ p }: { p: PersonResult }) {
  return (
    <Link href={`/messages/${p.id}`} className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-bg">
      <Avatar name={p.name} emoji={p.avatar_emoji} />
      <div className="min-w-0 flex-1">
        <span className="block truncate font-bold text-ink">{p.name}</span>
        <span className="block truncate text-sm text-muted">@{p.username}</span>
      </div>
    </Link>
  );
}

export function MessagesInbox({ threads, requests }: { threads: ThreadCard[]; requests: ThreadCard[] }) {
  const t = useT();
  const [query, setQuery] = useState("");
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
  // People who aren't already in the conversation list.
  const newPeople = (people ?? []).filter((p) => !threadIds.has(p.id));

  return (
    <div className="mx-auto max-w-xl">
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Search messages")}
          aria-label={t("Search messages")}
          className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-10 text-sm outline-none focus:border-primary"
        />
        {query ? (
          <button type="button" aria-label={t("Clear")} onClick={() => setQuery("")} className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted transition hover:bg-bg">
            <X className="size-4" />
          </button>
        ) : (
          loading && <Spinner className="absolute right-4 top-1/2 -translate-y-1/2" />
        )}
      </div>

      {!searching && requests.length > 0 && (
        <Link href={`/messages/${requests[0].otherId}`} className="mb-2 flex items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-3 transition hover:bg-bg">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent"><MessageCircle className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-ink">{t("Message requests")}</p>
            <p className="truncate text-sm text-muted">{t("{0} from people you don't follow", requests.length)}</p>
          </div>
          <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-bold text-white">{requests.length}</span>
        </Link>
      )}

      {searching ? (
        threadMatches.length === 0 && newPeople.length === 0 && !loading ? (
          <EmptyState icon={<Search className="size-6" />} title={t("No results")} description={t("No chats or public profiles match. They may be private.")} />
        ) : (
          <div className="space-y-4">
            {threadMatches.length > 0 && (
              <div className="space-y-0.5">{threadMatches.map((c) => <Row key={c.otherId} c={c} />)}</div>
            )}
            {newPeople.length > 0 && (
              <div>
                <p className="mb-1 px-2 text-xs font-bold uppercase tracking-wide text-muted">{t("Start a new chat")}</p>
                <div className="space-y-0.5">{newPeople.map((p) => <PersonRow key={p.id} p={p} />)}</div>
              </div>
            )}
          </div>
        )
      ) : threads.length === 0 && requests.length === 0 ? (
        <EmptyState icon={<MessageCircle className="size-6" />} title={t("No messages yet")} description={t("Search a name above, or open someone's profile and tap Message to start a conversation.")} />
      ) : (
        <div className="space-y-0.5">
          {threads.map((c) => <Row key={c.otherId} c={c} />)}
        </div>
      )}
    </div>
  );
}
