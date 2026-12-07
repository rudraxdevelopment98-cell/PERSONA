import Link from "next/link";
import { ArrowLeft, Crown, TrendingUp, Users } from "lucide-react";
import { Card, CardHeader, PageHeader, Stat } from "@/components/ui";
import { gateFeature, isFeatureHidden } from "@/lib/server/features";
import { requireUser } from "@/lib/db/server";
import { authorEarnings } from "@/lib/server/coins";
import { getOffer, memberStats } from "@/lib/server/memberships";
import { rupees } from "@/lib/domain/coins";
import { PayoutForm, MembershipSetup } from "./earnings-ui";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Earnings" };

const LABEL: Record<string, string> = { unlock: "Part unlocked", tip: "Tip received", premium_read: "Premium read", membership: "Membership", payout: "Withdrawn", adjust: "Adjustment" };

export default async function EarningsPage() {
  await gateFeature("stories");
  const t = await getT();
  const { user } = await requireUser();
  const membersEnabled = !(await isFeatureHidden("memberships"));
  const [e, offer, stats] = await Promise.all([
    authorEarnings(user.id),
    membersEnabled ? getOffer(user.id) : Promise.resolve(null),
    membersEnabled ? memberStats(user.id) : Promise.resolve({ count: 0, monthlyCoins: 0 }),
  ]);

  return (
    <>
      <Link href="/stories/wallet" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> {t("Coins")}</Link>
      <PageHeader title={t("Your earnings")} description={t("You keep 70% of every coin readers spend on your stories.")} />

      <Card className="mb-5 grid grid-cols-2 gap-4 p-5">
        <Stat label={t("Available to withdraw")} value={rupees(e.available)} />
        <Stat label={t("Earned all-time")} value={rupees(e.lifetime)} />
      </Card>

      {membersEnabled && (
        <Card className="mb-5">
          <CardHeader title={t("Membership")} description={t("Let readers pay you every month to read all your premium parts.")} />
          {stats.count > 0 && (
            <div className="mx-5 mb-1 flex items-center gap-2 rounded-xl border border-line bg-bg px-3 py-2 text-sm">
              <Users className="size-4 text-accent" />
              <span className="font-semibold text-ink">{t("{0} members", stats.count)}</span>
              <span className="text-muted">· {t("{0} coins/mo", stats.monthlyCoins)}</span>
              <Link href="/me/members" className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-accent"><Crown className="size-3.5" /> {t("View")}</Link>
            </div>
          )}
          <div className="px-5 pb-5 pt-2"><MembershipSetup offer={offer} /></div>
        </Card>
      )}

      <Card className="mb-5">
        <CardHeader title={t("Withdraw")} description={t("Paid out to your UPI or bank. (Payouts are processed manually for now.)")} />
        <div className="px-5 pb-5"><PayoutForm available={e.available} details={e.details} /></div>
      </Card>

      {e.entries.length > 0 && (
        <Card className="mb-5">
          <CardHeader title={t("Earnings history")} />
          <ul className="divide-y divide-line px-5 pb-3">
            {e.entries.map((x, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="flex items-center gap-2 font-semibold text-ink"><TrendingUp className="size-4 text-accent" /> {t(LABEL[x.kind] ?? x.kind)}</span>
                <span className={x.paise >= 0 ? "font-bold text-success" : "font-bold text-muted"}>{x.paise >= 0 ? "+" : ""}{rupees(x.paise)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {e.payouts.length > 0 && (
        <Card>
          <CardHeader title={t("Withdrawals")} />
          <ul className="divide-y divide-line px-5 pb-3">
            {e.payouts.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="font-semibold text-ink">{rupees(p.amount)}</span>
                <span className={p.status === "paid" ? "font-bold text-success" : p.status === "rejected" ? "font-bold text-danger" : "font-semibold text-muted"}>{t(p.status === "paid" ? "Paid" : p.status === "rejected" ? "Rejected" : "Requested")}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
