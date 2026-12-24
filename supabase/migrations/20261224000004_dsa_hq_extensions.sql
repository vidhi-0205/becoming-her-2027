-- ============================================================================
-- Becoming Her — 2027 | DSA & LeetCode HQ Extensions
-- Additive migration (does not modify migrations 1–3)
-- ============================================================================

-- 1. Extend dsa_problems for platform, solved_date, solution_url, and Striver A2Z checklist
alter table public.dsa_problems
  add column if not exists platform text not null default 'LeetCode',
  add column if not exists solved_date date,
  add column if not exists solution_url text,
  add column if not exists is_striver_a2z boolean not null default false,
  add column if not exists striver_step text;

create index if not exists idx_dsa_problems_user_solved_date
  on public.dsa_problems (user_id, solved_date desc);

create index if not exists idx_dsa_problems_user_platform
  on public.dsa_problems (user_id, platform, difficulty);

create index if not exists idx_dsa_problems_user_striver
  on public.dsa_problems (user_id, is_striver_a2z, striver_step);

-- 2. Contest Participation History
create table if not exists public.dsa_contests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  contest_name text not null,
  platform text not null default 'LeetCode',
  contest_date date not null default current_date,
  rank integer check (rank is null or rank > 0),
  rating_change integer,
  rating_after integer check (rating_after is null or rating_after >= 0),
  problems_solved smallint not null default 0 check (problems_solved >= 0),
  total_problems smallint not null default 4 check (total_problems > 0),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_dsa_contests_user_date
  on public.dsa_contests (user_id, contest_date desc);

alter table public.dsa_contests enable row level security;

create policy "Users can view their own dsa contests"
  on public.dsa_contests for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own dsa contests"
  on public.dsa_contests for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own dsa contests"
  on public.dsa_contests for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own dsa contests"
  on public.dsa_contests for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_dsa_contests_updated_at
  before update on public.dsa_contests
  for each row execute function public.set_updated_at();
