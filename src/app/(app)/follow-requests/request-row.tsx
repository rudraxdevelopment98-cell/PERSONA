"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button, Spinner, cx } from "@/components/ui";
import { haptic } from "@/components/motion";
import { useT } from "@/lib/i18n/client";
import { respondFollowAction } from "@/app/(app)/stories-actions";

export type PendingFollower = { id: string; name: string; username: string | null; avatar: string | null };

export function FollowRequestRow({ p }: { p: PendingFollower }) {
  const t = useT();
  const [done, setDone] = useState<null | "confirmed" | "deleted">(null);
  const [pending, start] = useTransition();

  const respond = (accept: boolean) => {
    haptic();
    start(async () => {
      const r = await respondFollowAction(p.id, accept);
      if (!r.error) setDone(accept ? "confirmed" : "deleted");
    });
  };

  const face = (
    <>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-base font-extrabold text-ink">{p.avatar || p.name.slice(0, 1).toUpperCase()}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold text-ink">{p.name}</p>
        {p.username && <p className="truncate text-xs text-muted">@{p.username}</p>}
      </div>
    </>
  );

  return (
    <div className="flex items-center gap-3 py-3">
      {p.username ? <Link href={`/u/${p.username}`} className="flex min-w-0 flex-1 items-center gap-3">{face}</Link> : <div className="flex min-w-0 flex-1 items-center gap-3">{face}</div>}
      {done ? (
        <span className={cx("shrink-0 text-sm font-semibold", done === "confirmed" ? "text-accent" : "text-muted")}>
          {done === "confirmed" ? t("Confirmed") : t("Deleted")}
        </span>
      ) : (
        <div className="flex shrink-0 items-center gap-2">
          <Button className="h-8 px-3" disabled={pending} onClick={() => respond(true)}>{pending ? <Spinner /> : t("Confirm")}</Button>
          <Button variant="secondary" className="h-8 px-3" disabled={pending} onClick={() => respond(false)}>{t("Delete")}</Button>
        </div>
      )}
    </div>
  );
}
