"use client";

import { useState, useTransition } from "react";
import { Check, Crown, Loader2 } from "lucide-react";
import { Button, Input, Select, Textarea, cx } from "@/components/ui";
import { rupees, MIN_PAYOUT_PAISE } from "@/lib/domain/coins";
import { MEMBERSHIP_PRICE_SUGGESTIONS, clampMembershipPrice, membershipAuthorPaise } from "@/lib/domain/memberships";
import { savePayoutDetailsAction, requestPayoutAction } from "../../stories-coins-actions";
import { saveMembershipOfferAction } from "../../stories-membership-actions";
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

export function MembershipSetup({ offer }: { offer: { priceCoins: number; blurb: string | null; active: boolean } | null }) {
  const t = useT();
  const [price, setPrice] = useState(offer?.priceCoins ?? 50);
  const [blurb, setBlurb] = useState(offer?.blurb ?? "");
  const [active, setActive] = useState(offer?.active ?? false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = (nextActive: boolean) =>
    start(async () => {
      const p = clampMembershipPrice(price);
      setPrice(p);
      const r = await saveMembershipOfferAction({ priceCoins: p, blurb, active: nextActive });
      if (r.error) { setMsg(r.error); return; }
      setActive(nextActive);
      setMsg(nextActive ? t("Membership is live — readers can join now.") : t("Saved."));
    });

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label className="text-sm font-semibold">{t("Monthly price (coins)")}</label>
        <div className="flex items-center gap-2">
          <Input type="number" inputMode="numeric" value={price} onChange={(e) => { setPrice(Number(e.target.value)); setMsg(null); }} className="w-28" aria-label={t("Monthly price (coins)")} />
          <span className="text-sm text-muted">{t("You keep {0}/mo per member", rupees(membershipAuthorPaise(clampMembershipPrice(price))))}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {MEMBERSHIP_PRICE_SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => { setPrice(s); setMsg(null); }} className={cx("rounded-full border px-3 py-1 text-sm font-semibold", price === s ? "border-accent text-accent" : "border-line text-muted hover:text-ink")}>{s}</button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-semibold">{t("What members get")}</label>
        <Textarea value={blurb} onChange={(e) => { setBlurb(e.target.value.slice(0, 280)); setMsg(null); }} maxLength={280} placeholder={t("e.g. Early access, members-only chapters and a shout-out.")} className="min-h-16" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {active ? (
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent px-3 py-1.5 text-sm font-bold text-accent"><Crown className="size-4" /> {t("Live")}</span>
            <Button variant="secondary" onClick={() => save(true)} disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} {t("Save changes")}</Button>
            <button type="button" onClick={() => save(false)} disabled={pending} className="text-sm font-semibold text-muted hover:text-danger">{t("Turn off")}</button>
          </>
        ) : (
          <Button onClick={() => save(true)} disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Crown className="size-4" />} {t("Turn on membership")}</Button>
        )}
      </div>
      {msg && <p className="text-sm font-semibold text-accent">{msg}</p>}
    </div>
  );
}
