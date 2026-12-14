"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Flame,
  Wallet,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { usePomodoro } from "@/lib/store/PomodoroProvider";
import {
  computeCycleFinanceReport,
  computeWalletBalances,
  getBillingCycle,
} from "@/lib/finance";
import { calculateStudyStreak } from "@/lib/streak";
import {
  formatDuration,
  formatLongDateID,
  formatMoney,
  getGreetingID,
  getTodayISO,
} from "@/lib/format";
import {
  DAILY_GOAL_STORAGE_KEY,
  DAILY_GOAL_UPDATED_EVENT,
} from "@/lib/localExtras";
import {
  STUDY_REWARD_MODE_EVENT,
  STUDY_REWARD_MODE_KEY,
  type StudyRewardMode,
} from "@/lib/pomodoro";
import {
  MAX_DAILY_ROUTINES,
  MAX_DAILY_TOP_3,
  getActiveDayStatus,
  loadTimeBlocks,
  type TimeBlockItem,
} from "@/lib/planner";
import { QuickExpenseCard } from "@/components/finance/QuickExpenseCard";
import { QuickNotesCard } from "@/components/home/QuickNotesCard";
import { UserAvatar } from "@/components/ui/UserAvatar";

export function HomeView() {
  const {
    loading,
    userDisplayName,
    userAvatar,
    hideBalances,
    toggleHideBalances,
    cycleStartDay,
    wallets,
    financeCategories,
    transactions,
    studySessions,
    tasks,
    routines,
    routineLogs,
    navigateTab,
    toggleTask,
    toggleRoutineToday,
  } = useLifeOS();

  const today = getTodayISO();
  const { missions } = usePomodoro();
  const [timeBlocks, setTimeBlocks] = useState<TimeBlockItem[]>([]);
  const [dailyGoalHours, setDailyGoalHours] = useState<number>(2);
  const [rewardMode, setRewardMode] = useState<StudyRewardMode>("missions");
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const syncLocal = () => {
      setTimeBlocks(loadTimeBlocks(today));
      try {
        const gRaw = localStorage.getItem(DAILY_GOAL_STORAGE_KEY);
        if (gRaw) {
          const parsed = Number(gRaw);
          if (Number.isFinite(parsed) && parsed >= 0.5) {
            setDailyGoalHours(parsed);
          }
        }
        const mRaw = localStorage.getItem(STUDY_REWARD_MODE_KEY);
        if (mRaw === "missions" || mRaw === "hours") {
          setRewardMode(mRaw);
        }
      } catch {
        // Abaikan
      }
    };
    syncLocal();
    window.addEventListener("snaapy:extras-restored", syncLocal);
    window.addEventListener(DAILY_GOAL_UPDATED_EVENT, syncLocal);
    window.addEventListener(STUDY_REWARD_MODE_EVENT, syncLocal);
    return () => {
      window.removeEventListener("snaapy:extras-restored", syncLocal);
      window.removeEventListener(DAILY_GOAL_UPDATED_EVENT, syncLocal);
      window.removeEventListener(STUDY_REWARD_MODE_EVENT, syncLocal);
    };
  }, [today]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const activeDay = useMemo(() => getActiveDayStatus(now), [now]);
  const username = userDisplayName || "Pampam";

  const totalWalletBalance = useMemo(
    () =>
      computeWalletBalances(wallets, transactions).reduce(
        (sum, w) => sum + w.current_balance,
        0
      ),
    [wallets, transactions]
  );

  const activeCycle = useMemo(
    () => getBillingCycle(cycleStartDay, 0),
    [cycleStartDay]
  );
  const cycleReport = useMemo(
    () =>
      computeCycleFinanceReport(
        transactions,
        financeCategories,
        activeCycle,
        totalWalletBalance
      ),
    [transactions, financeCategories, activeCycle, totalWalletBalance]
  );

  const streak = useMemo(
    () => calculateStudyStreak(studySessions, today),
    [studySessions, today]
  );
  const todayStudyMinutes = useMemo(
    () =>
      studySessions
        .filter((s) => s.session_date.slice(0, 10) === today)
        .reduce((sum, s) => sum + s.duration_minutes, 0),
    [studySessions, today]
  );
  const dailyStudyTarget = useMemo(
    () => Math.max(30, Math.round(dailyGoalHours * 60)),
    [dailyGoalHours]
  );
  const completedMissionsCount = missions.filter(
    (m) => m.completedSessions >= m.targetSessions
  ).length;
  const missionsStudyPct =
    missions.length > 0
      ? Math.min(100, Math.round((completedMissionsCount / missions.length) * 100))
      : 0;
  const hoursStudyPct = Math.min(
    100,
    Math.round((todayStudyMinutes / dailyStudyTarget) * 100)
  );
  const dailyStudyPct =
    rewardMode === "missions" ? missionsStudyPct : hoursStudyPct;

  const dailyTop3 = useMemo(
    () => tasks.filter((t) => !t.is_weekly_goal).slice(0, MAX_DAILY_TOP_3),
    [tasks]
  );
  const dailyDone = dailyTop3.filter((t) => t.status === "done").length;

  const visibleRoutines = useMemo(
    () => routines.slice(0, MAX_DAILY_ROUTINES),
    [routines]
  );

  const doneTodayRoutineIds = useMemo(
    () =>
      new Set(
        routineLogs
          .filter((l) => l.log_date.slice(0, 10) === today && l.completed)
          .map((l) => l.routine_id)
      ),
    [routineLogs, today]
  );

  const doneRoutinesCount = visibleRoutines.filter((r) =>
    doneTodayRoutineIds.has(r.id)
  ).length;
  const routinePct =
    visibleRoutines.length > 0
      ? Math.round((doneRoutinesCount / visibleRoutines.length) * 100)
      : 0;

  const completedBlocksCount = timeBlocks.filter((b) => b.completed).length;

  const top3Pct =
    dailyTop3.length > 0 ? Math.round((dailyDone / dailyTop3.length) * 100) : 0;
  const dailyFocusScore = Math.round(
    (top3Pct + routinePct + dailyStudyPct) / 3
  );

  const ringRadius = 20;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference -
    (Math.min(100, dailyFocusScore) / 100) * ringCircumference;

  const studyRingRadius = 20;
  const studyRingCirc = 2 * Math.PI * studyRingRadius;
  const studyRingOffset =
    studyRingCirc - (Math.min(100, dailyStudyPct) / 100) * studyRingCirc;

  const budgetUsedPct =
    cycleReport.budgetBase > 0
      ? Math.min(
          100,
          Math.round((cycleReport.totalExpense / cycleReport.budgetBase) * 100)
        )
      : 0;
  const budgetLeftPct = Math.max(0, 100 - budgetUsedPct);
  const top3Slots = Math.max(MAX_DAILY_TOP_3, dailyTop3.length);
  const routineSlots = Math.max(MAX_DAILY_ROUTINES, visibleRoutines.length);

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-20 rounded-[28px] bg-white/10" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 h-64 rounded-[34px] bg-white/10" />
          <div className="lg:col-span-7 h-64 rounded-[34px] bg-white/10" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-36 rounded-[30px] bg-white/10" />
          <div className="h-36 rounded-[30px] bg-white/10" />
          <div className="h-36 rounded-[30px] bg-white/10" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Open Editorial Greeting Masthead — Zero Heavy Outer Box */}
      <header className="flex items-center justify-between gap-3 pb-4 border-b border-amber-200/15">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={() => navigateTab("settings")}
            title="Buka Profil & Pengaturan"
            className="rounded-full shrink-0 transition-transform active:scale-[0.95] ring-2 ring-amber-300/25 hover:ring-amber-300/65"
          >
            <UserAvatar
              src={userAvatar}
              name={username}
              size="lg"
              shape="circle"
            />
          </button>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300/90 truncate tabular-nums">
              {formatLongDateID()} • {activeDay.clockLabel}
            </p>
            <h1 className="font-display text-xl sm:text-[28px] font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/85 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] leading-tight truncate mt-0.5">
              {getGreetingID()}
            </h1>
            <p className="text-xs sm:text-[14px] text-amber-100/80 truncate">
              Hai {username}! Siap Produktif?
            </p>
          </div>
        </div>

        {/* Right: Privacy Eye Orb + Daily Focus Score Ring */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleHideBalances}
            title={
              hideBalances
                ? "Tampilkan nominal saldo"
                : "Sembunyikan nominal saldo (Mode Privasi)"
            }
            aria-label={hideBalances ? "Tampilkan saldo" : "Sembunyikan saldo"}
            className={`h-10 w-10 rounded-full border flex items-center justify-center transition-all active:scale-[0.94] ${
              hideBalances
                ? "bg-amber-500/20 border-amber-300/50 text-amber-200"
                : "bg-black/45 hover:bg-black/60 border-white/15 text-stone-200"
            }`}
          >
            {hideBalances ? (
              <EyeOff className="h-4 w-4 text-[#F59E0B]" />
            ) : (
              <Eye className="h-4 w-4 text-[#F59E0B]" />
            )}
          </button>

          <div
            title={`Skor Fokus Hari Ini: ${dailyFocusScore}% (Prioritas ${top3Pct}% • Rutinitas ${routinePct}% • Belajar ${dailyStudyPct}%)`}
            className="relative h-12 w-12 shrink-0 flex items-center justify-center rounded-full bg-black/45 border border-amber-300/25"
          >
            <svg className="h-12 w-12 -rotate-90" viewBox="0 0 48 48">
              <defs>
                <linearGradient
                  id="focusRingGrad"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#FDE68A" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </linearGradient>
              </defs>
              <circle
                cx="24"
                cy="24"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.10)"
                strokeWidth="3.5"
              />
              <circle
                cx="24"
                cy="24"
                r={ringRadius}
                fill="none"
                stroke="url(#focusRingGrad)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <span className="absolute text-[11px] font-extrabold text-amber-100 tabular-nums">
              {dailyFocusScore}%
            </span>
          </div>
        </div>
      </header>

      {/* #1 MOST-USED AT THE VERY TOP: Pengeluaran Cepat + Prioritas & Rutinitas Hari Ini */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left (Top on Mobile): Pengeluaran Cepat */}
        <div className="lg:col-span-5">
          <QuickExpenseCard />
        </div>

        {/* Right: Prioritas Utama + Rutinitas Harian (Clean Split Pod) */}
        <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {/* Prioritas Utama Hari Ini */}
          <section className="night-glass-card rounded-[32px] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300/85">
                    Top 3 Focus
                  </p>
                  <h2 className="font-display text-lg font-bold text-amber-50 leading-snug">
                    Prioritas Hari Ini
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTab("planner")}
                  className="rounded-full bg-white/[0.06] hover:bg-amber-500/20 border border-white/10 px-2.5 py-1 text-[11.5px] font-semibold text-amber-200 inline-flex items-center gap-1 transition-colors shrink-0"
                >
                  Planner <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              {dailyTop3.length === 0 ? (
                <div className="rounded-[22px] border border-dashed border-white/12 bg-black/25 px-4 py-7 text-center space-y-1">
                  <p className="text-xs font-semibold text-stone-200">
                    Belum ada prioritas
                  </p>
                  <p className="text-[12px] text-stone-400">
                    Isi 3 fokus utama di tab Planner.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {dailyTop3.map((task, idx) => {
                    const done = task.status === "done";
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        className={`w-full rounded-full border pl-2.5 pr-3.5 py-2 flex items-center gap-2.5 text-left transition-all active:scale-[0.98] ${
                          done
                            ? "bg-emerald-500/12 border-emerald-400/30"
                            : "bg-white/[0.04] border-white/[0.08] hover:border-amber-300/35"
                        }`}
                      >
                        <span
                          className={`h-6 w-6 rounded-full flex items-center justify-center text-[11.5px] font-bold shrink-0 tabular-nums ${
                            done
                              ? "bg-emerald-400/25 text-emerald-300"
                              : "bg-amber-500/20 text-amber-200"
                          }`}
                        >
                          {done ? (
                            <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                          ) : (
                            idx + 1
                          )}
                        </span>
                        <span
                          className={`text-xs font-medium truncate flex-1 ${
                            done
                              ? "line-through text-stone-500"
                              : "text-amber-50"
                          }`}
                        >
                          {task.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-2.5 border-t border-white/[0.08] flex items-center justify-between text-[12px] text-stone-400 tabular-nums">
              <span>Progres prioritas</span>
              <span className="font-bold text-amber-200">
                {dailyDone}/{dailyTop3.length || MAX_DAILY_TOP_3} selesai
              </span>
            </div>
          </section>

          {/* Rutinitas Harian */}
          <section className="night-glass-card rounded-[32px] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300/85">
                    Daily Rituals
                  </p>
                  <h2 className="font-display text-lg font-bold text-amber-50 leading-snug">
                    Rutinitas Harian
                  </h2>
                </div>
                <span className="rounded-full bg-amber-500/15 border border-amber-400/35 px-2.5 py-0.5 text-[11.5px] font-bold text-amber-200 tabular-nums shrink-0">
                  {doneRoutinesCount}/{visibleRoutines.length}
                </span>
              </div>

              {visibleRoutines.length === 0 ? (
                <div className="rounded-[22px] border border-dashed border-white/12 bg-black/25 px-4 py-7 text-center space-y-1">
                  <p className="text-xs font-semibold text-stone-200">
                    Belum ada rutinitas
                  </p>
                  <p className="text-[12px] text-stone-400">
                    Atur hingga 5 kebiasaan di Planner.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleRoutines.map((rt) => {
                    const checked = doneTodayRoutineIds.has(rt.id);
                    return (
                      <button
                        key={rt.id}
                        type="button"
                        onClick={() => toggleRoutineToday(rt.id, today)}
                        className={`w-full rounded-full px-3.5 py-2 text-xs font-medium flex items-center justify-between gap-2 border transition-all active:scale-[0.98] text-left ${
                          checked
                            ? "bg-emerald-500/12 border-emerald-400/30 text-emerald-100"
                            : "bg-white/[0.04] border-white/[0.08] text-stone-200 hover:border-amber-300/35"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {checked ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle className="h-4 w-4 text-stone-500 shrink-0" />
                          )}
                          <span
                            className={`truncate ${
                              checked
                                ? "line-through text-stone-500"
                                : "text-amber-50"
                            }`}
                          >
                            {rt.title}
                          </span>
                        </span>
                        <span className="text-[11px] font-semibold text-stone-400 shrink-0">
                          {rt.time_slot}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-2.5 border-t border-white/[0.08] space-y-1.5">
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-300 to-[#F59E0B] transition-all duration-500"
                  style={{ width: `${routinePct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[12px] text-stone-400 tabular-nums">
                <span>Konsistensi</span>
                <span className="font-bold text-amber-200">{routinePct}%</span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* #2 Three Sculptural Instrument Summaries — Perfectly Proportioned Typography */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Sisa Anggaran */}
        <button
          type="button"
          onClick={() => navigateTab("finance")}
          className="relative overflow-hidden night-glass-card hover:border-amber-300/45 transition-all active:scale-[0.99] rounded-[30px] p-5 text-left flex flex-col justify-between gap-3.5 group"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="font-display text-lg font-bold text-amber-50">
              Sisa Anggaran
            </span>
            <span className="h-8 w-8 rounded-full bg-amber-500/15 border border-amber-400/35 text-[#F59E0B] flex items-center justify-center shrink-0">
              <Wallet className="h-4 w-4" />
            </span>
          </div>

          <div className="space-y-2.5 w-full">
            <p
              className={`font-display text-2xl sm:text-[28px] font-extrabold tabular-nums tracking-tight leading-none truncate ${
                cycleReport.remainingBalance >= 0
                  ? "bg-gradient-to-b from-white via-amber-50 to-amber-200/85 bg-clip-text text-transparent"
                  : "text-rose-400"
              }`}
            >
              {formatMoney(cycleReport.remainingBalance, hideBalances)}
            </p>

            <div className="space-y-1.5">
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden flex gap-0.5">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    budgetUsedPct >= 90 ? "bg-rose-500" : "bg-[#F59E0B]"
                  }`}
                  style={{ width: `${budgetUsedPct}%` }}
                />
                <div
                  className="h-full rounded-full bg-emerald-400/50 transition-all duration-500"
                  style={{ width: `${budgetLeftPct}%` }}
                />
              </div>
              <p className="text-[12px] text-stone-300 tabular-nums flex items-center justify-between gap-2">
                <span className="truncate">
                  Terpakai{" "}
                  <strong className="text-amber-200">
                    {formatMoney(cycleReport.totalExpense, hideBalances)}
                  </strong>
                </span>
                <span className="text-stone-400 shrink-0">
                  {activeCycle.label}
                </span>
              </p>
            </div>
          </div>
        </button>

        {/* 2. Belajar Hari Ini */}
        <button
          type="button"
          onClick={() => navigateTab("study")}
          className="relative overflow-hidden night-glass-card hover:border-amber-300/45 transition-all active:scale-[0.99] rounded-[30px] p-5 text-left flex flex-col justify-between gap-3.5 group"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="font-display text-lg font-bold text-amber-50">
              Belajar Hari Ini
            </span>
            <span className="h-8 w-8 rounded-full bg-amber-500/15 border border-amber-400/35 text-[#F59E0B] flex items-center justify-center shrink-0">
              <Flame className="h-4 w-4" />
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 w-full">
            <div className="space-y-1.5 min-w-0">
              <p className="font-display text-2xl sm:text-[28px] font-extrabold bg-gradient-to-b from-white via-amber-50 to-amber-200/85 bg-clip-text text-transparent tabular-nums tracking-tight leading-none">
                {formatDuration(todayStudyMinutes)}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 text-[12px] tabular-nums">
                <span className="rounded-full bg-amber-500/15 border border-amber-400/30 px-2.5 py-0.5 font-semibold text-amber-200">
                  {streak.currentStreak}h streak
                </span>
                <span className="text-stone-400">
                  {rewardMode === "missions"
                    ? `${completedMissionsCount}/${missions.length} misi`
                    : `Target ${formatDuration(dailyStudyTarget)}`}
                </span>
              </div>
            </div>

            <div className="relative h-14 w-14 shrink-0 flex items-center justify-center">
              <svg className="h-14 w-14 -rotate-90" viewBox="0 0 48 48">
                <circle
                  cx="24"
                  cy="24"
                  r={studyRingRadius}
                  fill="rgba(0,0,0,0.35)"
                  stroke="rgba(255,255,255,0.10)"
                  strokeWidth="3.5"
                />
                <circle
                  cx="24"
                  cy="24"
                  r={studyRingRadius}
                  fill="none"
                  stroke={dailyStudyPct >= 100 ? "#34D399" : "#F59E0B"}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={studyRingCirc}
                  strokeDashoffset={studyRingOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <span className="absolute text-[11.5px] font-extrabold text-amber-100 tabular-nums">
                {dailyStudyPct}%
              </span>
            </div>
          </div>
        </button>

        {/* 3. Jadwal Hari Ini */}
        <button
          type="button"
          onClick={() => navigateTab("planner")}
          className="relative overflow-hidden night-glass-card hover:border-amber-300/45 transition-all active:scale-[0.99] rounded-[30px] p-5 text-left flex flex-col justify-between gap-3.5 group"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="font-display text-lg font-bold text-amber-50">
              Jadwal Hari Ini
            </span>
            <span className="h-8 w-8 rounded-full bg-amber-500/15 border border-amber-400/35 text-[#F59E0B] flex items-center justify-center shrink-0">
              <CalendarCheck2 className="h-4 w-4" />
            </span>
          </div>

          <div className="space-y-2.5 w-full">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-display text-2xl sm:text-[28px] font-extrabold bg-gradient-to-b from-white via-amber-50 to-amber-200/85 bg-clip-text text-transparent tabular-nums tracking-tight leading-none">
                {dailyDone}/{dailyTop3.length || MAX_DAILY_TOP_3}
              </p>
              <span className="text-[12px] text-stone-300 tabular-nums">
                Blok {completedBlocksCount}/{timeBlocks.length}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-stone-400">Prioritas</span>
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: top3Slots }, (_, idx) => (
                    <span
                      key={`p-${idx}`}
                      className={`h-1.5 w-6 rounded-full transition-all ${
                        idx < dailyDone
                          ? "bg-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.7)]"
                          : "bg-white/12"
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-stone-400">Rutinitas</span>
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: routineSlots }, (_, idx) => (
                    <span
                      key={`r-${idx}`}
                      className={`h-2 w-2 rounded-full transition-all ${
                        idx < doneRoutinesCount
                          ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]"
                          : "bg-white/12"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* #3 Catatan Cepat / Brain Dump */}
      <QuickNotesCard />
    </div>
  );
}
