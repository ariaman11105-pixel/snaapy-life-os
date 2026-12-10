-- ============================================================================
-- Personal Life OS — Complete PostgreSQL Schema (Supabase + Strict RLS)
-- ============================================================================
-- Cara pakai:
-- 1. Buka Supabase Dashboard -> SQL Editor -> New query
-- 2. Paste seluruh isi file ini lalu klik "Run"
-- 3. Di Authentication -> Providers -> Email:
--    - Buat 1 akun pribadimu di Authentication -> Users -> Add user
--    - Matikan "Allow new users to sign up" di Authentication -> Sign In / Providers
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger untuk memperbarui kolom updated_at otomatis
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- 1. STUDY TRACKER TABLES
-- ============================================================================

create table if not exists public.study_subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  category text not null default 'skill' check (category in ('course', 'skill')),
  color text not null default '#2563EB',
  target_minutes_weekly integer not null default 300 check (target_minutes_weekly >= 0),
  status text not null default 'active' check (status in ('active', 'completed', 'archived')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.study_topics (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.study_subjects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  is_completed boolean not null default false,
  sort_order integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.study_subjects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  duration_minutes integer not null check (duration_minutes > 0),
  session_date date not null default current_date,
  notes text,
  mood_rating smallint check (mood_rating between 1 and 5),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start_date date not null,
  wins text,
  blockers text,
  next_focus text,
  rating smallint check (rating between 1 and 5),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, week_start_date)
);

-- ============================================================================
-- 2. PERSONAL FINANCE TRACKER TABLES (Nominal Rupiah sebagai BIGINT)
-- ============================================================================

create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  type text not null default 'bank' check (type in ('cash', 'bank', 'ewallet', 'savings')),
  initial_balance bigint not null default 0,
  icon text not null default 'wallet',
  color text not null default '#2563EB',
  is_default boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.finance_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  type text not null check (type in ('income', 'expense')),
  icon text not null default 'tag',
  color text not null default '#64748B',
  monthly_budget bigint not null default 0 check (monthly_budget >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  wallet_id uuid not null references public.wallets(id) on delete restrict,
  category_id uuid references public.finance_categories(id) on delete set null,
  type text not null check (type in ('income', 'expense', 'transfer')),
  transfer_to_wallet_id uuid references public.wallets(id) on delete set null,
  amount bigint not null check (amount > 0),
  note text,
  transaction_date timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  target_amount bigint not null check (target_amount > 0),
  current_amount bigint not null default 0 check (current_amount >= 0),
  deadline_date date,
  icon text not null default 'piggy-bank',
  color text not null default '#10B981',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ============================================================================
-- 3. DAILY & WEEKLY PLANNER TABLES
-- ============================================================================

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text,
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  status text not null default 'todo' check (status in ('todo', 'done')),
  due_date date,
  is_weekly_goal boolean not null default false,
  week_start_date date,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  time_slot text not null default 'Pagi',
  days_of_week integer[] not null default '{1,2,3,4,5,6,7}',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.routine_logs (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.routines(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null default current_date,
  completed boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  unique (routine_id, log_date)
);

-- ============================================================================
-- 3B. USER PREFERENCES & EXTRAS CLOUD SYNC (Foto Profil, Catatan, Time-Block, Misi)
-- ============================================================================

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  avatar_data_url text,
  quick_notes jsonb not null default '[]'::jsonb,
  time_blocks jsonb not null default '{}'::jsonb,
  study_missions jsonb not null default '[]'::jsonb,
  daily_goal_hours numeric(4,1) not null default 2.0,
  telegram_chat_id text,
  telegram_notifications_enabled boolean not null default false,
  timezone text not null default 'Asia/Jakarta',
  last_notified_slot text,
  updated_at timestamptz not null default timezone('utc', now())
);

-- ============================================================================
-- 4. INDEXES (Cepat meski data bertahun-tahun)
-- ============================================================================

create index if not exists idx_study_subjects_user on public.study_subjects(user_id);
create index if not exists idx_study_topics_subject on public.study_topics(subject_id, sort_order);
create index if not exists idx_study_sessions_user_date on public.study_sessions(user_id, session_date desc);
create index if not exists idx_wallets_user on public.wallets(user_id);
create index if not exists idx_categories_user_type on public.finance_categories(user_id, type);
create index if not exists idx_transactions_user_date on public.transactions(user_id, transaction_date desc);
create index if not exists idx_transactions_wallet on public.transactions(wallet_id);
create index if not exists idx_tasks_user_due on public.tasks(user_id, due_date, status);
create index if not exists idx_routines_user on public.routines(user_id, is_active);
create index if not exists idx_routine_logs_user_date on public.routine_logs(user_id, log_date);

-- ============================================================================
-- 5. UPDATED_AT TRIGGERS
-- ============================================================================

drop trigger if exists trg_study_subjects_updated on public.study_subjects;
create trigger trg_study_subjects_updated before update on public.study_subjects
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_study_topics_updated on public.study_topics;
create trigger trg_study_topics_updated before update on public.study_topics
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_weekly_reviews_updated on public.weekly_reviews;
create trigger trg_weekly_reviews_updated before update on public.weekly_reviews
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_wallets_updated on public.wallets;
create trigger trg_wallets_updated before update on public.wallets
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_finance_categories_updated on public.finance_categories;
create trigger trg_finance_categories_updated before update on public.finance_categories
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_savings_goals_updated on public.savings_goals;
create trigger trg_savings_goals_updated before update on public.savings_goals
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_tasks_updated on public.tasks;
create trigger trg_tasks_updated before update on public.tasks
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_routines_updated on public.routines;
create trigger trg_routines_updated before update on public.routines
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_user_preferences_updated on public.user_preferences;
create trigger trg_user_preferences_updated before update on public.user_preferences
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 6. STRICT ROW LEVEL SECURITY (Hanya pemilik akun yang bisa akses)
-- ============================================================================

do $$
declare
  tbl text;
  tables text[] := array[
    'study_subjects', 'study_topics', 'study_sessions', 'weekly_reviews',
    'wallets', 'finance_categories', 'transactions', 'savings_goals',
    'tasks', 'routines', 'routine_logs', 'user_preferences'
  ];
begin
  foreach tbl in array tables loop
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('drop policy if exists "owner_all_%I" on public.%I;', tbl, tbl);
    execute format(
      'create policy "owner_all_%I" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id);',
      tbl, tbl
    );
  end loop;
end $$;

-- ============================================================================
-- 7. EXPLICIT TABLE GRANTS UNTUK ROLE AUTHENTICATED (WAJIB DI SUPABASE TERBARU)
-- ============================================================================

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
