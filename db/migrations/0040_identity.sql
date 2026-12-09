-- Mandatory identity fields, collected during onboarding (name already exists as
-- display_name). gender + date_of_birth drive age-appropriate content (Phase B).
-- RLS/grants unchanged: owners already select+update their own profile row.
alter table public.profiles
  add column if not exists gender text check (gender in ('female', 'male', 'nonbinary', 'other', 'prefer_not')),
  add column if not exists date_of_birth date,
  add column if not exists onboarded_at timestamptz;
