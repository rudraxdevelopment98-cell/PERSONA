-- Marks when a user finished the slide-by-slide profile onboarding wizard
-- (username, avatar, bio, follow people), so it's shown only once.
alter table public.profiles
  add column if not exists onboarded_at timestamptz;
