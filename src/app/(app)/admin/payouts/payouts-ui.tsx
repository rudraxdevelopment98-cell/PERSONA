"use client";

import { useState, useTransition } from "react";
import { Button, Card, CardHeader, Input } from "@/components/ui";
import { COIN_PACKS, rupees } from "@/lib/domain/coins";
import { adminGrantCoinsAction, saveCoinPacksAction, decidePayoutAction } from "../actions";

type Payout = { id: string; author_id: string; amount_paise: string; method: string; details: string; requested_at: string; name: string | null };

export function GrantCoins() {
  const [email, setEmail] = useState("");
  const [coins, setCoins] = useState("100");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Card>
      <CardHeader title="Grant coins" description="Credit coins to an account (support / testing)." />
      <div className="flex flex-wrap items-end gap-2 px-5 pb-5">
        <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email" className="flex-1" />
        <Input value={coins} onChange={(e) => setCoins(e.target.value)} type="number" className="w-24" />
        <Button onClick={() => start(async () => { const r = await adminGrantCoinsAction(email, Number(coins)); setMsg(r.error ?? "Granted."); })} disabled={pending}>Grant</Button>
        {msg && <span className="text-sm text-muted">{msg}</span>}
      </div>
    </Card>
  );
}

export function CoinPacks({ initial }: { initial: Record<string, string> }) {
  const [map, setMap] = useState<Record<string, string>>(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Card>
      <CardHeader title="Coin pack price IDs" description="Paddle one-time price IDs so buying coins opens checkout." />
      <div className="space-y-2 px-5 pb-5">
        {COIN_PACKS.map((p) => (
          <div key={p.id} className="flex items-center gap-2">
            <span className="w-28 text-sm font-semibold text-muted">{p.coins + p.bonus} coins · ₹{p.inr}</span>
            <Input value={map[p.id] ?? ""} onChange={(e) => setMap((m) => ({ ...m, [p.id]: e.target.value }))} placeholder="pri_..." className="flex-1" />
          </div>
        ))}
        <Button onClick={() => start(async () => { const r = await saveCoinPacksAction(map); setMsg(r.error ?? "Saved."); })} disabled={pending}>Save</Button>
        {msg && <span className="ml-2 text-sm text-muted">{msg}</span>}
      </div>
    </Card>
  );
}

export function PayoutQueue({ payouts: initial }: { payouts: Payout[] }) {
  const [payouts, setPayouts] = useState(initial);
  const [pending, start] = useTransition();
  const decide = (id: string, decision: "paid" | "rejected") =>
    start(async () => { const r = await decidePayoutAction(id, decision, ""); if (!r.error) setPayouts((ps) => ps.filter((p) => p.id !== id)); });
  return (
    <Card>
      <CardHeader title={`Payout requests (${payouts.length})`} description="Pay via UPI/bank, then mark paid. Reject refunds the balance." />
      <ul className="divide-y divide-line px-5 pb-3">
        {payouts.length === 0 && <li className="py-3 text-sm text-muted">No requests.</li>}
        {payouts.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-2 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-bold text-ink">{rupees(Number(p.amount_paise))} <span className="font-normal text-muted">· {p.name ?? p.author_id.slice(0, 8)}</span></p>
              <p className="truncate text-xs text-muted">{p.method}: {p.details}</p>
            </div>
            <Button variant="secondary" onClick={() => decide(p.id, "paid")} disabled={pending}>Mark paid</Button>
            <Button variant="ghost" onClick={() => decide(p.id, "rejected")} disabled={pending}>Reject</Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
