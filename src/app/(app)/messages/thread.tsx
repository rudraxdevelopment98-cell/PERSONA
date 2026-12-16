"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Send } from "lucide-react";
import { Alert, Button, Spinner, cx } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import type { ThreadView, DMMessage } from "@/lib/server/messaging";
import { sendMessageAction, acceptRequestAction } from "../messages-actions";

function sameDay(a: string, b: string) {
  const x = new Date(a), y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
}

function dayLabel(iso: string, t: (s: string) => string) {
  const d = new Date(iso), now = new Date();
  const dayMs = 86400000;
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(d)) / dayMs);
  if (diff === 0) return t("Today");
  if (diff === 1) return t("Yesterday");
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", ...(now.getFullYear() !== d.getFullYear() ? { year: "numeric" } : {}) });
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

export function MessageThread({ thread }: { thread: ThreadView }) {
  const t = useT();
  const router = useRouter();
  const [messages, setMessages] = useState<DMMessage[]>(thread.messages);
  const [text, setText] = useState("");
  const [isRequest, setIsRequest] = useState(thread.isRequest);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const profileHref = thread.username ? `/u/${thread.username}` : "/messages";

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length]);

  const grow = (el: HTMLTextAreaElement | null) => { if (el) { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 128) + "px"; } };

  const send = () => {
    const body = text.trim();
    if (!body || pending) return;
    setError(null);
    setText("");
    if (taRef.current) taRef.current.style.height = "auto";
    const optimistic: DMMessage = { id: `tmp-${Date.now()}`, mine: true, body, at: new Date().toISOString() };
    setMessages((m) => [...m, optimistic]);
    setIsRequest(false);
    start(async () => {
      const r = await sendMessageAction(thread.otherId, body);
      if (r.error) { setError(r.error); setMessages((m) => m.filter((x) => x.id !== optimistic.id)); setText(body); }
      else router.refresh();
    });
  };

  const accept = () => start(async () => {
    const r = await acceptRequestAction(thread.otherId);
    if (r.error) setError(r.error);
    else { setIsRequest(false); router.refresh(); }
  });

  const avatar = (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-extrabold text-ink">
      {thread.avatar || thread.name.slice(0, 1).toUpperCase()}
    </span>
  );

  return (
    <div className="mx-auto flex h-[calc(100dvh-10.5rem)] max-w-xl flex-col">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-line pb-3">
        <Link href="/messages" aria-label={t("Back")} className="-ml-1.5 rounded-full p-1.5 text-ink transition hover:bg-bg"><ArrowLeft className="size-5" /></Link>
        <Link href={profileHref} className="flex min-w-0 flex-1 items-center gap-2.5">
          {avatar}
          <span className="min-w-0">
            <span className="block truncate font-bold leading-tight text-ink">{thread.name}</span>
            {thread.username && <span className="block truncate text-xs leading-tight text-muted">@{thread.username}</span>}
          </span>
        </Link>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-1 overflow-y-auto px-1 py-4">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            {avatar}
            <p className="font-bold text-ink">{thread.name}</p>
            <p className="text-sm text-muted">{t("Say hello")} 👋</p>
          </div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const next = messages[i + 1];
          const newDay = !prev || !sameDay(prev.at, m.at);
          const groupStart = newDay || prev.mine !== m.mine;
          const groupEnd = !next || next.mine !== m.mine || !sameDay(next.at, m.at);
          return (
            <div key={m.id}>
              {newDay && (
                <div className="my-3 flex justify-center">
                  <span className="rounded-full bg-bg px-3 py-1 text-[11px] font-semibold text-muted">{dayLabel(m.at, t)}</span>
                </div>
              )}
              <div className={cx("flex", m.mine ? "justify-end" : "justify-start", groupStart ? "mt-2" : "mt-0.5")}>
                <div className={cx("flex max-w-[80%] flex-col", m.mine ? "items-end" : "items-start")}>
                  <span
                    className={cx(
                      "whitespace-pre-wrap break-words px-3.5 py-2 text-sm leading-snug",
                      m.mine ? "bg-primary text-white" : "bg-bg text-ink",
                      // Instagram-style grouped rounding
                      "rounded-2xl",
                      m.mine
                        ? cx(!groupStart && "rounded-tr-md", !groupEnd && "rounded-br-md")
                        : cx(!groupStart && "rounded-tl-md", !groupEnd && "rounded-bl-md"),
                    )}
                  >
                    {m.body}
                  </span>
                  {groupEnd && <span className="mt-1 px-1 text-[10px] text-muted">{timeOf(m.at)}</span>}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {error && <Alert tone="danger">{t(error)}</Alert>}

      {/* Composer / request */}
      {isRequest ? (
        <div className="rounded-2xl border border-line bg-surface p-4 text-center">
          <p className="text-sm text-muted">{t("{0} wants to send you a message.", thread.name)}</p>
          <div className="mt-3 flex justify-center">
            <Button onClick={accept} disabled={pending}>{pending ? <Spinner /> : null} {t("Accept")}</Button>
          </div>
        </div>
      ) : (
        <div className="flex items-end gap-2 pt-2">
          <textarea
            ref={taRef}
            value={text}
            onChange={(e) => { setText(e.target.value); grow(e.target); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            rows={1}
            maxLength={4000}
            placeholder={t("Message…")}
            className="max-h-32 min-h-11 flex-1 resize-none rounded-[1.4rem] border border-line bg-surface px-4 py-2.5 text-sm outline-none transition focus:border-primary"
          />
          <button
            type="button"
            onClick={send}
            disabled={pending || !text.trim()}
            aria-label={t("Send")}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-white transition active:scale-95 disabled:opacity-40"
          >
            <Send className="size-5" />
          </button>
        </div>
      )}
    </div>
  );
}
