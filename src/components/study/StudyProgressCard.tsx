"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Award } from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { usePomodoro } from "@/lib/store/PomodoroProvider";
import { useToast } from "@/components/ui/ToastProvider";
import {
  calculateStudyStreak,
  calculateWeeklyStudyMinutes,
} from "@/lib/streak";
import { formatDuration, getTodayISO } from "@/lib/format";
import {
  DAILY_GOAL_STORAGE_KEY,
  DAILY_GOAL_UPDATED_EVENT,
} from "@/lib/localExtras";

export function StudyProgressCard() {
  const { studySessions, syncCloudPreferences } = useLifeOS();
  const { unlinkedCyclesToday } = usePomodoro();
  const { toast } = useToast();

  const [dailyGoalHours, setDailyGoalHours] = useState<number>(2);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState("2");

  const loadGoal = useCallback(() => {
    try {
      const gRaw = localStorage.getItem(DAILY_GOAL_STORAGE_KEY);
      if (gRaw) {
        const g = Math.max(0.5, Number(gRaw) || 2);
        setDailyGoalHours(g);
        setGoalDraft(String(g));
      }
    } catch {
      // Abaikan
    }
  }, []);

  useEffect(() => {
    loadGoal();
    window.addEventListener("snaapy:extras-restored", loadGoal);
    return () => window.removeEventListener("snaapy:extras-restored", loadGoal);
  }, [loadGoal]);

  const todayISO = getTodayISO();
  const streak = useMemo(
    () => calculateStudyStreak(studySessions, todayISO),
    [studySessions, todayISO]
  );
  const todayMinutes = useMemo(
    () =>
      studySessions
        .filter((s) => s.session_date.slice(0, 10) === todayISO)
        .reduce((sum, s) => sum + s.duration_minutes, 0),
    [studySessions, todayISO]
  );
  const weeklyMinutes = useMemo(
    () => calculateWeeklyStudyMinutes(studySessions),
    [studySessions]
  );
  const todaySessionsCount = useMemo(
    () =>
      studySessions.filter((s) => s.session_date.slice(0, 10) === todayISO).length +
      unlinkedCyclesToday,
    [studySessions, todayISO, unlinkedCyclesToday]
  );

  const dailyGoalMinutes = Math.round(dailyGoalHours * 60);
  const dailyGoalPct =
    dailyGoalMinutes > 0
      ? Math.min(100, Math.round((todayMinutes / dailyGoalMinutes) * 100))
      : 0;
  const rewardUnlocked = todayMinutes >= dailyGoalMinutes && dailyGoalMinutes > 0;

  return (
    <section className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
            <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
              <Award className="h-4 w-4" />
            </span>
            Ringkasan Belajar &amp; Progres
          </h2>
          <p className="text-xs text-stone-400 mt-0.5">
            Capai target jam belajar harian untuk membuka hadiah diri sendiri!
          </p>
        </div>

        {editingGoal ? (
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0.5}
              max={16}
              step={0.5}
              value={goalDraft}
              onChange={(e) => setGoalDraft(e.target.value)}
              className="w-20 rounded-xl bg-black/40 border border-[#F59E0B] px-2.5 py-1.5 text-xs text-amber-50 tabular-nums"
            />
            <span className="text-xs text-stone-400">jam/hari</span>
            <button
              type="button"
              onClick={() => {
                const val = Math.max(0.5, Number.parseFloat(goalDraft) || 2);
                setDailyGoalHours(val);
                try {
                  localStorage.setItem(DAILY_GOAL_STORAGE_KEY, String(val));
                  window.dispatchEvent(new Event(DAILY_GOAL_UPDATED_EVENT));
                } catch {
                  // Abaikan
                }
                void syncCloudPreferences({ daily_goal_hours: val });
                setEditingGoal(false);
                toast(`Target reward harian diatur ke ${val} jam/hari.`, "success");
              }}
              className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_18px_-3px_rgba(245,158,11,0.5)] text-stone-950 px-3 py-1.5 text-xs font-bold transition-all duration-150 active:scale-[0.97]"
            >
              Simpan
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setGoalDraft(String(dailyGoalHours));
              setEditingGoal(true);
            }}
            className="rounded-xl bg-white/[0.06] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/30 px-3.5 py-2 text-xs font-semibold text-stone-200 hover:text-amber-200 tabular-nums transition-all duration-150 active:scale-[0.97] self-start sm:self-auto"
          >
            Target Harian: {dailyGoalHours}j / hari (Ubah)
          </button>
        )}
      </div>

      {/* 4 Progress Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white/[0.04] border border-white/10 hover:border-amber-400/30 p-4 transition-colors duration-200">
          <p className="text-[14px] font-medium text-stone-400">Fokus Hari Ini</p>
          <p className="text-2xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent tabular-nums mt-1">
            {formatDuration(todayMinutes)}
          </p>
          <p className="text-[14px] text-[#F59E0B] font-semibold mt-1 tabular-nums">
            {dailyGoalPct}% dari target {dailyGoalHours}j
          </p>
        </div>

        <div className="rounded-2xl bg-white/[0.04] border border-white/10 hover:border-amber-400/30 p-4 transition-colors duration-200">
          <p className="text-[14px] font-medium text-stone-400">Minggu Ini</p>
          <p className="text-2xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent tabular-nums mt-1">
            {formatDuration(weeklyMinutes)}
          </p>
          <p className="text-[14px] text-stone-400 mt-1">Total mingguan</p>
        </div>

        <div className="rounded-2xl bg-white/[0.04] border border-white/10 hover:border-amber-400/30 p-4 transition-colors duration-200">
          <p className="text-[14px] font-medium text-stone-400">Sesi Selesai</p>
          <p className="text-2xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent tabular-nums mt-1">
            {todaySessionsCount}
          </p>
          <p className="text-[14px] text-stone-400 mt-1">Siklus hari ini</p>
        </div>

        <div className="rounded-2xl bg-white/[0.04] border border-white/10 hover:border-amber-400/30 p-4 transition-colors duration-200">
          <p className="text-[14px] font-medium text-stone-400">Pencapaian Streak</p>
          <p className="text-2xl font-bold bg-gradient-to-b from-amber-200 via-amber-300 to-amber-500 bg-clip-text text-transparent tabular-nums mt-1">
            {streak.currentStreak} Hari
          </p>
          <p className="text-[14px] text-stone-400 mt-1 tabular-nums">
            Terbaik: {streak.longestStreak} hari
          </p>
        </div>
      </div>

      {/* Self-Reward Progress Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-stone-200 tabular-nums">
            {rewardUnlocked
              ? "Target Harian Tercapai — Self-Reward Terbuka! Nikmati hadiahmu."
              : `Kurang ${formatDuration(Math.max(0, dailyGoalMinutes - todayMinutes))} lagi hari ini untuk membuka self-reward`}
          </span>
          <span className="font-bold text-[#F59E0B] tabular-nums">{dailyGoalPct}%</span>
        </div>
        <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              rewardUnlocked
                ? "bg-gradient-to-r from-emerald-400 to-teal-400"
                : "bg-[#F59E0B]"
            }`}
            style={{ width: `${dailyGoalPct}%` }}
          />
        </div>
      </div>
    </section>
  );
}
