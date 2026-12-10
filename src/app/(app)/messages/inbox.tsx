"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { EmptyState, cx } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import type { ThreadCard } from "@/lib/server/messaging";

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

export function MessagesInbox({ threads, requests }: { threads: ThreadCard[]; requests: ThreadCard[] }) {
  const t = useT();
  return (
    <div className="mx-auto max-w-xl">
      {requests.length > 0 && (
        <Link href={`/messages/${requests[0].otherId}`} className="mb-2 flex items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-3 transition hover:bg-bg">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent"><MessageCircle className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-ink">{t("Message requests")}</p>
            <p className="truncate text-sm text-muted">{t("{0} from people you don't follow", requests.length)}</p>
          </div>
          <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-bold text-white">{requests.length}</span>
        </Link>
      )}
      {threads.length === 0 && requests.length === 0 ? (
        <EmptyState icon={<MessageCircle className="size-6" />} title={t("No messages yet")} description={t("Open someone's profile and tap Message to start a conversation.")} />
      ) : (
        <div className="space-y-0.5">
          {threads.map((c) => <Row key={c.otherId} c={c} />)}
        </div>
      )}
    </div>
  );
}
