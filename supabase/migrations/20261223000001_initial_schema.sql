-- ============================================================================
-- Becoming Her — 2027 | Initial PostgreSQL Schema & Row Level Security
-- ============================================================================

-- 1. Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 2. Profiles (1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_path text,
  year_theme text not null default 'Graceful discipline, quiet confidence, consistent growth.',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create profile row when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Daily Intentions (Overview Anchor)
create table public.daily_intentions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  intention_date date not null default current_date,
  focus_word text not null default 'Clarity',
  affirmation text not null default '',
  top_priority text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint daily_intentions_user_date_unique unique (user_id, intention_date)
);

create index idx_daily_intentions_user_date
  on public.daily_intentions (user_id, intention_date desc);

alter table public.daily_intentions enable row level security;

create policy "Users can view their own intentions"
  on public.daily_intentions for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own intentions"
  on public.daily_intentions for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own intentions"
  on public.daily_intentions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own intentions"
  on public.daily_intentions for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_daily_intentions_updated_at
  before update on public.daily_intentions
  for each row execute function public.set_updated_at();

-- 4. Career & Placements
create table public.placement_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  company text not null,
  role text not null,
  location text not null default '',
  stage text not null default 'saved'
    check (stage in ('saved', 'applied', 'oa', 'interview', 'offer', 'rejected')),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high')),
  applied_date date,
  next_step_date date,
  compensation text,
  notes text,
  job_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_placement_applications_user_stage
  on public.placement_applications (user_id, stage, updated_at desc);

alter table public.placement_applications enable row level security;

create policy "Users can view their own applications"
  on public.placement_applications for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own applications"
  on public.placement_applications for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own applications"
  on public.placement_applications for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own applications"
  on public.placement_applications for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_placement_applications_updated_at
  before update on public.placement_applications
  for each row execute function public.set_updated_at();

create table public.career_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  category text not null default 'portfolio'
    check (category in ('resume', 'networking', 'portfolio', 'interview_prep')),
  target_date date,
  completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_career_milestones_user_completed
  on public.career_milestones (user_id, completed, target_date);

alter table public.career_milestones enable row level security;

create policy "Users can view their own career milestones"
  on public.career_milestones for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own career milestones"
  on public.career_milestones for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own career milestones"
  on public.career_milestones for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own career milestones"
  on public.career_milestones for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_career_milestones_updated_at
  before update on public.career_milestones
  for each row execute function public.set_updated_at();

-- 5. DSA & LeetCode
create table public.dsa_problems (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  problem_number integer check (problem_number is null or problem_number > 0),
  title text not null,
  topic text not null,
  pattern text,
  difficulty text not null default 'medium'
    check (difficulty in ('easy', 'medium', 'hard')),
  status text not null default 'unsolved'
    check (status in ('unsolved', 'attempted', 'solved', 'review')),
  time_spent_minutes integer check (time_spent_minutes is null or time_spent_minutes >= 0),
  last_practiced_at timestamptz,
  notes text,
  problem_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_dsa_problems_user_topic_status
  on public.dsa_problems (user_id, topic, status);

alter table public.dsa_problems enable row level security;

create policy "Users can view their own dsa problems"
  on public.dsa_problems for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own dsa problems"
  on public.dsa_problems for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own dsa problems"
  on public.dsa_problems for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own dsa problems"
  on public.dsa_problems for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_dsa_problems_updated_at
  before update on public.dsa_problems
  for each row execute function public.set_updated_at();

-- 6. College & Academics
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code text not null,
  name text not null,
  credits numeric(3, 1) not null default 3.0 check (credits > 0),
  instructor text,
  attendance_percentage numeric(5, 2) check (
    attendance_percentage is null or (attendance_percentage >= 0 and attendance_percentage <= 100)
  ),
  target_grade text,
  semester text not null default 'Spring 2027',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_courses_user_semester
  on public.courses (user_id, semester);

alter table public.courses enable row level security;

create policy "Users can view their own courses"
  on public.courses for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own courses"
  on public.courses for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own courses"
  on public.courses for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own courses"
  on public.courses for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_courses_updated_at
  before update on public.courses
  for each row execute function public.set_updated_at();

create table public.academic_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null,
  task_type text not null default 'assignment'
    check (task_type in ('assignment', 'exam', 'project', 'lab')),
  due_date date not null,
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high')),
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed', 'archived')),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_academic_tasks_user_due
  on public.academic_tasks (user_id, due_date, status);

create index idx_academic_tasks_course_id
  on public.academic_tasks (course_id);

alter table public.academic_tasks enable row level security;

create policy "Users can view their own academic tasks"
  on public.academic_tasks for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own academic tasks"
  on public.academic_tasks for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own academic tasks"
  on public.academic_tasks for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own academic tasks"
  on public.academic_tasks for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_academic_tasks_updated_at
  before update on public.academic_tasks
  for each row execute function public.set_updated_at();

-- 7. Health & Skincare
create table public.skincare_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  product text,
  time_of_day text not null default 'morning'
    check (time_of_day in ('morning', 'evening', 'weekly')),
  step_order integer not null default 1 check (step_order >= 0),
  active_ingredients text[] not null default '{}',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_skincare_steps_user_routine
  on public.skincare_steps (user_id, time_of_day, step_order);

alter table public.skincare_steps enable row level security;

create policy "Users can view their own skincare steps"
  on public.skincare_steps for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own skincare steps"
  on public.skincare_steps for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own skincare steps"
  on public.skincare_steps for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own skincare steps"
  on public.skincare_steps for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_skincare_steps_updated_at
  before update on public.skincare_steps
  for each row execute function public.set_updated_at();

create table public.wellness_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null default current_date,
  water_glasses integer not null default 0 check (water_glasses >= 0),
  sleep_hours numeric(4, 2) not null default 0 check (sleep_hours >= 0 and sleep_hours <= 24),
  movement_minutes integer not null default 0 check (movement_minutes >= 0),
  mood_score smallint not null default 3 check (mood_score between 1 and 5),
  morning_skincare_done boolean not null default false,
  evening_skincare_done boolean not null default false,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint wellness_logs_user_date_unique unique (user_id, log_date)
);

