# PERSONA Stories — creator platform plan (research + decisions)

A plan for letting users **write and publish their own stories / real incidents / scenarios**
(with the app's AI help), build an audience, and **earn money** from premium readers —
with PERSONA taking a **commission**. Think Pratilipi / Wattpad / KuKu FM, but born from
PERSONA's "turn your real life into a story you learn from" identity.

> Status: **PLAN — needs your sign-off on the decisions in §6 before we build.**

---

## 1. Why this fits PERSONA (not a random bolt-on)

The app already: generates interactive stories, has a journal, voice/TTS narration, i18n
(En/Hinglish/Hindi/+), profiles, follows, moderation/reports, and an AI writing pipeline.
A creator library reuses all of it. The twist that makes it *ours*: people turn **their own
incidents and "what would you do?" scenarios** into stories others read and learn from — and
the best creators earn. It deepens retention (readers come back daily) and adds a second
revenue line on top of Pro.

## 2. What the market does (research)

- **Pratilipi (India):** reader-paid, authors earn **coins** into a wallet. Two layers:
  platform-wide **Premium** (unlocks locked chapters across authors; author paid per read by
  subscribers) + **Superfan** (subscribe to one author). Eligibility gated by a "Golden Badge"
  + series length. Virtual gifts/stickers too. Platform keeps a large cut (reported, unverified).
- **Wattpad:** **Coins** (packs from ~$0.99), readers unlock **locked chapters / early access**;
  a **Premium** sub gives bonus coins / ad-free. Writer split never disclosed; paid out millions.
  Moved from "Paid Stories" to a freemium "Originals" (early-access) model because hard paywalls
  slowed story growth — **lesson: keep most content free, monetize early-access + superfans.**
- **KuKu FM:** audio-first, premium subscription unlocks premium audio series; creators/narrators
  paid from the subscription pool. (We already have TTS → an audio mode is a Phase-3 upgrade.)

**Takeaways we'll copy:** coin/wallet economy, keep the bulk free + paywall *early access and
premium series*, a platform-wide premium reader sub as the main engine, per-author superfan subs
later, strong discovery, and creator eligibility gates to keep quality up.

## 3. The two hard constraints (these shape everything)

1. **Payouts need a different rail than Pro.** Pro uses **Paddle** (Merchant-of-Record) — great
   for selling our own subscription, but it does **not** do creator/marketplace payouts. Paying
   many creators needs **Razorpay Route** (split payments) + **RazorpayX** (payouts) in India.
   Route requires RBI/KYC compliance proofs; without them, money settles to us and we pay out
   manually. **So: a separate payments module, India-first, with creator KYC.**
2. **App-store rules push monetization to the web.** Apple 3.1.1 forces IAP (30%) for unlocking
   digital content in the iOS app, and creator cash-out is an unsettled gray area (only *tipping*
   is clearly allowed). Google is similar. **So: all buying/earning/cash-out happens on the web**
   (same approach as our Pro via the `p90_store` flag). The store apps can *read* stories; they
   hide "buy coins / withdraw." Reading stays fully functional; only the wallet is web-only.
3. **UGC = moderation duty** (Apple 1.2, India IT Rules 2021): content filter, report, block,
   and takedown. We already have reports + admin moderation to extend.

## 4. The model we recommend

**A coin + premium-sub economy, mostly-free library, early-access & premium-series paywalls.**

- **Reading is free by default.** Every author's story is readable; this builds supply & habit.
- **PERSONA Premium (reader subscription)** — the main engine. Monthly/annual; unlocks all
  *premium series* + *early-access chapters* across the library, ad-free. (Can be bundled with
  existing Pro, or sold standalone — see decision D3.)
- **Coins** — readers buy coin packs (web) to unlock individual locked chapters or send **tips**
  to an author. Authors accrue coins → a wallet → cash out (minus commission).
- **Author earnings** come from: (a) a share of the premium-sub pool based on how much premium
  readers read their locked content, (b) coins spent unlocking their chapters, (c) tips.
- **Commission:** PERSONA keeps a platform cut of every coin spend / premium-attributed read;
  the rest is the author's. (Percentage = decision D2.)
- **Eligibility gate:** to *publish paid* content and to cash out, an author needs a verified
  profile + a quality/volume threshold (e.g., N published parts, no violations) + KYC. Free
  publishing is open to everyone.

Why this and not "sell each story for ₹X": hard paywalls kill discovery (Wattpad's own lesson);
a sub pool + early-access keeps the library growing while still paying creators.

## 5. Scope — phased (so we ship value early and de-risk payments)

### Phase 1 — The library (NO money yet). Ship first.
Writing, publishing, reading, discovery — proves the content loop, store-safe, builds supply.
- **Compose**: an author editor (title, cover, tags, language, parts/chapters) with **AI assist**
  (reuse the writing pipeline: "turn my incident into a story", rewrite, continue, title ideas).
- **Publish** a story or a multi-part **series** (draft → published; edit; unpublish).
- **Read**: a clean reader (chapters, next/prev, progress, resume), works offline-ish via SW.
- **Discover**: a **Stories** tab — trending, new, by tag/language, by followed authors, search.
- **Engage**: like, save/library, comment (moderated), follow author, share.
- **Creator profile**: their stories, followers, reads.
- **Moderate**: report → admin queue (reuse reports), auto-filter, block user, takedown; a
  "published content" admin view. Gated behind the launch feature-flag (`stories`), off until ready.

### Phase 2 — Monetization. After Phase 1 has content + readers.
- **Wallet + Coins** (buy packs on web via Razorpay), coin ledger, idempotent spends.
- **Locked chapters / early access** + **premium series**; unlock with coins or Premium sub.
- **PERSONA Premium (reader sub)** entitlement + the attribution engine (which premium reads
  credit which author).
- **Author earnings ledger + commission** + **KYC** + **payout** (RazorpayX), withdrawal
  threshold, statements, TDS/GST handling note for India.
- **Tips.**

### Phase 3 — Scale.
Per-author **Superfan** subscriptions, **audio** narration (reuse TTS, KuKu-style), creator
analytics dashboard, leaderboards/badges, automated payouts, recommendations.

## 6. Decisions I need from you (before building Phase 1)

- **D1 — Start scope:** Build **Phase 1 first** (publish + read + discover, no money), *then*
  monetize in Phase 2? (Recommended — fastest to something real, store-safe, de-risks payments.)
  Or attempt a monetized MVP straight away?
- **D2 — Commission split:** PERSONA's cut of creator revenue. Recommended **30% platform / 70%
  author** (creator-friendly, competitive). Alternatives: 20/80 (very creator-friendly) or
  40/60 (more platform margin).
- **D3 — Premium:** Is reader Premium **bundled into existing Pro** (one subscription unlocks
  everything), or a **separate** "Stories Premium"? (Bundling is simpler & boosts Pro value;
  separate maximizes revenue but adds a second sub to manage.)
- **D4 — Payments rail:** Confirm **Razorpay (Route + X), India-first, web-only** for coins &
  payouts. (This is the realistic path; Paddle stays for Pro.)

## 7. Data model sketch (Phase 1)

- `stories` (id, author_id, title, cover, language, tags[], status draft|published|removed, kind
  story|series, created/updated, published_at, stats: reads/likes).
- `story_parts` (id, story_id, idx, title, body, status, is_locked[P2], published_at).
- `story_reads` (user_id, part_id, progress, at) — resume + analytics + P2 attribution.
- `story_likes`, `story_saves`, `story_follows` (author follows reuse existing friendships? no —
  one-way follow table), `story_comments` (moderated).
- Reuse `reports` for moderation. Phase 2 adds `wallets`, `coin_ledger`, `author_earnings`,
  `payouts`, `kyc`.

## 8. Risks & mitigations

- **Empty-library cold start** → seed with the user's *own* best AI-written stories + invite a
  few creators; keep publishing open and free.
- **Moderation load / liability** → auto-filter + report queue + clear ToS + takedown SLA; India
  IT-Rules grievance officer already wired into legal pages.
- **Payment compliance** → Phase 2 only, behind KYC + Razorpay Route approval; until approved,
  manual payouts.
- **Store rejection** → monetization web-only, reading-only in store builds, moderation in place.
- **Scope creep** → feature-flagged (`stories`), ships dark, enabled when ready.
