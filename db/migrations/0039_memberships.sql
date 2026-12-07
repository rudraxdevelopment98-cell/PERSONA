-- PERSONA Stories — Phase 3: creator memberships (recurring coin subscription).
-- A reader pays a creator a monthly coin price and, while active, reads all of
-- that creator's premium parts free. The creator earns the same 70% share used
-- everywhere else; the platform keeps 30%. Renewal is charged monthly from the
-- member's coin wallet by the cron job; if the wallet can't cover it the
-- membership lapses (no debt, no surprise charges).

-- One membership offer per creator (kept simple; tiers can come later).
create table if not exists public.creator_memberships (
  author_id text primary key references "user" (id) on delete cascade,
  price_coins int not null default 50 check (price_coins between 10 and 100000),
  blurb text check (char_length(blurb) <= 280),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.creator_memberships enable row level security;
-- An active offer is public (readers must see what they'd join); the owner sees their own always.
drop policy if exists "creator_memberships: read" on public.creator_memberships;
create policy "creator_memberships: read" on public.creator_memberships for select using (active or author_id = public.app_current_user());

-- A reader's membership of a creator. renews_at is when the next monthly charge is due.
create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  member_id text not null references "user" (id) on delete cascade,
  author_id text not null references "user" (id) on delete cascade,
  price_coins int not null check (price_coins > 0),
  status text not null default 'active' check (status in ('active', 'canceled', 'lapsed')),
  started_at timestamptz not null default now(),
  renews_at timestamptz not null,
  canceled_at timestamptz,
  lapsed_at timestamptz,
  unique (member_id, author_id)
);
create index if not exists memberships_author_idx on public.memberships (author_id, status);
create index if not exists memberships_member_idx on public.memberships (member_id, status);
create index if not exists memberships_renew_idx on public.memberships (renews_at) where status = 'active';
alter table public.memberships enable row level security;
-- You can see memberships you're part of — as the member or as the creator.
drop policy if exists "memberships: mine" on public.memberships;
create policy "memberships: mine" on public.memberships for select using (member_id = public.app_current_user() or author_id = public.app_current_user());

-- Let the shared ledgers record membership charges and earnings distinctly.
alter table public.coin_ledger drop constraint if exists coin_ledger_kind_check;
alter table public.coin_ledger add constraint coin_ledger_kind_check
  check (kind in ('purchase', 'spend', 'tip', 'grant', 'refund', 'membership'));
alter table public.author_ledger drop constraint if exists author_ledger_kind_check;
alter table public.author_ledger add constraint author_ledger_kind_check
  check (kind in ('unlock', 'tip', 'premium_read', 'payout', 'adjust', 'membership'));
