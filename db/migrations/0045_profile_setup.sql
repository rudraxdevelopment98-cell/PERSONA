-- Marks when a user finished the slide-by-slide profile setup wizard
-- (avatar, username, bio, follow people). Distinct from onboarded_at, which
-- marks the mandatory identity step (name/gender/date of birth).
alter table public.profiles
  add column if not exists profile_setup_at timestamptz;
