-- ============================================================================
-- Migrasi Snaapy: Tabel user_preferences untuk Full Cloud Sync (HP <-> Laptop)
-- Menyinkronkan: Foto Profil, Catatan Cepat, Time-Blocking, Misi Pomodoro, & Target Belajar
-- Cara pakai: Salin & jalankan sekali di Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  avatar_data_url text,
  quick_notes jsonb not null default '[]'::jsonb,
  time_blocks jsonb not null default '{}'::jsonb,
  study_missions jsonb not null default '[]'::jsonb,
  daily_goal_hours numeric(4,1) not null default 2.0,
  updated_at timestamptz not null default timezone('utc', now())
);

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
