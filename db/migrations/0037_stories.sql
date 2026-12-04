-- PERSONA Stories (creator library) — Phase 1: publish, read, discover, engage.
-- No money in Phase 1. is_locked exists for Phase 2 (paywall) but is always false for now.
-- Public reads go through the server lib on the owner pool (like social.ts); RLS here is
-- defence-in-depth: the restricted app_user role only ever sees published rows or its own.

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id text not null references "user" (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  summary text check (char_length(summary) <= 300),
  cover text,
  language text not null default 'en',
  tags text[] not null default '{}',
  kind text not null default 'story' check (kind in ('story', 'series')),
  status text not null default 'draft' check (status in ('draft', 'published', 'removed')),
  reads int not null default 0,
  likes int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  removed_at timestamptz,
  removed_reason text
);
create index if not exists stories_feed_idx on public.stories (published_at desc) where status = 'published';
create index if not exists stories_author_idx on public.stories (author_id, updated_at desc);
create index if not exists stories_lang_idx on public.stories (language) where status = 'published';
alter table public.stories enable row level security;
drop policy if exists "stories: read" on public.stories;
create policy "stories: read" on public.stories for select using (status = 'published' or author_id = public.app_current_user());

create table if not exists public.story_parts (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories (id) on delete cascade,
  idx int not null,
  title text check (char_length(title) <= 120),
  body text not null check (char_length(body) <= 40000),
  status text not null default 'published' check (status in ('draft', 'published')),
  is_locked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique (story_id, idx)
);
create index if not exists story_parts_story_idx on public.story_parts (story_id, idx);
alter table public.story_parts enable row level security;
drop policy if exists "story_parts: read" on public.story_parts;
create policy "story_parts: read" on public.story_parts for select using (
  exists (select 1 from public.stories s where s.id = story_id and (s.status = 'published' or s.author_id = public.app_current_user()))
);

create table if not exists public.story_likes (
  user_id text not null references "user" (id) on delete cascade,
  story_id uuid not null references public.stories (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, story_id)
);
create index if not exists story_likes_story_idx on public.story_likes (story_id);
alter table public.story_likes enable row level security;
drop policy if exists "story_likes: own" on public.story_likes;
create policy "story_likes: own" on public.story_likes for all using (user_id = public.app_current_user()) with check (user_id = public.app_current_user());

create table if not exists public.story_saves (
  user_id text not null references "user" (id) on delete cascade,
  story_id uuid not null references public.stories (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, story_id)
);
alter table public.story_saves enable row level security;
drop policy if exists "story_saves: own" on public.story_saves;
create policy "story_saves: own" on public.story_saves for all using (user_id = public.app_current_user()) with check (user_id = public.app_current_user());

create table if not exists public.story_follows (
  follower_id text not null references "user" (id) on delete cascade,
  author_id text not null references "user" (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, author_id),
  check (follower_id <> author_id)
);
create index if not exists story_follows_author_idx on public.story_follows (author_id);
alter table public.story_follows enable row level security;
drop policy if exists "story_follows: own" on public.story_follows;
create policy "story_follows: own" on public.story_follows for all using (follower_id = public.app_current_user()) with check (follower_id = public.app_current_user());

create table if not exists public.story_comments (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories (id) on delete cascade,
  user_id text not null references "user" (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  removed_at timestamptz
);
create index if not exists story_comments_story_idx on public.story_comments (story_id, created_at desc);
alter table public.story_comments enable row level security;
drop policy if exists "story_comments: read" on public.story_comments;
create policy "story_comments: read" on public.story_comments for select using (removed_at is null or user_id = public.app_current_user());

create table if not exists public.story_reads (
  user_id text not null references "user" (id) on delete cascade,
  part_id uuid not null references public.story_parts (id) on delete cascade,
  story_id uuid not null references public.stories (id) on delete cascade,
  progress smallint not null default 0 check (progress between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (user_id, part_id)
);
create index if not exists story_reads_user_idx on public.story_reads (user_id, updated_at desc);
alter table public.story_reads enable row level security;
drop policy if exists "story_reads: own" on public.story_reads;
create policy "story_reads: own" on public.story_reads for all using (user_id = public.app_current_user()) with check (user_id = public.app_current_user());
