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
} from "@/lib/localExtras";

const SELF_REWARD_STORAGE_KEY = "snaapy-study-self-reward-v1";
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
  const { unlinkedCyclesToday } = usePomodoro();
  const { toast } = useToast();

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
    return () =>
      window.removeEventListener("snaapy:extras-restored", loadLocalPrefs);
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

  const dailyGoalMinutes = Math.round(dailyGoalHours * 60);
  const dailyGoalPct =
    dailyGoalMinutes > 0
      ? Math.min(100, Math.round((todayMinutes / dailyGoalMinutes) * 100))
      : 0;
  const rewardUnlocked =
    todayMinutes >= dailyGoalMinutes && dailyGoalMinutes > 0;

  const maxBarMinutes = Math.max(
    dailyGoalMinutes,
    ...last7Days.map((d) => d.minutes),
    60
  );

  // Medallion Ring Geometry
  const ringSize = 112;
  const ringR = 44;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - dailyGoalPct / 100);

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
    setEditingReward(false);
    toast("Hadiah self-reward berhasil diperbarui!", "success");
  }

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Left: Sculptural 7-Day Vertical Capsule Rhythm Chart */}
      <div className="lg:col-span-7 night-glass-card rounded-[34px] p-5 sm:p-6 flex flex-col justify-between gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300/85">
              7-Day Cadence
            </p>
            <h2 className="font-display text-xl font-bold text-amber-50 mt-0.5">
              Ritme Belajar Mingguan
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="rounded-full bg-amber-500/15 border border-amber-400/35 px-3 py-1 text-[12.5px] font-bold text-amber-200 inline-flex items-center gap-1 tabular-nums">
              <Flame className="h-3.5 w-3.5 text-[#F59E0B]" />
              {streak.currentStreak} hari streak
            </span>
            <span className="rounded-full bg-white/[0.05] border border-white/10 px-3 py-1 text-[12.5px] font-semibold text-stone-300 tabular-nums">
              Rekor: {streak.longestStreak}h
            </span>
          </div>
        </div>

        {/* 7 Rounded Capsule Columns */}
        <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-36 pt-3">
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
                <span className="text-[10.5px] font-semibold text-stone-400 tabular-nums leading-none">
                  {day.minutes > 0 ? `${day.minutes}m` : "·"}
                </span>
                <div className="w-full max-w-[30px] flex-1 rounded-full bg-white/[0.06] border border-white/[0.07] p-[2px] flex items-end overflow-hidden">
                  {fillPct > 0 && (
                    <div
                      className={`w-full rounded-full transition-all duration-500 ${
                        hitGoal
                          ? "bg-gradient-to-t from-emerald-600 via-emerald-400 to-teal-200"
                          : day.isToday
                            ? "bg-gradient-to-t from-amber-600 via-[#F59E0B] to-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.5)]"
                            : "bg-gradient-to-t from-amber-700/75 to-amber-300/80"
                      }`}
                      style={{ height: `${fillPct}%` }}
                    />
                  )}
                </div>
                <span
                  className={`text-[11.5px] font-semibold leading-none ${
                    day.isToday ? "text-amber-300 font-bold" : "text-stone-400"
                  }`}
                >
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Bottom Summary Strip (No Boxy Tiles) */}
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-stone-300 tabular-nums">
            Total minggu ini:{" "}
            <strong className="text-amber-100">
              {formatDuration(weeklyMinutes)}
            </strong>
          </span>
          <span className="text-stone-300 tabular-nums">
            Hari ini:{" "}
            <strong className="text-amber-200">
              {todaySessionsCount} sesi
            </strong>
          </span>
        </div>
      </div>

      {/* Right: Circular Target Medallion + Custom Self-Reward Ticket */}
      <div
        className={`lg:col-span-5 night-glass-card rounded-[34px] p-5 sm:p-6 flex flex-col justify-between gap-4 transition-colors ${
          rewardUnlocked ? "border-emerald-400/45" : ""
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300/85">
              Daily Milestone
            </p>
            <h2 className="font-display text-xl font-bold text-amber-50 mt-0.5">
              Target &amp; Self-Reward
            </h2>
          </div>

          {editingGoal ? (
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={0.5}
                max={16}
                step={0.5}
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                aria-label="Target jam harian"
                className="w-16 rounded-full bg-black/50 border border-[#F59E0B] px-2.5 py-1 text-center text-xs font-bold text-amber-50 tabular-nums focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveGoal}
                aria-label="Simpan target harian"
                className="h-7 w-7 rounded-full bg-[#F59E0B] text-stone-950 flex items-center justify-center"
              >
                <Check className="h-3.5 w-3.5 stroke-[2.75]" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setGoalDraft(String(dailyGoalHours));
                setEditingGoal(true);
              }}
              className="rounded-full bg-white/[0.06] hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/35 px-3 py-1 text-[12px] font-semibold text-amber-100 tabular-nums transition-colors"
            >
              Target {dailyGoalHours}j
            </button>
          )}
        </div>

        {/* Medallion Ring + Readout */}
        <div className="flex items-center gap-4 py-1">
          <div className="relative h-28 w-28 shrink-0 flex items-center justify-center">
            <svg
              className="h-full w-full -rotate-90"
              viewBox={`0 0 ${ringSize} ${ringSize}`}
            >
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringR}
                fill="rgba(0,0,0,0.35)"
                stroke="rgba(255,255,255,0.09)"
                strokeWidth="7"
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringR}
                fill="none"
                stroke={rewardUnlocked ? "#34D399" : "#F59E0B"}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xl font-extrabold text-amber-50 tabular-nums leading-none">
                {dailyGoalPct}%
              </span>
              <span className="text-[11px] text-stone-400 mt-1 tabular-nums">
                {formatDuration(todayMinutes)}
              </span>
            </div>
          </div>

          <div className="min-w-0 space-y-1">
            <p
              className={`text-sm font-bold leading-snug ${
                rewardUnlocked ? "text-emerald-300" : "text-amber-100"
              }`}
            >
              {rewardUnlocked
                ? "Self-Reward Terbuka!"
                : `Sisa ${formatDuration(Math.max(0, dailyGoalMinutes - todayMinutes))} lagi`}
            </p>
            <p className="text-[12.5px] text-stone-300/85 leading-relaxed">
              {rewardUnlocked
                ? "Target fokus hari ini tuntas. Kamu pantas menikmati hadiahmu!"
                : "Selesaikan target harian untuk membuka hadiah kecilmu hari ini."}
            </p>
          </div>
        </div>

        {/* Custom Self-Reward Ticket */}
        <div
          className={`rounded-[22px] border px-3.5 py-2.5 transition-colors ${
            rewardUnlocked
              ? "bg-emerald-500/15 border-emerald-400/40"
              : "bg-black/35 border-amber-200/15"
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
                className="flex-1 min-w-0 bg-transparent text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none"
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
              <div className="flex items-center gap-2 min-w-0">
                <Gift
                  className={`h-4 w-4 shrink-0 ${
                    rewardUnlocked ? "text-emerald-300" : "text-[#F59E0B]"
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-stone-400 font-semibold">
                    Hadiah Hari Ini
                  </p>
                  <p className="text-xs font-semibold text-amber-50 truncate">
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
                className="h-7 w-7 rounded-full bg-white/[0.06] hover:bg-white/15 flex items-center justify-center text-stone-300 hover:text-amber-200 shrink-0 transition-colors"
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
