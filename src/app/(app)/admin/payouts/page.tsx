import { PageHeader } from "@/components/ui";
import { adminPayouts } from "@/lib/server/admin";
import { coinPriceIds } from "@/lib/server/payments";
import { GrantCoins, CoinPacks, PayoutQueue } from "./payouts-ui";

export const metadata = { title: "Creator payouts · Admin" };

export default async function AdminPayouts() {
  const [payouts, priceIds] = await Promise.all([adminPayouts(), coinPriceIds()]);
  return (
    <>
      <PageHeader eyebrow="Admin" title="Creator earnings" description="Coin packs, grants and author withdrawals for PERSONA Stories." />
      <div className="space-y-4">
        <PayoutQueue payouts={payouts.map((p) => ({ ...p, amount_paise: String(p.amount_paise) }))} />
        <GrantCoins />
        <CoinPacks initial={priceIds} />
      </div>
    </>
  );
}
