-- ============================================================================
-- Becoming Her — 2027 | Goals & Manifestation HQ Extensions
-- Additive migration (does not modify migrations 1–4)
-- ============================================================================

-- 1. Vision Board: allow text cards alongside private Storage image cards
alter table public.vision_board_items
  alter column image_path drop not null;

alter table public.vision_board_items
  add column if not exists card_type text not null default 'image'
    check (card_type in ('image', 'text')),
  add column if not exists accent_tone text not null default 'blush'
    check (accent_tone in ('blush', 'champagne', 'lavender', 'sage'));

-- 2. Journal Entries: distinguish scripting vs. gratitude journals
alter table public.journal_entries
  add column if not exists entry_type text not null default 'scripting'
    check (entry_type in ('scripting', 'gratitude'));

create index if not exists idx_journal_entries_user_type_date
  on public.journal_entries (user_id, entry_type, entry_date desc);

-- 3. Goals: add optional target_date
alter table public.goals_2027
  add column if not exists target_date date;

-- 4. Affirmations
create table if not exists public.affirmations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null,
  category text not null default 'confidence'
    check (category in ('confidence', 'career', 'wellness', 'abundance', 'peace', 'growth')),
  is_favorite boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_affirmations_user_fav
  on public.affirmations (user_id, is_favorite desc, created_at desc);

alter table public.affirmations enable row level security;

create policy "Users can view their own affirmations"
  on public.affirmations for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own affirmations"
  on public.affirmations for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own affirmations"
  on public.affirmations for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own affirmations"
  on public.affirmations for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_affirmations_updated_at
  before update on public.affirmations
  for each row execute function public.set_updated_at();

-- 5. Identity Statements
create table if not exists public.identity_statements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  statement text not null,
  category text not null default 'mindset'
    check (category in ('career', 'mindset', 'wellness', 'academics', 'relationships', 'lifestyle')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_identity_statements_user_cat
  on public.identity_statements (user_id, category, created_at desc);

alter table public.identity_statements enable row level security;

create policy "Users can view their own identity statements"
  on public.identity_statements for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own identity statements"
  on public.identity_statements for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own identity statements"
  on public.identity_statements for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own identity statements"
  on public.identity_statements for delete to authenticated
  using ((select auth.uid()) = user_id);

create trigger set_identity_statements_updated_at
  before update on public.identity_statements
  for each row execute function public.set_updated_at();
