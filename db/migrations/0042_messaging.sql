-- Instagram-style direct messages. A thread is unique per user pair. A thread
-- starts "accepted" only when the recipient already follows the initiator (or
-- they are friends); otherwise it sits in the recipient's message requests until
-- they accept (or reply). Access is enforced in server code on the owner pool;
-- RLS below is defence-in-depth for the restricted app_user role.
create table if not exists public.dm_threads (
  id uuid primary key default gen_random_uuid(),
  user_low text not null references "user" (id) on delete cascade,
  user_high text not null references "user" (id) on delete cascade,
  initiator text not null references "user" (id) on delete cascade,
  accepted boolean not null default false,
  last_message_at timestamptz,
  last_body text,
  last_sender text references "user" (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_low, user_high),
  check (user_low < user_high)
);
create index if not exists dm_threads_low_idx on public.dm_threads (user_low, last_message_at desc);
create index if not exists dm_threads_high_idx on public.dm_threads (user_high, last_message_at desc);

create table if not exists public.dm_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.dm_threads (id) on delete cascade,
  sender_id text not null references "user" (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists dm_messages_thread_idx on public.dm_messages (thread_id, created_at);

alter table public.dm_threads enable row level security;
create policy "dm_threads: participant" on public.dm_threads for all
  using (user_low = public.app_current_user() or user_high = public.app_current_user())
  with check (user_low = public.app_current_user() or user_high = public.app_current_user());

alter table public.dm_messages enable row level security;
create policy "dm_messages: participant" on public.dm_messages for all
  using (exists (select 1 from public.dm_threads t where t.id = thread_id and (t.user_low = public.app_current_user() or t.user_high = public.app_current_user())))
  with check (sender_id = public.app_current_user());
