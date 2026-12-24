-- ============================================================================
-- Becoming Her — 2027 | Complete Life OS Tables & Parent Ownership Hardening
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Harden existing parent/child tables with composite (id, user_id) FKs
-- ----------------------------------------------------------------------------
alter table public.courses
  add constraint courses_id_user_unique unique (id, user_id);

alter table public.habits
  add constraint habits_id_user_unique unique (id, user_id);

alter table public.goals_2027
  add constraint goals_2027_id_user_unique unique (id, user_id);

alter table public.dsa_problems
  add constraint dsa_problems_id_user_unique unique (id, user_id);

alter table public.placement_applications
  add constraint placement_applications_id_user_unique unique (id, user_id);

alter table public.academic_tasks
  add constraint fk_academic_tasks_course_owner
  foreign key (course_id, user_id)
  references public.courses (id, user_id)
  on delete cascade;

alter table public.habit_logs
  add constraint fk_habit_logs_habit_owner
  foreign key (habit_id, user_id)
  references public.habits (id, user_id)
  on delete cascade;

-- ----------------------------------------------------------------------------
-- 2. Semesters (College)
-- ----------------------------------------------------------------------------
create table public.semesters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  start_date date,
  end_date date,
  target_gpa numeric(3, 2) check (target_gpa is null or (target_gpa >= 0 and target_gpa <= 10)),
  actual_gpa numeric(3, 2) check (actual_gpa is null or (actual_gpa >= 0 and actual_gpa <= 10)),
  is_current boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint semesters_user_name_unique unique (user_id, name),
  constraint semesters_dates_valid check (end_date is null or start_date is null or end_date >= start_date)
);

create index idx_semesters_user_current
  on public.semesters (user_id, is_current, start_date desc);

alter table public.semesters enable row level security;

create policy "Users can view their own semesters"
  on public.semesters for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own semesters"
  on public.semesters for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own semesters"
  on public.semesters for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own semesters"
  on public.semesters for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_semesters_updated_at
  before update on public.semesters
  for each row execute function public.set_updated_at();

-- Link courses to semesters (nullable FK + RLS ownership check)
alter table public.courses
  add column semester_id uuid references public.semesters (id) on delete set null;

create index idx_courses_semester_id
  on public.courses (semester_id);

drop policy if exists "Users can insert their own courses" on public.courses;
create policy "Users can insert their own courses"
  on public.courses for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      semester_id is null
      or exists (
        select 1 from public.semesters s
        where s.id = semester_id and s.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Users can update their own courses" on public.courses;
create policy "Users can update their own courses"
  on public.courses for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      semester_id is null
      or exists (
        select 1 from public.semesters s
        where s.id = semester_id and s.user_id = (select auth.uid())
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 3. Attendance Logs (Supports multiple classes per course per day)
-- ----------------------------------------------------------------------------
create table public.attendance_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  session_date date not null default current_date,
  session_number smallint not null default 1 check (session_number > 0),
  session_start_time time,
  session_type text not null default 'lecture'
    check (session_type in ('lecture', 'lab', 'tutorial', 'seminar')),
  status text not null default 'present'
    check (status in ('present', 'absent', 'cancelled', 'excused')),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint fk_attendance_logs_course_owner
    foreign key (course_id, user_id)
    references public.courses (id, user_id)
    on delete cascade,
  constraint attendance_logs_course_date_slot_unique
    unique (course_id, session_date, session_number)
);

create index idx_attendance_logs_user_course_date
  on public.attendance_logs (user_id, course_id, session_date desc);

alter table public.attendance_logs enable row level security;

create policy "Users can view their own attendance logs"
  on public.attendance_logs for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own attendance logs"
  on public.attendance_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own attendance logs"
  on public.attendance_logs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own attendance logs"
  on public.attendance_logs for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_attendance_logs_updated_at
  before update on public.attendance_logs
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. General Tasks (Cross-pillar Life OS tasks)
-- ----------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  pillar text not null default 'overview'
    check (pillar in ('overview', 'career', 'dsa', 'college', 'wellness', 'habits', 'vision')),
  due_date date,
  due_time time,
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high')),
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed', 'archived')),
  completed_at timestamptz,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index idx_tasks_user_status_due
  on public.tasks (user_id, status, due_date);

alter table public.tasks enable row level security;

create policy "Users can view their own tasks"
  on public.tasks for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own tasks"
  on public.tasks for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own tasks"
  on public.tasks for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own tasks"
  on public.tasks for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Water Logs (Granular hydration tracking)
-- ----------------------------------------------------------------------------
create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null default current_date,
  amount_ml integer not null default 250 check (amount_ml > 0 and amount_ml <= 5000),
  logged_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now())
);

create index idx_water_logs_user_date
  on public.water_logs (user_id, log_date desc, logged_at desc);

alter table public.water_logs enable row level security;

create policy "Users can view their own water logs"
  on public.water_logs for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own water logs"
  on public.water_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own water logs"
  on public.water_logs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own water logs"
  on public.water_logs for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 6. DSA Topics & Spaced-Repetition Revisions
-- ----------------------------------------------------------------------------
create table public.dsa_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  target_count integer not null default 15 check (target_count > 0),
  confidence smallint not null default 3 check (confidence between 1 and 5),
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint dsa_topics_user_name_unique unique (user_id, name)
);

