-- ============================================================================
-- Becoming Her — 2027 | LeetCode HQ (V1) Additive Migration
-- Stage 2: Profile settings, duplicate-safe slugs, daily revision assignments,
--          weekly study plans, and weekly planned items.
-- Does NOT modify existing migrations 1–7.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extend public.profiles for LeetCode public profile & DSA targets
--    (Public handle/URL only — NEVER store passwords, cookies, or tokens)
-- ----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists leetcode_username text,
  add column if not exists leetcode_profile_url text,
  add column if not exists dsa_daily_target smallint not null default 2
    check (dsa_daily_target between 1 and 15),
  add column if not exists dsa_weekly_target smallint not null default 12
    check (dsa_weekly_target between 1 and 100);

-- ----------------------------------------------------------------------------
-- 2. Extend public.dsa_problems for duplicate URL/slug prevention,
--    separate attempted_date tracking, and difficult flag for smart revisions
--    (Existing rows and Striver A2Z entries remain completely unaffected)
-- ----------------------------------------------------------------------------
alter table public.dsa_problems
  add column if not exists problem_slug text
    check (
      problem_slug is null
      or (problem_slug = lower(btrim(problem_slug)) and length(problem_slug) > 0)
    ),
  add column if not exists attempted_date date,
  add column if not exists is_difficult boolean not null default false;

create unique index if not exists idx_dsa_problems_user_slug_unique
  on public.dsa_problems (user_id, problem_slug)
  where problem_slug is not null;

create index if not exists idx_dsa_problems_user_attempted_date
  on public.dsa_problems (user_id, attempted_date desc);

create index if not exists idx_dsa_problems_user_difficult
  on public.dsa_problems (user_id, is_difficult, status);

-- ----------------------------------------------------------------------------
-- 3. Smart Daily Revision Assignments (preserves full history & reschedules)
-- ----------------------------------------------------------------------------
create table if not exists public.dsa_daily_revisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  problem_id uuid not null,
  assigned_date date not null default current_date,
  selection_reason text not null default '',
  priority_score integer not null default 0,
  status text not null default 'assigned'
    check (status in ('assigned', 'completed', 'skipped', 'rescheduled')),
  rescheduled_to date,
  completed_at timestamptz,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint fk_dsa_daily_revisions_problem_owner
    foreign key (problem_id, user_id)
    references public.dsa_problems (id, user_id)
    on delete cascade,
  constraint dsa_daily_revisions_reschedule_check
    check (status <> 'rescheduled' or rescheduled_to is not null)
);

-- Allow only ONE active/completed/skipped assignment per user per day,
-- while preserving any number of historical 'rescheduled' records.
create unique index if not exists idx_dsa_daily_revisions_active_day_unique
  on public.dsa_daily_revisions (user_id, assigned_date)
  where status in ('assigned', 'completed', 'skipped');

create index if not exists idx_dsa_daily_revisions_user_date_status
  on public.dsa_daily_revisions (user_id, assigned_date desc, status);

create index if not exists idx_dsa_daily_revisions_problem_id
  on public.dsa_daily_revisions (problem_id);

alter table public.dsa_daily_revisions enable row level security;

create policy "Users can view their own daily revisions"
  on public.dsa_daily_revisions for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own daily revisions"
  on public.dsa_daily_revisions for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own daily revisions"
  on public.dsa_daily_revisions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own daily revisions"
  on public.dsa_daily_revisions for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_dsa_daily_revisions_updated_at
  before update on public.dsa_daily_revisions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Weekly Study Plans (preserves completed/archived historical plans)
-- ----------------------------------------------------------------------------
create table if not exists public.dsa_weekly_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start_date date not null,
  week_end_date date not null,
  daily_target smallint not null default 2 check (daily_target between 1 and 15),
  weekly_target smallint not null default 12 check (weekly_target between 1 and 100),
  generation_version integer not null default 1 check (generation_version >= 1),
  status text not null default 'active'
    check (status in ('active', 'completed', 'archived')),
  review_notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint dsa_weekly_plans_id_user_unique unique (id, user_id),
  constraint dsa_weekly_plans_week_span_valid
    check (week_end_date = week_start_date + 6)
);

-- At most ONE active plan per user per week; historical completed/archived
-- plans are always preserved and never overwritten.
create unique index if not exists idx_dsa_weekly_plans_active_week_unique
  on public.dsa_weekly_plans (user_id, week_start_date)
  where status = 'active';

create index if not exists idx_dsa_weekly_plans_user_week
  on public.dsa_weekly_plans (user_id, week_start_date desc, status);

alter table public.dsa_weekly_plans enable row level security;

create policy "Users can view their own weekly plans"
  on public.dsa_weekly_plans for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own weekly plans"
  on public.dsa_weekly_plans for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own weekly plans"
  on public.dsa_weekly_plans for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own weekly plans"
  on public.dsa_weekly_plans for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_dsa_weekly_plans_updated_at
  before update on public.dsa_weekly_plans
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Weekly Planned Items (7-day study plan tasks)
-- ----------------------------------------------------------------------------
create table if not exists public.dsa_weekly_plan_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null,
  problem_id uuid references public.dsa_problems (id) on delete set null,
  planned_date date not null,
  task_kind text not null default 'new'
    check (task_kind in ('revision', 'new', 'pending', 'topic_practice')),
  recommended_topic text not null,
  target_difficulty text not null default 'medium'
    check (target_difficulty in ('easy', 'medium', 'hard')),
  title_override text,
  completed boolean not null default false,
  completed_at timestamptz,
  sort_order integer not null default 0,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint fk_dsa_weekly_plan_items_plan_owner
    foreign key (plan_id, user_id)
    references public.dsa_weekly_plans (id, user_id)
    on delete cascade
);

create index if not exists idx_dsa_weekly_plan_items_plan_date
  on public.dsa_weekly_plan_items (plan_id, planned_date, sort_order);

create index if not exists idx_dsa_weekly_plan_items_user_date
  on public.dsa_weekly_plan_items (user_id, planned_date, completed);

create index if not exists idx_dsa_weekly_plan_items_problem_id
  on public.dsa_weekly_plan_items (problem_id);

alter table public.dsa_weekly_plan_items enable row level security;

create policy "Users can view their own weekly plan items"
  on public.dsa_weekly_plan_items for select to authenticated
  using ((select auth.uid()) = user_id);

-- Enforce parent ownership on both plan_id (composite FK) and optional problem_id (RLS EXISTS)
create policy "Users can insert their own weekly plan items"
  on public.dsa_weekly_plan_items for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      problem_id is null
      or exists (
        select 1 from public.dsa_problems p
        where p.id = problem_id and p.user_id = (select auth.uid())
      )
    )
  );

create policy "Users can update their own weekly plan items"
  on public.dsa_weekly_plan_items for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      problem_id is null
      or exists (
        select 1 from public.dsa_problems p
        where p.id = problem_id and p.user_id = (select auth.uid())
      )
    )
  );

create policy "Users can delete their own weekly plan items"
  on public.dsa_weekly_plan_items for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_dsa_weekly_plan_items_updated_at
  before update on public.dsa_weekly_plan_items
  for each row execute function public.set_updated_at();
