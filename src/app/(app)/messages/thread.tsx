"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Camera, ImageIcon, Mic, Phone, Send, Video } from "lucide-react";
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
  const [hint, setHint] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const profileHref = thread.username ? `/u/${thread.username}` : "/messages";

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length]);
  useEffect(() => () => { if (hintTimer.current) clearTimeout(hintTimer.current); }, []);

  const soon = () => {
    setHint(t("This is coming soon."));
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHint(null), 2200);
  };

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

  const avatar = (size = "size-9") => (
    <span className={cx("flex shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-extrabold text-ink", size)}>
      {thread.avatar || thread.name.slice(0, 1).toUpperCase()}
    </span>
  );

  const roundBtn = "flex size-9 items-center justify-center rounded-full text-ink transition hover:bg-bg active:scale-95";

  return (
    <div className="mx-auto -mt-4 -mb-28 flex h-[calc(100dvh-3rem-env(safe-area-inset-top))] max-w-xl flex-col pb-[env(safe-area-inset-bottom)] lg:mb-0 lg:mt-0 lg:h-auto lg:pb-0">
      {/* Header — back, avatar, name/@username, call + video */}
      <div className="flex items-center gap-2 border-b border-line pb-3 pt-4">
        <Link href="/messages" aria-label={t("Back")} className="-ml-1.5 flex size-9 items-center justify-center rounded-full text-ink transition hover:bg-bg active:scale-95"><ArrowLeft className="size-5" /></Link>
        <Link href={profileHref} className="flex min-w-0 flex-1 items-center gap-2.5">
          {avatar()}
          <span className="min-w-0">
            <span className="block truncate font-bold leading-tight text-ink">{thread.name}</span>
            {thread.username && <span className="block truncate text-xs leading-tight text-muted">@{thread.username}</span>}
          </span>
        </Link>
        <button type="button" aria-label={t("Audio call")} onClick={soon} className={roundBtn}><Phone className="size-[18px]" /></button>
        <button type="button" aria-label={t("Video call")} onClick={soon} className={roundBtn}><Video className="size-[19px]" /></button>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-1 overflow-y-auto px-1 py-4">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            {avatar("size-16 text-xl")}
            <p className="font-bold text-ink">{thread.name}</p>
            {thread.username && <p className="text-sm text-muted">@{thread.username}</p>}
            <p className="mt-1 text-sm text-muted">{t("Say hello")} 👋</p>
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
                      "rounded-3xl",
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
      {hint && (
        <div className="pointer-events-none mb-2 flex justify-center">
          <span className="rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-surface shadow-raised">{hint}</span>
        </div>
      )}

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
          <button type="button" aria-label={t("Camera")} onClick={soon} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-white transition active:scale-95">
            <Camera className="size-5" />
          </button>
          <div className="flex min-w-0 flex-1 items-end gap-1 rounded-[1.4rem] border border-line bg-surface pl-1 pr-1">
            <textarea
              ref={taRef}
              value={text}
              onChange={(e) => { setText(e.target.value); grow(e.target); }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              rows={1}
              maxLength={4000}
              placeholder={t("Message…")}
              className="max-h-32 min-h-11 flex-1 resize-none border-0 bg-transparent px-3 py-2.5 text-sm outline-none"
            />
            {!text.trim() && (
              <div className="flex shrink-0 items-center gap-0.5 pb-1.5 pr-1">
                <button type="button" aria-label={t("Voice message")} onClick={soon} className="flex size-8 items-center justify-center rounded-full text-muted transition hover:bg-bg"><Mic className="size-5" /></button>
                <button type="button" aria-label={t("Photo")} onClick={soon} className="flex size-8 items-center justify-center rounded-full text-muted transition hover:bg-bg"><ImageIcon className="size-5" /></button>
              </div>
            )}
          </div>
          {text.trim() && (
            <button
              type="button"
              onClick={send}
              disabled={pending}
              aria-label={t("Send")}
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-white transition active:scale-95 disabled:opacity-40"
            >
              <Send className="size-5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
