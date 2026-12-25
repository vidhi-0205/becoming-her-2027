-- ============================================================================
-- Becoming Her — 2027 | College Management System Extensions
-- Minimal additive migration (reuses semesters, courses, attendance_logs, academic_tasks)
-- ============================================================================

-- 1. Support archiving courses without losing attendance/task history
alter table public.courses
  add column if not exists archived boolean not null default false;

create index if not exists idx_courses_user_archived
  on public.courses (user_id, archived, semester_id);

-- 2. Configurable attendance target percentage per semester (default 75%)
alter table public.semesters
  add column if not exists attendance_target numeric(5, 2) not null default 75.00
    check (attendance_target > 0 and attendance_target <= 100);

-- 3. Weekly Timetable Slots (reuses courses(id, user_id) composite FK)
create table if not exists public.timetable_slots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null,
  day_of_week smallint not null check (day_of_week between 0 and 6), -- 0=Sun .. 6=Sat
  start_time time not null,
  end_time time not null,
  session_type text not null default 'lecture'
    check (session_type in ('lecture', 'lab', 'tutorial', 'seminar')),
  room text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint fk_timetable_slots_course_owner
    foreign key (course_id, user_id)
    references public.courses (id, user_id)
    on delete cascade,
  constraint timetable_slots_time_valid check (end_time > start_time)
);

create index if not exists idx_timetable_slots_user_day
  on public.timetable_slots (user_id, day_of_week, start_time);

alter table public.timetable_slots enable row level security;

create policy "Users can view their own timetable slots"
  on public.timetable_slots for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own timetable slots"
  on public.timetable_slots for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own timetable slots"
  on public.timetable_slots for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own timetable slots"
  on public.timetable_slots for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_timetable_slots_updated_at
  before update on public.timetable_slots
  for each row execute function public.set_updated_at();