create index idx_wellness_logs_user_date
  on public.wellness_logs (user_id, log_date desc);

alter table public.wellness_logs enable row level security;

create policy "Users can view their own wellness logs"
  on public.wellness_logs for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own wellness logs"
  on public.wellness_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own wellness logs"
  on public.wellness_logs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own wellness logs"
  on public.wellness_logs for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_wellness_logs_updated_at
  before update on public.wellness_logs
  for each row execute function public.set_updated_at();

-- 8. Habits & Routines
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  category text not null default 'mindset'
    check (category in ('mindset', 'health', 'career', 'study', 'lifestyle')),
  frequency text not null default 'daily'
    check (frequency in ('daily', 'weekdays', 'weekends', 'weekly')),
  target_streak integer not null default 21 check (target_streak > 0),
  archived boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_habits_user_active
  on public.habits (user_id, archived, created_at desc);

alter table public.habits enable row level security;

create policy "Users can view their own habits"
  on public.habits for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own habits"
  on public.habits for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own habits"
  on public.habits for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own habits"
  on public.habits for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_habits_updated_at
  before update on public.habits
  for each row execute function public.set_updated_at();

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  completed_date date not null default current_date,
  created_at timestamptz not null default timezone('utc', now()),
  constraint habit_logs_habit_date_unique unique (habit_id, completed_date)
);

create index idx_habit_logs_user_date
  on public.habit_logs (user_id, completed_date desc);

alter table public.habit_logs enable row level security;

create policy "Users can view their own habit logs"
  on public.habit_logs for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own habit logs"
  on public.habit_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own habit logs"
  on public.habit_logs for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 9. 2027 Goals, Journal & Vision Board
create table public.goals_2027 (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  pillar text not null default 'vision'
    check (pillar in ('career', 'dsa', 'college', 'wellness', 'habits', 'vision')),
  quarter text not null default 'Full Year'
    check (quarter in ('Q1', 'Q2', 'Q3', 'Q4', 'Full Year')),
  progress integer not null default 0 check (progress between 0 and 100),
  why_it_matters text,
  completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_goals_2027_user_pillar
  on public.goals_2027 (user_id, pillar, completed);

alter table public.goals_2027 enable row level security;

create policy "Users can view their own 2027 goals"
  on public.goals_2027 for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own 2027 goals"
  on public.goals_2027 for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own 2027 goals"
  on public.goals_2027 for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own 2027 goals"
  on public.goals_2027 for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_goals_2027_updated_at
  before update on public.goals_2027
  for each row execute function public.set_updated_at();

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date date not null default current_date,
  prompt text not null default '',
  reflection text not null default '',
  gratitude text[] not null default '{}',
  image_path text, -- Private path in Supabase Storage: <user_id>/journal/<filename>
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_journal_entries_user_date
  on public.journal_entries (user_id, entry_date desc);

alter table public.journal_entries enable row level security;

create policy "Users can view their own journal entries"
  on public.journal_entries for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own journal entries"
  on public.journal_entries for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own journal entries"
  on public.journal_entries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own journal entries"
  on public.journal_entries for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_journal_entries_updated_at
  before update on public.journal_entries
  for each row execute function public.set_updated_at();

create table public.vision_board_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  pillar text not null default 'vision'
    check (pillar in ('career', 'dsa', 'college', 'wellness', 'habits', 'vision')),
  caption text,
  image_path text not null, -- Private path in Supabase Storage: <user_id>/vision/<filename>
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_vision_board_items_user_order
  on public.vision_board_items (user_id, sort_order, created_at desc);

alter table public.vision_board_items enable row level security;

create policy "Users can view their own vision board items"
  on public.vision_board_items for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own vision board items"
  on public.vision_board_items for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own vision board items"
  on public.vision_board_items for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own vision board items"
  on public.vision_board_items for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_vision_board_items_updated_at
  before update on public.vision_board_items
  for each row execute function public.set_updated_at();
