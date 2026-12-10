"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Send } from "lucide-react";
import { Alert, Button, Spinner, cx } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import type { ThreadView, DMMessage } from "@/lib/server/messaging";
import { sendMessageAction, acceptRequestAction } from "../messages-actions";

export function MessageThread({ thread }: { thread: ThreadView }) {
  const t = useT();
  const router = useRouter();
  const [messages, setMessages] = useState<DMMessage[]>(thread.messages);
  const [text, setText] = useState("");
  const [isRequest, setIsRequest] = useState(thread.isRequest);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length]);

  const send = () => {
    const body = text.trim();
    if (!body || pending) return;
    setError(null);
    setText("");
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

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col">
      <div className="mb-3 flex items-center gap-3">
        <Link href="/messages" aria-label={t("Back")} className="rounded-lg p-1.5 text-muted hover:bg-bg hover:text-ink"><ArrowLeft className="size-5" /></Link>
        <Link href={thread.username ? `/stories/by/${thread.username}` : "/messages"} className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-base font-extrabold text-ink">{thread.avatar || thread.name.slice(0, 1).toUpperCase()}</span>
          <span className="min-w-0">
            <span className="block truncate font-bold text-ink">{thread.name}</span>
            {thread.username && <span className="block truncate text-xs text-muted">@{thread.username}</span>}
          </span>
        </Link>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto rounded-2xl border border-line bg-surface p-3">
        {messages.length === 0 && <p className="py-10 text-center text-sm text-muted">{t("Say hello")} 👋</p>}
        {messages.map((m) => (
          <div key={m.id} className={cx("flex", m.mine ? "justify-end" : "justify-start")}>
            <span className={cx("max-w-[78%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm", m.mine ? "bg-primary text-white" : "bg-bg text-ink")}>{m.body}</span>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {error && <Alert tone="danger" >{t(error)}</Alert>}

      {isRequest ? (
        <div className="mt-3 rounded-2xl border border-line bg-surface p-3 text-center">
          <p className="text-sm text-muted">{t("{0} wants to send you a message.", thread.name)}</p>
          <div className="mt-2 flex justify-center gap-2">
            <Button onClick={accept} disabled={pending}>{pending ? <Spinner /> : null} {t("Accept")}</Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            rows={1}
            maxLength={4000}
            placeholder={t("Message…")}
            className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm outline-none focus:border-primary"
          />
          <button type="button" onClick={send} disabled={pending || !text.trim()} aria-label={t("Send")} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-white transition active:scale-95 disabled:opacity-40">
            <Send className="size-5" />
          </button>
        </div>
      )}
    </div>
  );
}
