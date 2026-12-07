"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Coins, Crown, Loader2 } from "lucide-react";
import { cx } from "./ui";
import { subscribeAction, cancelMembershipAction } from "@/app/(app)/stories-membership-actions";
import { useT } from "@/lib/i18n/client";

export type MemberInfo = {
  offer: { priceCoins: number; blurb: string | null } | null;
  isMember: boolean;
  canceled: boolean;
  renewsAt: string | null;
  coins: number;
};

/** Join / manage a creator's membership from their profile. */
export function MemberButton({ authorId, authorName, info }: { authorId: string; authorName: string; info: MemberInfo }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!info.offer && !info.isMember) return null;

  const join = () =>
    start(async () => {
      const r = await subscribeAction(authorId);
      if (r.error) { setMsg(r.error); return; }
      setOpen(false);
      router.refresh();
    });
  const cancel = () =>
    start(async () => {
      const r = await cancelMembershipAction(authorId);
      if (!r.error) router.refresh();
    });

  if (info.isMember) {
    return (
      <button type="button" onClick={cancel} disabled={pending || info.canceled} className={cx("inline-flex items-center gap-1.5 rounded-full border border-accent px-3.5 py-1.5 text-sm font-bold text-accent disabled:opacity-60")}>
        <Crown className="size-4" /> {info.canceled ? t("Ending") : t("Member")}
      </button>
    );
  }

  const price = info.offer!.priceCoins;
  return (
    <div className="relative">
      <button type="button" onClick={() => { setMsg(null); setOpen((v) => !v); }} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-sm font-bold text-white">
        <Crown className="size-4" /> {t("Join · {0}/mo", price)}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-10 w-64 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <p className="flex items-center gap-1.5 font-bold text-ink"><Crown className="size-4 text-accent" /> {t("Join {0}", authorName)}</p>
          {info.offer!.blurb && <p className="mt-1 text-xs text-muted">{info.offer!.blurb}</p>}
          <p className="mt-2 text-xs text-muted">{t("{0} coins now, then every month. You have {1} coins.", price, info.coins)}</p>
          <div className="mt-3 flex items-center gap-2">
            {info.coins >= price ? (
              <button type="button" onClick={join} disabled={pending} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-sm font-bold text-white disabled:opacity-60">{pending ? <Loader2 className="size-4 animate-spin" /> : <Crown className="size-4" />} {t("Confirm")}</button>
            ) : (
              <Link href="/stories/wallet" className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-sm font-bold text-white"><Coins className="size-4" /> {t("Get coins")}</Link>
            )}
            <button type="button" onClick={() => setOpen(false)} className="text-sm font-semibold text-muted">{t("Not now")}</button>
          </div>
          {msg && <p className="mt-2 text-xs font-semibold text-danger">{msg}</p>}
        </div>
      )}
    </div>
  );
}
