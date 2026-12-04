"use client";

import { useState, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import { rupees, MIN_PAYOUT_PAISE } from "@/lib/domain/coins";
import { savePayoutDetailsAction, requestPayoutAction } from "../../stories-coins-actions";
import { useT } from "@/lib/i18n/client";

export function PayoutForm({ available, details }: { available: number; details: { method: string; value: string } | null }) {
  const t = useT();
  const [method, setMethod] = useState(details?.method ?? "upi");
  const [value, setValue] = useState(details?.value ?? "");
  const [saved, setSaved] = useState(Boolean(details?.value));
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const canWithdraw = available >= MIN_PAYOUT_PAISE && Boolean(details?.value);

  const save = () => start(async () => { const r = await savePayoutDetailsAction(method, value); setMsg(r.error ?? null); setSaved(!r.error); });
  const withdraw = () => start(async () => { const r = await requestPayoutAction(); setMsg(r.error ?? t("Withdrawal requested — we'll pay out soon.")); });

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label className="text-sm font-semibold">{t("Where to pay you")}</label>
        <div className="flex gap-2">
          <Select value={method} onChange={(e) => { setMethod(e.target.value); setSaved(false); }} className="w-28">
            <option value="upi">{t("UPI")}</option>
            <option value="bank">{t("Bank")}</option>
          </Select>
          <Input value={value} onChange={(e) => { setValue(e.target.value); setSaved(false); }} placeholder={method === "upi" ? t("yourname@upi") : t("Account no / IFSC")} className="flex-1" />
          <Button variant="secondary" onClick={save} disabled={pending || !value.trim()}>{saved ? <Check className="size-4" /> : t("Save")}</Button>
        </div>
      </div>

      <Button onClick={withdraw} disabled={pending || !canWithdraw} className="w-full">
        {pending ? <Loader2 className="size-4 animate-spin" /> : null} {t("Withdraw {0}", rupees(available))}
      </Button>
      {!canWithdraw && (
        <p className="text-center text-xs text-muted">{available < MIN_PAYOUT_PAISE ? t("Minimum withdrawal is {0}.", rupees(MIN_PAYOUT_PAISE)) : t("Add your payout details first.")}</p>
      )}
      {msg && <p className="text-center text-sm font-semibold text-accent">{msg}</p>}
    </div>
  );
}
