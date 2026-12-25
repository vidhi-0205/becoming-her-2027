-- ============================================================================
-- Becoming Her — 2027 | Health & Wellness Tracker Extensions
-- Minimal additive migration (reuses profiles, wellness_logs, water_logs)
-- ============================================================================

-- 1. Configurable daily water goal (in ml) on user profile
alter table public.profiles
  add column if not exists water_goal_ml integer not null default 2000
    check (water_goal_ml >= 500 and water_goal_ml <= 6000);

-- 2. Individual exercise / movement activity logs
create table if not exists public.exercise_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null default current_date,
  activity text not null,
  duration_minutes integer not null check (duration_minutes > 0 and duration_minutes <= 600),
  intensity text not null default 'moderate'
    check (intensity in ('gentle', 'moderate', 'vigorous')),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_exercise_logs_user_date
  on public.exercise_logs (user_id, log_date desc, created_at desc);

alter table public.exercise_logs enable row level security;

create policy "Users can view their own exercise logs"
  on public.exercise_logs for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own exercise logs"
  on public.exercise_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own exercise logs"
  on public.exercise_logs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own exercise logs"
  on public.exercise_logs for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_exercise_logs_updated_at
  before update on public.exercise_logs
  for each row execute function public.set_updated_at();
