-- Instagram-style follow requests for private accounts.
-- A follow is 'accepted' immediately for public profiles; for a private
-- profile it starts 'pending' until the owner approves it.
alter table public.story_follows
  add column if not exists status text not null default 'accepted'
  check (status in ('accepted', 'pending'));

-- Fast lookup of a private account's incoming follow requests.
create index if not exists story_follows_pending_idx
  on public.story_follows (author_id)
  where status = 'pending';
