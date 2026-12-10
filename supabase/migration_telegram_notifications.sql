-- ============================================================================
-- Migrasi Snaapy: Kolom Notifikasi Jadwal Telegram di tabel user_preferences
-- Aman dijalankan walau tabel user_preferences sudah ada sebelumnya.
-- Cara pakai: Salin & jalankan sekali di Supabase Dashboard -> SQL Editor -> Run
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

alter table public.user_preferences
  add column if not exists telegram_chat_id text,
  add column if not exists telegram_notifications_enabled boolean not null default false,
  add column if not exists timezone text not null default 'Asia/Jakarta',
  add column if not exists last_notified_slot text;

drop trigger if exists trg_user_preferences_updated on public.user_preferences;
create trigger trg_user_preferences_updated before update on public.user_preferences
  for each row execute function public.handle_updated_at();

alter table public.user_preferences enable row level security;

drop policy if exists "owner_all_user_preferences" on public.user_preferences;
create policy "owner_all_user_preferences"
  on public.user_preferences
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.user_preferences to authenticated;
