"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Flame, Gift, Pencil } from "lucide-react";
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
  SELF_REWARD_STORAGE_KEY,
} from "@/lib/localExtras";
import {
  STUDY_REWARD_MODE_EVENT,
  STUDY_REWARD_MODE_KEY,
  type StudyRewardMode,
} from "@/lib/pomodoro";

const DAY_SHORT_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function buildLast7Days(
  sessions: { session_date: string; duration_minutes: number }[],
  todayISO: string
) {
  const [y, m, d] = todayISO.split("-").map(Number);
  const base = new Date(y, m - 1, d);
  const byDate = new Map<string, number>();

  for (const s of sessions) {
    const key = s.session_date.slice(0, 10);
    byDate.set(key, (byDate.get(key) ?? 0) + s.duration_minutes);
  }

  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(base);
    dt.setDate(base.getDate() - (6 - i));
    const iso = getTodayISO(dt);
    return {
      iso,
      label: DAY_SHORT_ID[dt.getDay()],
      minutes: byDate.get(iso) ?? 0,
      isToday: iso === todayISO,
    };
  });
}

export function StudyProgressCard() {
  const { studySessions, syncCloudPreferences } = useLifeOS();
  const { missions, unlinkedCyclesToday } = usePomodoro();
  const { toast } = useToast();

  // Default: Task-Based ("missions") — selesai semua misi = langsung self-reward!
  const [rewardMode, setRewardMode] = useState<StudyRewardMode>("missions");
  const [dailyGoalHours, setDailyGoalHours] = useState<number>(2);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState("2");

  const [rewardTitle, setRewardTitle] = useState<string>(
    "Beli minuman favorit / santai 1 episode"
  );
  const [editingReward, setEditingReward] = useState(false);
  const [rewardDraft, setRewardDraft] = useState("");

  const loadLocalPrefs = useCallback(() => {
    try {
      const mRaw = localStorage.getItem(STUDY_REWARD_MODE_KEY);
      if (mRaw === "missions" || mRaw === "hours") {
        setRewardMode(mRaw);
      }
      const gRaw = localStorage.getItem(DAILY_GOAL_STORAGE_KEY);
      if (gRaw) {
        const g = Math.max(0.5, Number(gRaw) || 2);
        setDailyGoalHours(g);
        setGoalDraft(String(g));
      }
      const rRaw = localStorage.getItem(SELF_REWARD_STORAGE_KEY);
      if (rRaw && rRaw.trim()) {
        setRewardTitle(rRaw.trim());
      }
    } catch {
      // Abaikan
    }
  }, []);

  useEffect(() => {
    loadLocalPrefs();
    window.addEventListener("snaapy:extras-restored", loadLocalPrefs);
    window.addEventListener(STUDY_REWARD_MODE_EVENT, loadLocalPrefs);
    return () => {
      window.removeEventListener("snaapy:extras-restored", loadLocalPrefs);
      window.removeEventListener(STUDY_REWARD_MODE_EVENT, loadLocalPrefs);
    };
  }, [loadLocalPrefs]);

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
      studySessions.filter((s) => s.session_date.slice(0, 10) === todayISO)
        .length + unlinkedCyclesToday,
    [studySessions, todayISO, unlinkedCyclesToday]
  );

  const last7Days = useMemo(
    () => buildLast7Days(studySessions, todayISO),
    [studySessions, todayISO]
  );

  // Task-based (Misi) metrics
  const totalMissions = missions.length;
  const completedMissions = missions.filter(
    (m) => m.completedSessions >= m.targetSessions
  ).length;
  const remainingMissions = Math.max(0, totalMissions - completedMissions);
  const missionsPct =
    totalMissions > 0
      ? Math.min(100, Math.round((completedMissions / totalMissions) * 100))
      : 0;
  const missionsUnlocked =
    totalMissions > 0 && completedMissions >= totalMissions;

  // Time-based (Jam) metrics
  const dailyGoalMinutes = Math.round(dailyGoalHours * 60);
  const hoursPct =
    dailyGoalMinutes > 0
      ? Math.min(100, Math.round((todayMinutes / dailyGoalMinutes) * 100))
      : 0;
  const hoursUnlocked =
    todayMinutes >= dailyGoalMinutes && dailyGoalMinutes > 0;

  // Active Milestone Mode
  const activePct = rewardMode === "missions" ? missionsPct : hoursPct;
  const rewardUnlocked =
    rewardMode === "missions" ? missionsUnlocked : hoursUnlocked;

  const maxBarMinutes = Math.max(
    dailyGoalMinutes,
    ...last7Days.map((d) => d.minutes),
    60
  );

  // Medallion Ring Geometry
  const ringSize = 112;
  const ringR = 44;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - activePct / 100);

  function handleChangeRewardMode(next: StudyRewardMode) {
    setRewardMode(next);
    setEditingGoal(false);
    try {
      localStorage.setItem(STUDY_REWARD_MODE_KEY, next);
      window.dispatchEvent(new Event(STUDY_REWARD_MODE_EVENT));
    } catch {
      // Abaikan
    }
    void syncCloudPreferences({ study_reward_mode: next });
    toast(
      next === "missions"
        ? "Mode Task-Based aktif: selesaikan semua misi hari ini untuk self-reward!"
        : `Mode Target Waktu aktif: target ${dailyGoalHours} jam/hari.`,
      "info"
    );
  }

  function handleSaveGoal() {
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
    toast(`Target belajar harian diatur ke ${val} jam/hari.`, "success");
  }

  function handleSaveReward(e: React.FormEvent) {
    e.preventDefault();
    const clean =
      rewardDraft.trim() || "Beli minuman favorit / santai 1 episode";
    setRewardTitle(clean);
    try {
      localStorage.setItem(SELF_REWARD_STORAGE_KEY, clean);
    } catch {
      // Abaikan
    }
    void syncCloudPreferences({ study_self_reward: clean });
    setEditingReward(false);
    toast("Hadiah self-reward berhasil diperbarui!", "success");
  }

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Left: Serene Zen Skyline 7-Day Rhythm */}
      <div className="lg:col-span-7 rounded-[32px] bg-black/40 border border-white/15 border-t-amber-200/25 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-5 sm:p-6 flex flex-col justify-between gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
              Ritme 7 Hari
            </p>
            <h2 className="font-display text-xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] mt-0.5">
              Ritme Belajar Mingguan
            </h2>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="rounded-full bg-black/50 border border-amber-300/35 px-3 py-1 text-[12px] font-bold text-amber-100 inline-flex items-center gap-1 tabular-nums">
              <Flame className="h-3.5 w-3.5 text-[#F59E0B]" />
              {streak.currentStreak} hari streak
            </span>
            <span className="rounded-full bg-black/45 border border-white/15 px-3 py-1 text-[12px] font-semibold text-stone-200 tabular-nums">
              Rekor: {streak.longestStreak}h
            </span>
          </div>
        </div>

        {/* 7 Luminous Skyline Capsule Columns */}
        <div className="relative pt-3 pb-1">
          <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-40">
            {last7Days.map((day) => {
              const fillPct =
                day.minutes > 0
                  ? Math.max(14, Math.round((day.minutes / maxBarMinutes) * 100))
                  : 0;
              const hitGoal = day.minutes >= dailyGoalMinutes;

              return (
                <div
                  key={day.iso}
                  className="flex flex-col items-center gap-2 h-full justify-end"
                  title={`${day.label}: ${formatDuration(day.minutes)}`}
                >
                  <span
                    className={`text-[10.5px] font-semibold tabular-nums leading-none ${
                      day.isToday
                        ? "text-amber-200"
                        : day.minutes > 0
                          ? "text-stone-200/90"
                          : "text-stone-500"
                    }`}
                  >
                    {day.minutes > 0 ? `${day.minutes}m` : "·"}
                  </span>
                  <div
                    className={`w-full max-w-[28px] flex-1 rounded-full bg-black/35 border p-[2px] flex items-end overflow-hidden transition-colors ${
                      day.isToday
                        ? "border-amber-300/40"
                        : "border-white/10"
                    }`}
                  >
                    {fillPct > 0 && (
                      <div
                        className={`w-full rounded-full transition-all duration-500 ${
                          hitGoal
                            ? "bg-gradient-to-t from-emerald-600/90 via-emerald-400 to-teal-200 shadow-[0_0_14px_rgba(52,211,153,0.45)]"
                            : day.isToday
                              ? "bg-gradient-to-t from-amber-600 via-[#F59E0B] to-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.65)]"
                              : "bg-gradient-to-t from-amber-700/70 via-amber-400/75 to-amber-200/85"
                        }`}
                        style={{ height: `${fillPct}%` }}
                      />
                    )}
                  </div>
                  <span
                    className={`text-[11.5px] leading-none ${
                      day.isToday
                        ? "text-amber-200 font-bold"
                        : "text-stone-300/85 font-medium"
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Serene Summary Strip */}
        <div className="pt-3.5 border-t border-amber-200/15 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-stone-200/90 tabular-nums">
            Minggu ini{" "}
            <strong className="text-white font-bold">
              {formatDuration(weeklyMinutes)}
            </strong>
          </span>
          <span className="text-stone-200/90 tabular-nums">
            Hari ini{" "}
            <strong className="text-amber-200 font-bold">
              {todaySessionsCount} sesi • {formatDuration(todayMinutes)}
            </strong>
          </span>
        </div>
      </div>

      {/* Right: Serene Zen Medallion (Task-Based Misi OR Time-Based Jam) + Self-Reward */}
      <div
        className={`lg:col-span-5 rounded-[32px] bg-black/40 border shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-5 sm:p-6 flex flex-col justify-between gap-4 transition-colors ${
          rewardUnlocked
            ? "border-emerald-300/50 border-t-emerald-200/60"
            : "border-white/15 border-t-amber-200/25"
        }`}
      >
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
              Target Harian
            </p>
            <h2 className="font-display text-xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] mt-0.5">
              Target &amp; Self-Reward
            </h2>
          </div>

          {/* Task-Based vs Time-Based Pill Toggle */}
          <div className="inline-flex items-center gap-0.5 rounded-full bg-black/50 border border-white/15 p-0.5">
            <button
              type="button"
              onClick={() => handleChangeRewardMode("missions")}
              className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-all ${
                rewardMode === "missions"
                  ? "bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 text-stone-950 font-bold"
                  : "text-stone-300 hover:text-amber-100"
              }`}
            >
              Misi
            </button>
            <button
              type="button"
              onClick={() => handleChangeRewardMode("hours")}
              className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-all ${
                rewardMode === "hours"
                  ? "bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 text-stone-950 font-bold"
                  : "text-stone-300 hover:text-amber-100"
              }`}
            >
              Jam
            </button>
          </div>
        </div>

        {/* Zen Floating Medallion Ring + Readout */}
        <div className="flex items-center gap-4 py-1">
          <div className="relative h-28 w-28 shrink-0 flex items-center justify-center">
            <svg
              className="h-full w-full -rotate-90"
              viewBox={`0 0 ${ringSize} ${ringSize}`}
            >
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringR + 6}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="1"
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringR}
                fill="rgba(12,8,6,0.48)"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="6"
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringR}
                fill="none"
                stroke={rewardUnlocked ? "#34D399" : "#F59E0B"}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xl font-extrabold text-white tabular-nums leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)]">
                {activePct}%
              </span>
              <span className="text-[11px] text-amber-100/85 mt-1 tabular-nums">
                {rewardMode === "missions"
                  ? `${completedMissions}/${totalMissions} misi`
                  : formatDuration(todayMinutes)}
              </span>
            </div>
          </div>

          <div className="min-w-0 space-y-1.5 flex-1">
            <p
              className={`text-sm font-bold leading-snug ${
                rewardUnlocked ? "text-emerald-300" : "text-amber-100"
              }`}
            >
              {rewardUnlocked
                ? "Self-Reward Terbuka!"
                : rewardMode === "missions"
                  ? totalMissions === 0
                    ? "Belum ada misi hari ini"
                    : `Sisa ${remainingMissions} misi lagi`
                  : `Sisa ${formatDuration(Math.max(0, dailyGoalMinutes - todayMinutes))} lagi`}
            </p>
            <p className="text-[12.5px] text-stone-200/85 leading-relaxed">
              {rewardUnlocked
                ? rewardMode === "missions"
                  ? "Semua misimu hari ini tuntas! Waktunya istirahat & nikmati hadiahmu."
                  : "Target jam fokus hari ini tuntas! Kamu pantas menikmati hadiahmu."
                : rewardMode === "missions"
                  ? totalMissions === 0
                    ? "Isi Antrean Misi di tab Misi — begitu semuanya selesai, hadiahmu langsung terbuka!"
                    : "Selesaikan semua misi di tab Misi untuk membuka self-reward hari ini."
                  : "Capai target jam harianmu untuk membuka hadiah kecil hari ini."}
            </p>

            {/* Optional Hour Target Editor when in Hours Mode */}
            {rewardMode === "hours" && (
              <div className="pt-0.5">
                {editingGoal ? (
                  <div className="inline-flex items-center gap-1">
                    <input
                      type="number"
                      min={0.5}
                      max={16}
                      step={0.5}
                      value={goalDraft}
                      onChange={(e) => setGoalDraft(e.target.value)}
                      aria-label="Target jam harian"
                      className="w-16 rounded-full bg-black/55 border border-[#F59E0B] px-2.5 py-0.5 text-center text-xs font-bold text-amber-50 tabular-nums focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveGoal}
                      aria-label="Simpan target harian"
                      className="h-6 w-6 rounded-full bg-[#F59E0B] text-stone-950 flex items-center justify-center"
                    >
                      <Check className="h-3 w-3 stroke-[2.75]" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setGoalDraft(String(dailyGoalHours));
                      setEditingGoal(true);
                    }}
                    className="rounded-full bg-black/45 hover:bg-amber-500/20 border border-white/15 px-2.5 py-0.5 text-[11.5px] font-semibold text-amber-200 tabular-nums"
                  >
                    Ubah target ({dailyGoalHours}j/hari)
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Floating Translucent Self-Reward Ticket */}
        <div
          className={`rounded-full border px-4 py-2.5 transition-colors ${
            rewardUnlocked
              ? "bg-emerald-500/18 border-emerald-300/45"
              : "bg-black/45 border-amber-200/20"
          }`}
        >
          {editingReward ? (
            <form
              onSubmit={handleSaveReward}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                maxLength={70}
                value={rewardDraft}
                onChange={(e) => setRewardDraft(e.target.value)}
                placeholder="Tulis hadiahmu (cth. Beli matcha)..."
                autoFocus
                className="flex-1 min-w-0 bg-transparent text-xs text-amber-50 placeholder:text-stone-400 focus:outline-none"
              />
              <button
                type="submit"
                className="h-7 px-3 rounded-full bg-[#F59E0B] text-stone-950 text-[12px] font-bold shrink-0"
              >
                Simpan
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Gift
                  className={`h-4 w-4 shrink-0 ${
                    rewardUnlocked ? "text-emerald-300" : "text-[#F59E0B]"
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-[10.5px] uppercase tracking-widest text-amber-200/75 font-semibold">
                    Hadiah Hari Ini
                  </p>
                  <p className="text-xs font-semibold text-white truncate">
                    {rewardTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRewardDraft(rewardTitle);
                  setEditingReward(true);
                }}
                className="h-7 w-7 rounded-full bg-white/[0.08] hover:bg-white/15 flex items-center justify-center text-stone-200 hover:text-amber-200 shrink-0 transition-colors"
                title="Ubah hadiah self-reward"
                aria-label="Ubah hadiah self-reward"
              >
                <Pencil className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
