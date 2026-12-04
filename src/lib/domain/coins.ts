/** PERSONA Stories — coin economy (Phase 2). Web-only (store builds hide buying).
 *  Readers buy coins, spend them to unlock premium parts or tip authors.
 *  Authors earn a 70% share into a money balance and withdraw it. */

/** 1 coin ≈ ₹1. Author earnings are tracked in paise. */
export const COIN_PAISE = 100;

/** Platform keeps 30%, author gets 70% of every coin a reader spends on them. */
export const PLATFORM_CUT = 0.3;
export const AUTHOR_SHARE = 1 - PLATFORM_CUT;

/** Coins a reader spends to unlock one premium part. Fixed so pricing stays fair/predictable. */
export const UNLOCK_COST = 15;

/** The first part of any story is always free (a teaser); only parts 2+ can be locked. */
export const FREE_FIRST_PART = true;

/** Premium (Pro) readers unlock everything free; the author still earns this much per unique premium read. */
export const PREMIUM_READ_PAISE = 30;

export const TIP_OPTIONS = [10, 25, 50, 100] as const;

/** Minimum author balance before a withdrawal can be requested (₹500). */
export const MIN_PAYOUT_PAISE = 50000;

export type CoinPack = { id: string; coins: number; bonus: number; inr: number };

/** Packs shown in the buy-coins sheet. `inr` is indicative; the real price/currency is set in Paddle. */
export const COIN_PACKS: CoinPack[] = [
  { id: "p60", coins: 60, bonus: 0, inr: 59 },
  { id: "p150", coins: 150, bonus: 15, inr: 139 },
  { id: "p400", coins: 400, bonus: 60, inr: 349 },
  { id: "p1000", coins: 1000, bonus: 200, inr: 799 },
];

export const packById = (id: string) => COIN_PACKS.find((p) => p.id === id) ?? null;
export const packCoins = (p: CoinPack) => p.coins + p.bonus;

/** The author's 70% share, in paise, for `coins` spent on them. */
export const authorPaise = (coins: number) => Math.round(coins * COIN_PAISE * AUTHOR_SHARE);

export const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
