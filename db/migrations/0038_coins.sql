-- PERSONA Stories — coin economy (Phase 2). Readers buy coins (web/Paddle), spend to
-- unlock premium parts or tip authors; authors earn a 70% money share and withdraw it.
-- All money logic runs through the server lib on the owner pool; RLS is defence-in-depth.

create table if not exists public.wallets (
  user_id text primary key references "user" (id) on delete cascade,
  coins int not null default 0 check (coins >= 0),
  earnings_paise bigint not null default 0 check (earnings_paise >= 0),   -- author balance available to withdraw
  lifetime_earned_paise bigint not null default 0 check (lifetime_earned_paise >= 0),
  updated_at timestamptz not null default now()
);
alter table public.wallets enable row level security;
drop policy if exists "wallets: own" on public.wallets;
create policy "wallets: own" on public.wallets for select using (user_id = public.app_current_user());

-- Every coin movement for a reader (purchase +, spend -, tip -, grant +, refund +).
create table if not exists public.coin_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" (id) on delete cascade,
  kind text not null check (kind in ('purchase', 'spend', 'tip', 'grant', 'refund')),
  coins int not null,
  balance_after int not null,
  ref text,
  created_at timestamptz not null default now(),
  unique (ref)
);
create index if not exists coin_ledger_user_idx on public.coin_ledger (user_id, created_at desc);
alter table public.coin_ledger enable row level security;
drop policy if exists "coin_ledger: own" on public.coin_ledger;
create policy "coin_ledger: own" on public.coin_ledger for select using (user_id = public.app_current_user());

-- What a reader has unlocked (one row per unlocked part).
create table if not exists public.story_unlocks (
  user_id text not null references "user" (id) on delete cascade,
  part_id uuid not null references public.story_parts (id) on delete cascade,
  story_id uuid not null references public.stories (id) on delete cascade,
  coins int not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, part_id)
);
create index if not exists story_unlocks_user_story_idx on public.story_unlocks (user_id, story_id);
alter table public.story_unlocks enable row level security;
drop policy if exists "story_unlocks: own" on public.story_unlocks;
create policy "story_unlocks: own" on public.story_unlocks for select using (user_id = public.app_current_user());

-- Author earnings entries (the 70% share), in paise.
create table if not exists public.author_ledger (
  id uuid primary key default gen_random_uuid(),
  author_id text not null references "user" (id) on delete cascade,
  kind text not null check (kind in ('unlock', 'tip', 'premium_read', 'payout', 'adjust')),
  paise bigint not null,                       -- positive = earned, negative = withdrawn/adjusted
  coins int not null default 0,
  from_user text references "user" (id) on delete set null,
  ref text,
  created_at timestamptz not null default now(),
  unique (ref)
);
create index if not exists author_ledger_author_idx on public.author_ledger (author_id, created_at desc);
alter table public.author_ledger enable row level security;
drop policy if exists "author_ledger: own" on public.author_ledger;
create policy "author_ledger: own" on public.author_ledger for select using (author_id = public.app_current_user());

-- Withdrawal requests (paid out through RazorpayX / bank transfer — Phase 2 settles manually via admin).
create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  author_id text not null references "user" (id) on delete cascade,
  amount_paise bigint not null check (amount_paise > 0),
  status text not null default 'requested' check (status in ('requested', 'paid', 'rejected')),
  method text,
  details text,
  note text,
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text
);
create index if not exists payouts_status_idx on public.payouts (status, requested_at);
create index if not exists payouts_author_idx on public.payouts (author_id, requested_at desc);
alter table public.payouts enable row level security;
drop policy if exists "payouts: own" on public.payouts;
create policy "payouts: own" on public.payouts for select using (author_id = public.app_current_user());

-- Where to pay the author (minimal; real KYC verification is a later step).
create table if not exists public.payout_details (
  author_id text primary key references "user" (id) on delete cascade,
  method text not null default 'upi',
  details jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.payout_details enable row level security;
drop policy if exists "payout_details: own" on public.payout_details;
create policy "payout_details: own" on public.payout_details for all using (author_id = public.app_current_user()) with check (author_id = public.app_current_user());
