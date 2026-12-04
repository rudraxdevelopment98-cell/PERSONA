"use client";

import { useEffect, useState } from "react";
import { Coins, Loader2, Sparkles } from "lucide-react";
import type { PublicPaymentConfig } from "@/lib/server/payments";
import { cx } from "./ui";
import { useT } from "@/lib/i18n/client";

type PaddleGlobal = {
  Environment: { set: (env: string) => void };
  Initialize: (opts: { token: string; eventCallback?: (e: { name?: string }) => void }) => void;
  Checkout: { open: (opts: Record<string, unknown>) => void };
};
const paddle = () => (window as unknown as { Paddle?: PaddleGlobal }).Paddle;

export type BuyPack = { id: string; coins: number; bonus: number; inr: number; total: number; priceId: string | null };

export function BuyCoins({ packs, config, userId, storeApp }: { packs: BuyPack[]; config: PublicPaymentConfig; userId: string; storeApp: boolean }) {
  const t = useT();
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!config.enabled || storeApp) return;
    const init = () => {
      const P = paddle();
      if (!P) return;
      if (config.env === "sandbox") P.Environment.set("sandbox");
      P.Initialize({ token: config.clientToken, eventCallback: (e) => { if (e.name === "checkout.completed") setDone(true); } });
      setReady(true);
    };
    if (paddle()) return init();
    const s = document.createElement("script");
    s.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    s.async = true;
    s.onload = init;
    document.head.appendChild(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.enabled, storeApp]);

  const buy = (p: BuyPack) => {
    if (!p.priceId || !paddle()) return;
    paddle()!.Checkout.open({
      items: [{ priceId: p.priceId, quantity: 1 }],
      customData: { user_id: userId, coins: String(p.total) },
      settings: { successUrl: `${location.origin}/stories/wallet?bought=1`, theme: "light", displayMode: "overlay" },
    });
  };

  if (storeApp) return <p className="rounded-xl bg-primary-soft/60 p-4 text-sm text-muted">{t("Buy coins on the website — in-app purchases aren't available here.")}</p>;

  return (
    <div>
      {done && <p className="mb-3 rounded-xl bg-success-soft px-4 py-2.5 text-sm font-semibold text-success">{t("Payment done — coins land in a few seconds.")}</p>}
      <div className="grid grid-cols-2 gap-3">
        {packs.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => buy(p)}
            disabled={!config.enabled || !p.priceId || !ready}
            className={cx("flex flex-col items-start gap-1 rounded-2xl border p-4 text-left transition active:scale-[0.98] disabled:opacity-60", "border-line bg-surface hover:border-accent/50")}
          >
            <span className="flex items-center gap-1.5 text-lg font-extrabold text-ink"><Coins className="size-5 text-accent" /> {p.total}</span>
            {p.bonus > 0 && <span className="inline-flex items-center gap-0.5 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-accent"><Sparkles className="size-3" /> +{p.bonus} {t("bonus")}</span>}
            <span className="mt-1 text-sm font-semibold text-muted">₹{p.inr}</span>
            {!p.priceId && <span className="text-[11px] text-muted">{t("Soon")}</span>}
          </button>
        ))}
      </div>
      {!config.enabled && <p className="mt-3 text-xs text-muted">{t("Coin purchases will be enabled soon.")}</p>}
      {config.enabled && !ready && <p className="mt-3 flex items-center gap-1.5 text-xs text-muted"><Loader2 className="size-3.5 animate-spin" /> {t("Loading checkout…")}</p>}
    </div>
  );
}
