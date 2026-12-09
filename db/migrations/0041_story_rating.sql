-- Age-appropriate content: every story carries a rating. Viewers only see
-- ratings their age (from profiles.date_of_birth) allows. 'mature' = mature
-- THEMES for 18+ (no explicit content); default 'everyone'.
alter table public.stories
  add column if not exists rating text not null default 'everyone'
    check (rating in ('everyone', 'teen', 'mature'));
create index if not exists stories_rating_idx on public.stories (rating);
