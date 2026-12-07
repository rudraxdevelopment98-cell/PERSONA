/** PERSONA Stories — Phase 3: creator memberships (recurring coin subscription).
 *  A reader pays a creator `priceCoins` per month; while active they read all of
 *  that creator's premium parts free. The creator keeps the same 70% share used
 *  across the coin economy. */

import { AUTHOR_SHARE, COIN_PAISE } from "./coins";

/** Allowed monthly membership price, in coins. */
export const MEMBERSHIP_MIN_COINS = 10;
export const MEMBERSHIP_MAX_COINS = 5000;
export const MEMBERSHIP_DEFAULT_COINS = 50;

/** One billing period. Renewal is charged this long after the last charge. */
export const MEMBERSHIP_PERIOD_DAYS = 30;

/** Suggested prices shown in the creator's setup card. */
export const MEMBERSHIP_PRICE_SUGGESTIONS = [30, 50, 100, 200] as const;

export const clampMembershipPrice = (n: number) =>
  Math.min(MEMBERSHIP_MAX_COINS, Math.max(MEMBERSHIP_MIN_COINS, Math.round(Number.isFinite(n) ? n : MEMBERSHIP_DEFAULT_COINS)));

/** The creator's 70% share, in paise, for a membership of `coins`. */
export const membershipAuthorPaise = (coins: number) => Math.round(coins * COIN_PAISE * AUTHOR_SHARE);

export type MembershipStatus = "active" | "canceled" | "lapsed";