create index idx_dsa_topics_user_order
  on public.dsa_topics (user_id, sort_order, name);

alter table public.dsa_topics enable row level security;

create policy "Users can view their own dsa topics"
  on public.dsa_topics for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own dsa topics"
  on public.dsa_topics for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own dsa topics"
  on public.dsa_topics for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own dsa topics"
  on public.dsa_topics for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_dsa_topics_updated_at
  before update on public.dsa_topics
  for each row execute function public.set_updated_at();

-- Optional link from dsa_problems to dsa_topics with RLS ownership check
alter table public.dsa_problems
  add column topic_id uuid references public.dsa_topics (id) on delete set null;

create index idx_dsa_problems_topic_id
  on public.dsa_problems (topic_id);

drop policy if exists "Users can insert their own dsa problems" on public.dsa_problems;
create policy "Users can insert their own dsa problems"
  on public.dsa_problems for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      topic_id is null
      or exists (
        select 1 from public.dsa_topics t
        where t.id = topic_id and t.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Users can update their own dsa problems" on public.dsa_problems;
create policy "Users can update their own dsa problems"
  on public.dsa_problems for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      topic_id is null
      or exists (
        select 1 from public.dsa_topics t
        where t.id = topic_id and t.user_id = (select auth.uid())
      )
    )
  );

create table public.dsa_revisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  problem_id uuid not null,
  revised_at timestamptz not null default timezone('utc', now()),
  next_review_date date,
  confidence_after smallint not null default 3 check (confidence_after between 1 and 5),
  time_spent_minutes integer check (time_spent_minutes is null or time_spent_minutes >= 0),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  constraint fk_dsa_revisions_problem_owner
    foreign key (problem_id, user_id)
    references public.dsa_problems (id, user_id)
    on delete cascade
);

create index idx_dsa_revisions_user_next_review
  on public.dsa_revisions (user_id, next_review_date, revised_at desc);

create index idx_dsa_revisions_problem_id
  on public.dsa_revisions (problem_id);

alter table public.dsa_revisions enable row level security;

create policy "Users can view their own dsa revisions"
  on public.dsa_revisions for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own dsa revisions"
  on public.dsa_revisions for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own dsa revisions"
  on public.dsa_revisions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own dsa revisions"
  on public.dsa_revisions for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 7. Goal Milestones (Sub-steps under goals_2027)
-- ----------------------------------------------------------------------------
create table public.goal_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null,
  title text not null,
  due_date date,
  completed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint fk_goal_milestones_goal_owner
    foreign key (goal_id, user_id)
    references public.goals_2027 (id, user_id)
    on delete cascade
);

create index idx_goal_milestones_goal_order
  on public.goal_milestones (goal_id, sort_order);

create index idx_goal_milestones_user_completed
  on public.goal_milestones (user_id, completed, due_date);

alter table public.goal_milestones enable row level security;

create policy "Users can view their own goal milestones"
  on public.goal_milestones for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own goal milestones"
  on public.goal_milestones for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own goal milestones"
  on public.goal_milestones for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own goal milestones"
  on public.goal_milestones for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_goal_milestones_updated_at
  before update on public.goal_milestones
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. Calendar Events (Unified schedule & time-blocking)
-- ----------------------------------------------------------------------------
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  pillar text not null default 'overview'
    check (pillar in ('overview', 'career', 'dsa', 'college', 'wellness', 'habits', 'vision')),
  event_type text not null default 'personal'
    check (event_type in ('personal', 'interview', 'exam', 'class', 'study_block', 'self_care')),
  start_at timestamptz not null,
  end_at timestamptz,
  all_day boolean not null default false,
  location text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint calendar_events_time_valid check (end_at is null or end_at >= start_at)
);

create index idx_calendar_events_user_start
  on public.calendar_events (user_id, start_at);

alter table public.calendar_events enable row level security;

create policy "Users can view their own calendar events"
  on public.calendar_events for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own calendar events"
  on public.calendar_events for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own calendar events"
  on public.calendar_events for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own calendar events"
  on public.calendar_events for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_calendar_events_updated_at
  before update on public.calendar_events
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. Interview Rounds (Child of placement_applications)
-- ----------------------------------------------------------------------------
create table public.interview_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  application_id uuid not null,
  round_name text not null,
  scheduled_at timestamptz,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'completed', 'passed', 'rejected', 'cancelled')),
  interviewer text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint fk_interview_rounds_application_owner
    foreign key (application_id, user_id)
    references public.placement_applications (id, user_id)
    on delete cascade
);

create index idx_interview_rounds_application
  on public.interview_rounds (application_id, scheduled_at);

create index idx_interview_rounds_user_scheduled
  on public.interview_rounds (user_id, scheduled_at);

alter table public.interview_rounds enable row level security;

create policy "Users can view their own interview rounds"
  on public.interview_rounds for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own interview rounds"
  on public.interview_rounds for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own interview rounds"
  on public.interview_rounds for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own interview rounds"
  on public.interview_rounds for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_interview_rounds_updated_at
  before update on public.interview_rounds
  for each row execute function public.set_updated_at();
