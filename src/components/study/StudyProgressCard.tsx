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
import { hapticTap } from "@/lib/haptics";

const DAY_SHORT_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const PROGRESS_SUN_RAYS = Array.from({ length: 12 }, (_, i) => {
  const rad = (i * 30 * Math.PI) / 180;
  const cx = 62;
  const cy = 62;
  const isMajor = i % 3 === 0;
  const rInner = 54;
  const rOuter = isMajor ? 60.5 : 58;
  return {
    x1: cx + rInner * Math.cos(rad),
    y1: cy + rInner * Math.sin(rad),
    x2: cx + rOuter * Math.cos(rad),
    y2: cy + rOuter * Math.sin(rad),
    isMajor,
  };
});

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

  // Medallion Ring Geometry (with Sunburst Horology Ticks)
  const ringSize = 124;
  const ringR = 44;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - activePct / 100);

  function handleChangeRewardMode(next: StudyRewardMode) {
    hapticTap();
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
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start pt-1">
      {/* Left: Box-Free Open-Canvas 7-Day Crystal Skyline Rhythm */}
      <div className="lg:col-span-7 lg:border-r lg:border-violet-200/15 lg:pr-8 pb-5 lg:pb-0 border-b border-violet-200/15 lg:border-b-0 flex flex-col justify-between gap-5 px-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl sm:text-2xl font-bold bg-gradient-to-r from-sky-100 via-cyan-100 to-emerald-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]">
            Ritme Belajar Mingguan
          </h2>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="rounded-full bg-amber-400/16 border border-amber-300/45 px-3 py-1 text-[12px] font-bold text-amber-100 inline-flex items-center gap-1 tabular-nums shadow-[0_0_16px_-6px_rgba(251,191,36,0.45)]">
              <Flame className="h-3.5 w-3.5 text-amber-300" />
              {streak.currentStreak} hari streak
            </span>
            <span className="rounded-full bg-sky-400/14 border border-sky-300/35 px-3 py-1 text-[12px] font-bold text-sky-200 tabular-nums">
              Rekor: {streak.longestStreak}h
            </span>
          </div>
        </div>

        {/* 7 Luminous Crystal Skyline Columns */}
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
                    className={`text-[10.5px] font-bold tabular-nums leading-none ${
                      hitGoal
                        ? "text-emerald-200"
                        : day.isToday
                          ? "text-amber-200"
                          : day.minutes > 0
                            ? "text-sky-200"
                            : "text-stone-500"
                    }`}
                  >
                    {day.minutes > 0 ? `${day.minutes}m` : "·"}
                  </span>
                  <div
                    className={`w-full max-w-[28px] flex-1 rounded-full bg-black/40 border p-[2px] flex items-end overflow-hidden transition-colors ${
                      day.isToday
                        ? "border-amber-300/55"
                        : "border-sky-200/18"
                    }`}
                  >
                    {fillPct > 0 && (
                      <div
                        className={`w-full rounded-full transition-all duration-500 ${
                          hitGoal
                            ? "bg-gradient-to-t from-emerald-600 via-emerald-400 to-teal-200 shadow-[0_0_14px_rgba(52,211,153,0.5)]"
                            : day.isToday
                              ? "bg-gradient-to-t from-amber-500 via-yellow-300 to-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.65)]"
                              : "bg-gradient-to-t from-sky-600 via-cyan-400 to-violet-200 shadow-[0_0_12px_rgba(56,189,248,0.4)]"
                        }`}
                        style={{ height: `${fillPct}%` }}
                      />
                    )}
                  </div>
                  <span
                    className={`text-[11.5px] leading-none ${
                      day.isToday
                        ? "text-amber-200 font-bold"
                        : "text-sky-100/75 font-medium"
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Luminous Summary Strip */}
        <div className="pt-3 border-t border-sky-200/15 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-sky-100/80 tabular-nums">
            Minggu ini{" "}
            <strong className="text-emerald-200 font-bold">
              {formatDuration(weeklyMinutes)}
            </strong>
          </span>
          <span className="text-sky-100/80 tabular-nums">
            Hari ini{" "}
            <strong className="text-amber-200 font-bold">
              {todaySessionsCount} sesi • {formatDuration(todayMinutes)}
            </strong>
          </span>
        </div>
      </div>

      {/* Right: Box-Free Open-Canvas Sunburst Medallion + Luxury Self-Reward Voucher */}
      <div className="lg:col-span-5 flex flex-col justify-between gap-4 px-1">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="font-display text-xl sm:text-2xl font-bold bg-gradient-to-r from-violet-100 via-rose-100 to-amber-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]">
            Target &amp; Self-Reward
          </h2>

          {/* Jewel-Glass Task-Based vs Time-Based Pill Toggle */}
          <div className="inline-flex items-center gap-1 rounded-full bg-black/58 border border-white/15 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <button
              type="button"
              onClick={() => handleChangeRewardMode("missions")}
              className={`rounded-full px-3 py-1 text-[11.5px] font-bold border transition-all active:scale-[0.96] ${
                rewardMode === "missions"
                  ? "bg-gradient-to-b from-violet-300/28 via-rose-400/20 to-black/60 border-violet-300/60 text-violet-100 shadow-[0_4px_12px_-4px_rgba(167,139,250,0.5)]"
                  : "border-transparent text-stone-300 hover:text-violet-100 font-semibold"
              }`}
            >
              Misi
            </button>
            <button
              type="button"
              onClick={() => handleChangeRewardMode("hours")}
              className={`rounded-full px-3 py-1 text-[11.5px] font-bold border transition-all active:scale-[0.96] ${
                rewardMode === "hours"
                  ? "bg-gradient-to-b from-amber-300/28 via-orange-400/20 to-black/60 border-amber-300/60 text-amber-100 shadow-[0_4px_12px_-4px_rgba(251,191,36,0.5)]"
                  : "border-transparent text-stone-300 hover:text-amber-100 font-semibold"
              }`}
            >
              Jam
            </button>
          </div>
        </div>

        {/* Open-Air Sunburst Medallion Ring + Readout */}
        <div className="flex items-center gap-4 py-1">
          <div className="relative h-28 w-28 sm:h-[120px] sm:w-[120px] shrink-0 flex items-center justify-center">
            <svg
              className="h-full w-full overflow-visible drop-shadow-[0_12px_26px_rgba(0,0,0,0.8)]"
              viewBox={`0 0 ${ringSize} ${ringSize}`}
            >
              <defs>
                <linearGradient
                  id="studyGoalArc"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#E9D5FF" />
                  <stop offset="50%" stopColor="#FDE68A" />
                  <stop offset="100%" stopColor="#FB7185" />
                </linearGradient>
                <linearGradient
                  id="studyGoalUnlocked"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#99F6E4" />
                  <stop offset="55%" stopColor="#34D399" />
                  <stop offset="100%" stopColor="#FDE68A" />
                </linearGradient>
              </defs>

              {/* 12-Ray Sunburst Horology Crown */}
              {PROGRESS_SUN_RAYS.map((ray, idx) => (
                <line
                  key={idx}
                  x1={ray.x1}
                  y1={ray.y1}
                  x2={ray.x2}
                  y2={ray.y2}
                  stroke={
                    rewardUnlocked
                      ? ray.isMajor
                        ? "rgba(110,231,183,0.78)"
                        : "rgba(253,230,138,0.48)"
                      : ray.isMajor
                        ? "rgba(253,230,138,0.72)"
                        : "rgba(196,181,253,0.45)"
                  }
                  strokeWidth={ray.isMajor ? "1.8" : "1.1"}
                  strokeLinecap="round"
                />
              ))}

              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringR + 6}
                fill="none"
                stroke="rgba(233,213,255,0.28)"
                strokeWidth="1.1"
                strokeDasharray="2 5.5"
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringR}
                fill="rgba(12,10,18,0.62)"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="6.5"
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringR}
                fill="none"
                stroke={
                  rewardUnlocked
                    ? "url(#studyGoalUnlocked)"
                    : "url(#studyGoalArc)"
                }
                strokeWidth="6.5"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                className={`text-xl font-extrabold bg-clip-text text-transparent tabular-nums leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)] ${
                  rewardUnlocked
                    ? "bg-gradient-to-b from-teal-100 via-emerald-200 to-amber-200"
                    : "bg-gradient-to-b from-violet-100 via-amber-100 to-rose-200"
                }`}
              >
                {activePct}%
              </span>
              <span className="text-[11px] font-semibold text-violet-100/85 mt-1 tabular-nums">
                {rewardMode === "missions"
                  ? `${completedMissions}/${totalMissions} misi`
                  : formatDuration(todayMinutes)}
              </span>
            </div>
          </div>

          <div className="min-w-0 space-y-1.5 flex-1">
            <p
              className={`text-sm font-bold leading-snug ${
                rewardUnlocked ? "text-emerald-300" : "text-amber-200"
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
            <p className="text-[12.5px] text-violet-100/80 leading-relaxed">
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
                      className="w-16 rounded-full bg-black/55 border border-amber-300 px-2.5 py-0.5 text-center text-xs font-bold text-amber-50 tabular-nums focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveGoal}
                      aria-label="Simpan target harian"
                      className="h-6 w-6 rounded-full bg-gradient-to-b from-amber-200 to-amber-500 text-stone-950 flex items-center justify-center"
                    >
                      <Check className="h-3 w-3 stroke-[2.75]" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setGoalDraft(String(dailyGoalHours));
                      setEditingGoal(true);
                    }}
                    className="rounded-full bg-black/50 hover:bg-amber-400/20 border border-amber-300/35 px-2.5 py-0.5 text-[11.5px] font-bold text-amber-200 tabular-nums"
                  >
                    Ubah target ({dailyGoalHours}j/hari)
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Rare Gilded Luxury Self-Reward Voucher */}
        <div
          className={`relative overflow-hidden rounded-tl-[10px] rounded-br-[10px] rounded-tr-[24px] rounded-bl-[24px] border pl-4 pr-3 py-3 transition-colors shadow-[0_14px_34px_-16px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.1)] ${
            rewardUnlocked
              ? "bg-gradient-to-r from-emerald-950/48 via-black/58 to-teal-950/42 border-emerald-300/55"
              : "bg-gradient-to-r from-violet-950/40 via-black/58 to-rose-950/32 border-amber-200/30"
          }`}
        >
          {/* Left Luminous Foil Spine */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-0 top-2 bottom-2 w-[3.5px] rounded-r-full ${
              rewardUnlocked
                ? "bg-gradient-to-b from-teal-200 via-emerald-300 to-amber-200 shadow-[0_0_12px_rgba(52,211,153,0.75)]"
                : "bg-gradient-to-b from-violet-200 via-amber-200 to-rose-300 shadow-[0_0_12px_rgba(251,191,36,0.6)]"
            }`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-1.5 right-1.5 h-2 w-2 border-b border-r ${
              rewardUnlocked ? "border-emerald-300/65" : "border-amber-300/60"
            }`}
          />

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
                className="h-7 px-3 rounded-full bg-gradient-to-b from-amber-200 via-amber-300 to-orange-400 text-stone-950 text-[12px] font-bold shrink-0"
              >
                Simpan
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`h-8 w-8 rounded-full border flex items-center justify-center shrink-0 ${
                    rewardUnlocked
                      ? "bg-emerald-400/20 border-emerald-300/50 text-emerald-200"
                      : "bg-amber-400/18 border-amber-300/45 text-amber-200"
                  }`}
                >
                  <Gift className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10.5px] uppercase tracking-widest text-amber-200/85 font-bold">
                    Hadiah Hari Ini
                  </p>
                  <p className="text-xs sm:text-[13px] font-bold text-amber-50 truncate">
                    {rewardTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  setRewardDraft(rewardTitle);
                  setEditingReward(true);
                }}
                className="h-7 w-7 rounded-full bg-white/[0.08] hover:bg-amber-400/20 border border-white/12 flex items-center justify-center text-amber-100 shrink-0 transition-colors"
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
