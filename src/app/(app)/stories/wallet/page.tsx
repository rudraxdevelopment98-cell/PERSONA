import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowLeft, Coins, LineChart } from "lucide-react";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { BuyCoins } from "@/components/buy-coins";
import { gateFeature } from "@/lib/server/features";
import { requireUser } from "@/lib/db/server";
import { getWallet, coinHistory } from "@/lib/server/coins";
import { publicConfig, coinPriceIds } from "@/lib/server/payments";
import { COIN_PACKS, packCoins } from "@/lib/domain/coins";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Coins" };

const LABEL: Record<string, string> = { purchase: "Bought", spend: "Unlocked a part", tip: "Tipped a writer", grant: "Added", refund: "Refund" };

export default async function WalletPage() {
  await gateFeature("stories");
  const t = await getT();
  const { user } = await requireUser();
  const [wallet, history, config, priceIds] = await Promise.all([getWallet(user.id), coinHistory(user.id), publicConfig(), coinPriceIds()]);
  const storeApp = (await cookies()).get("p90_store")?.value === "play";
  const packs = COIN_PACKS.map((p) => ({ ...p, total: packCoins(p), priceId: priceIds[p.id] ?? null }));

  return (
    <>
      <Link href="/stories" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("Stories")}</Link>
      <PageHeader title={t("Coins")} description={t("Spend coins to unlock premium parts and tip writers you love.")} />

      <Card className="mb-5 flex items-center gap-4 p-5">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent"><Coins className="size-7" /></span>
        <div className="flex-1">
          <p className="text-3xl font-extrabold tabular-nums text-ink">{wallet.coins}</p>
          <p className="text-sm text-muted">{t("coins in your wallet")}</p>
        </div>
        <Link href="/stories/earnings" className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3.5 py-2 text-sm font-bold text-ink"><LineChart className="size-4" /> {t("Earnings")}</Link>
      </Card>

      <Card className="mb-5">
        <CardHeader title={t("Get coins")} description={t("1 coin ≈ ₹1. Bigger packs include bonus coins.")} />
        <div className="px-5 pb-5"><BuyCoins packs={packs} config={config} userId={user.id} storeApp={storeApp} /></div>
      </Card>

      {history.length > 0 && (
        <Card>
          <CardHeader title={t("Recent activity")} />
          <ul className="divide-y divide-line px-5 pb-3">
            {history.map((h, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="font-semibold text-ink">{t(LABEL[h.kind] ?? h.kind)}</span>
                <span className={h.coins >= 0 ? "font-bold text-success" : "font-bold text-muted"}>{h.coins >= 0 ? "+" : ""}{h.coins}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
