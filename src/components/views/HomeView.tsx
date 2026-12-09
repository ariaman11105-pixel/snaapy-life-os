"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Flame,
  Wallet,
  CheckCircle2,
  Circle,
  ArrowRight,
  CalendarCheck2,
  Repeat,
  Clock,
  Eye,
  EyeOff,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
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
  const [timeBlocks, setTimeBlocks] = useState<TimeBlockItem[]>([]);
  const [dailyGoalHours, setDailyGoalHours] = useState<number>(2);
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
      } catch {
        // Abaikan
      }
    };
    syncLocal();
    window.addEventListener("snaapy:extras-restored", syncLocal);
    window.addEventListener(DAILY_GOAL_UPDATED_EVENT, syncLocal);
    return () => {
      window.removeEventListener("snaapy:extras-restored", syncLocal);
      window.removeEventListener(DAILY_GOAL_UPDATED_EVENT, syncLocal);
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
  const dailyStudyPct = Math.min(
    100,
    Math.round((todayStudyMinutes / dailyStudyTarget) * 100)
  );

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
  const dailyFocusScore = Math.round((top3Pct + routinePct + dailyStudyPct) / 3);
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (Math.min(100, dailyFocusScore) / 100) * ringCircumference;

  const studyRingRadius = 21;
  const studyRingCirc = 2 * Math.PI * studyRingRadius;
  const studyRingOffset =
    studyRingCirc - (Math.min(100, dailyStudyPct) / 100) * studyRingCirc;

  const budgetUsedPct =
    cycleReport.budgetBase > 0
      ? Math.min(100, Math.round((cycleReport.totalExpense / cycleReport.budgetBase) * 100))
      : 0;
  const budgetLeftPct = Math.max(0, 100 - budgetUsedPct);
  const top3Slots = Math.max(MAX_DAILY_TOP_3, dailyTop3.length);
  const routineSlots = Math.max(MAX_DAILY_ROUTINES, visibleRoutines.length);

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-24 rounded-2xl bg-white/10" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="h-36 rounded-2xl bg-white/10" />
          <div className="h-36 rounded-2xl bg-white/10" />
          <div className="h-36 rounded-2xl bg-white/10" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="h-72 rounded-2xl bg-white/10" />
          <div className="h-72 rounded-2xl bg-white/10" />
          <div className="h-72 rounded-2xl bg-white/10" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Executive Overview Header */}
      <div className="hero-header-glass rounded-[28px] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={() => navigateTab("settings")}
            title="Buka Profil & Pengaturan"
            className="rounded-full shrink-0 transition-transform duration-150 active:scale-[0.95] hover:ring-2 hover:ring-amber-400/50"
          >
            <UserAvatar
              src={userAvatar}
              name={username}
              size="lg"
              shape="circle"
            />
          </button>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#F59E0B] uppercase tracking-widest tabular-nums">
              {formatLongDateID()} • Overview
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent pb-0.5 mt-0.5 truncate">
              {getGreetingID()}
            </h1>
            <p className="text-xs text-stone-300/85 mt-0.5">
              Hai {username}! Siap Produktif?
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <span className="rounded-xl bg-black/35 border border-t-amber-200/20 border-x-white/10 border-b-white/5 px-3 py-2 text-xs font-semibold text-amber-100 flex items-center gap-1.5 tabular-nums">
            <Clock className="h-3.5 w-3.5 text-[#F59E0B]" />
            {activeDay.clockLabel}
          </span>

          <button
            type="button"
            onClick={toggleHideBalances}
            title={
              hideBalances
                ? "Tampilkan nominal saldo"
                : "Sembunyikan nominal saldo (Mode Privasi)"
            }
            aria-label={
              hideBalances ? "Tampilkan saldo" : "Sembunyikan saldo"
            }
            className={`rounded-xl border px-3 py-2 text-xs font-semibold flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97] ${
              hideBalances
                ? "bg-amber-500/20 border-amber-400/45 text-amber-200"
                : "bg-black/35 border-t-amber-200/20 border-x-white/10 border-b-white/5 text-stone-300 hover:text-amber-100 hover:border-amber-400/30"
            }`}
          >
            {hideBalances ? (
              <EyeOff className="h-3.5 w-3.5 text-[#F59E0B]" />
            ) : (
              <Eye className="h-3.5 w-3.5 text-stone-400" />
            )}
            <span className="hidden sm:inline">
              {hideBalances ? "Saldo Tersembunyi" : "Privasi"}
            </span>
          </button>

          {/* Daily Focus Ring — Mini SVG Progress Visual */}
          <div
            title={`Skor Fokus Hari Ini: ${dailyFocusScore}% (Prioritas ${top3Pct}% • Rutinitas ${routinePct}% • Belajar ${dailyStudyPct}%)`}
            className="rounded-xl bg-black/35 border border-t-amber-200/20 border-x-white/10 border-b-white/5 px-3 py-1.5 flex items-center gap-2.5"
          >
            <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
              <svg className="h-12 w-12 -rotate-90" viewBox="0 0 44 44">
                <defs>
                  <linearGradient id="focusRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FDE68A" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>
                </defs>
                <circle
                  cx="22"
                  cy="22"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.10)"
                  strokeWidth="3.5"
                />
                <circle
                  cx="22"
                  cy="22"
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
              <span className="absolute text-[11px] font-bold text-amber-100 tabular-nums">
                {dailyFocusScore}%
              </span>
            </div>
            <div className="leading-tight hidden sm:block">
              <p className="text-[13px] uppercase tracking-wider font-semibold text-amber-200">
                Fokus Harian
              </p>
              <p className="text-[13px] text-stone-300 tabular-nums mt-0.5">
                Top 3 • Rutin • Belajar
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Top 3 Summary Cards — 3 Distinct Sculptural Visual Instruments */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* 1. Sisa Anggaran — Luxury Metal-Card Silhouette with Corner Glow & Ratio Bar */}
        <button
          type="button"
          onClick={() => navigateTab("finance")}
          className="relative overflow-hidden night-glass-card backdrop-blur-md border-t-amber-200/30 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_14px_36px_-10px_rgba(0,0,0,0.7)] hover:border-amber-400/40 transition-all duration-200 active:scale-[0.99] rounded-[28px] p-6 text-left flex flex-col justify-between gap-4 group"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 h-32 w-32 rounded-full bg-[#F59E0B]/15 blur-2xl group-hover:bg-[#F59E0B]/25 transition-colors duration-300"
          />
          <div className="relative z-10 flex items-center justify-between gap-2 w-full">
            <span className="font-display text-base font-bold text-amber-50">
              Sisa Anggaran
            </span>
            <span className="h-8 w-8 rounded-full bg-amber-500/15 border border-amber-500/35 text-[#F59E0B] flex items-center justify-center shrink-0 group-hover:bg-[#F59E0B]/25 transition-colors duration-200">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <div className="relative z-10 space-y-2.5 w-full">
            <p
              className={`text-2xl sm:text-3xl font-bold tabular-nums tracking-tight ${
                cycleReport.remainingBalance >= 0
                  ? "bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent"
                  : "text-rose-400"
              }`}
            >
              {formatMoney(cycleReport.remainingBalance, hideBalances)}
            </p>
            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden flex gap-0.5">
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
              <p className="text-xs text-stone-300 tabular-nums flex items-center justify-between gap-2">
                <span className="truncate">
                  Terpakai{" "}
                  <span className="text-amber-300 font-semibold">
                    {formatMoney(cycleReport.totalExpense, hideBalances)}
                  </span>
                </span>
                <span className="text-stone-300/90 shrink-0">
                  {activeCycle.label}
                </span>
              </p>
            </div>
          </div>
        </button>

        {/* 2. Belajar Hari Ini — Circular Ring Gauge Echoing Pomodoro Dial */}
        <button
          type="button"
          onClick={() => navigateTab("study")}
          className="relative overflow-hidden night-glass-card backdrop-blur-md border-t-amber-200/30 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_14px_36px_-10px_rgba(0,0,0,0.7)] hover:border-amber-400/40 transition-all duration-200 active:scale-[0.99] rounded-[28px] p-6 text-left flex flex-col justify-between gap-4 group"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="font-display text-base font-bold text-amber-50">
              Belajar Hari Ini
            </span>
            <span className="h-8 w-8 rounded-full bg-amber-500/15 border border-amber-500/35 text-[#F59E0B] flex items-center justify-center shrink-0 group-hover:bg-[#F59E0B]/25 transition-colors duration-200">
              <Flame className="h-4 w-4" />
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 w-full">
            <div className="space-y-1.5 min-w-0">
              <p className="text-2xl sm:text-3xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent tabular-nums tracking-tight">
                {formatDuration(todayStudyMinutes)}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 text-[13px] tabular-nums">
                <span className="rounded-full bg-amber-500/15 border border-amber-400/30 px-2 py-0.5 font-semibold text-amber-200">
                  {streak.currentStreak} hari streak
                </span>
                <span className="text-stone-300">
                  Target {formatDuration(dailyStudyTarget)}
                </span>
              </div>
            </div>

            {/* Mini Circular Study Ring */}
            <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
              <svg className="h-16 w-16 -rotate-90" viewBox="0 0 52 52">
                <defs>
                  <linearGradient id="studyMiniGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FEF3C7" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>
                </defs>
                <circle
                  cx="26"
                  cy="26"
                  r={studyRingRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.10)"
                  strokeWidth="4"
                />
                <circle
                  cx="26"
                  cy="26"
                  r={studyRingRadius}
                  fill="none"
                  stroke="url(#studyMiniGrad)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={studyRingCirc}
                  strokeDashoffset={studyRingOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <span className="absolute text-[13px] font-bold text-amber-100 tabular-nums">
                {dailyStudyPct}%
              </span>
            </div>
          </div>
        </button>

        {/* 3. Jadwal Hari Ini — Glowing Dot-Matrix / Capsule Pip Rhythm */}
        <button
          type="button"
          onClick={() => navigateTab("planner")}
          className="relative overflow-hidden night-glass-card backdrop-blur-md border-t-amber-200/30 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_14px_36px_-10px_rgba(0,0,0,0.7)] hover:border-amber-400/40 transition-all duration-200 active:scale-[0.99] rounded-[28px] p-6 text-left flex flex-col justify-between gap-4 group"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="font-display text-base font-bold text-amber-50">
              Jadwal Hari Ini
            </span>
            <span className="h-8 w-8 rounded-full bg-amber-500/15 border border-amber-500/35 text-[#F59E0B] flex items-center justify-center shrink-0 group-hover:bg-[#F59E0B]/25 transition-colors duration-200">
              <CalendarCheck2 className="h-4 w-4" />
            </span>
          </div>

          <div className="space-y-3 w-full">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-2xl sm:text-3xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent tabular-nums tracking-tight">
                {dailyDone}/{dailyTop3.length || MAX_DAILY_TOP_3}
              </p>
              <span className="text-xs text-stone-300 tabular-nums">
                Blok {completedBlocksCount}/{timeBlocks.length}
              </span>
            </div>

            {/* Tactile Glowing Pips for Top 3 & Routines */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-stone-300">
                  Prioritas
                </span>
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: top3Slots }, (_, idx) => {
                    const filled = idx < dailyDone;
                    return (
                      <span
                        key={`p-${idx}`}
                        className={`h-2 w-6 rounded-full transition-all duration-300 ${
                          filled
                            ? "bg-[#F59E0B] shadow-[0_0_10px_rgba(245,158,11,0.75)]"
                            : "bg-white/12"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-stone-300">
                  Rutinitas
                </span>
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: routineSlots }, (_, idx) => {
                    const filled = idx < doneRoutinesCount;
                    return (
                      <span
                        key={`r-${idx}`}
                        className={`h-2.5 w-2.5 rounded-full transition-all duration-300 ${
                          filled
                            ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]"
                            : "bg-white/12"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* Bottom 3-Column Proportional Grid: Prioritas Utama Hari Ini, Rutinitas Harian, Pengeluaran Cepat */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Column 1: Prioritas Utama Hari Ini */}
        <section className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
                <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
                  <CalendarCheck2 className="h-4 w-4" />
                </span>
                Prioritas Utama Hari Ini
              </h2>
              <button
                type="button"
                onClick={() => navigateTab("planner")}
                className="text-xs font-semibold text-[#F59E0B] hover:text-amber-300 flex items-center gap-1 shrink-0 transition-all duration-150 active:scale-[0.97]"
              >
                Planner <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {dailyTop3.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 px-4 py-7 flex flex-col items-center justify-center text-center gap-2">
                <span className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-stone-500">
                  <CalendarCheck2 className="h-5 w-5" strokeWidth={1.5} />
                </span>
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-stone-300">
                    Belum ada tugas prioritas
                  </p>
                  <p className="text-[13px] text-stone-400 max-w-[220px] leading-relaxed">
                    Tambahkan maksimal 3 fokus utama hari ini melalui tab Planner.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {dailyTop3.map((task, idx) => {
                  const done = task.status === "done";
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => toggleTask(task.id)}
                      className="w-full rounded-xl bg-white/[0.04] hover:bg-amber-500/10 border border-white/10 hover:border-amber-400/30 px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left transition-all duration-200 active:scale-[0.98]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="h-5 w-5 rounded-full bg-amber-500/20 border border-amber-400/40 text-[#F59E0B] text-[12px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-[#F59E0B] shrink-0" />
                        ) : (
                          <Circle className="h-4 w-4 text-stone-500 shrink-0" />
                        )}
                        <span
                          className={`text-xs sm:text-sm truncate ${
                            done ? "line-through text-stone-500" : "text-stone-100"
                          }`}
                        >
                          {task.title}
                        </span>
                      </div>
                      <span
                        className={`text-[12px] font-semibold px-2 py-0.5 rounded-lg shrink-0 ${
                          task.priority === "high"
                            ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                            : task.priority === "medium"
                              ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                              : "bg-white/10 text-stone-300 border border-white/15"
                        }`}
                      >
                        {task.priority === "high"
                          ? "Tinggi"
                          : task.priority === "medium"
                            ? "Sedang"
                            : "Rendah"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[13px] text-stone-400">
            <span>Progres prioritas</span>
            <span className="font-semibold text-amber-300 tabular-nums">
              {dailyDone} dari {dailyTop3.length || MAX_DAILY_TOP_3} selesai
            </span>
          </div>
        </section>

        {/* Column 2: Rutinitas Harian */}
        <section className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
                <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
                  <Repeat className="h-4 w-4" />
                </span>
                Rutinitas Harian
              </h2>
              <span className="text-xs font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/30 rounded-xl px-2.5 py-0.5 tabular-nums">
                {doneRoutinesCount}/{visibleRoutines.length}
              </span>
            </div>

            {visibleRoutines.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 px-4 py-7 flex flex-col items-center justify-center text-center gap-2">
                <span className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-stone-500">
                  <Repeat className="h-5 w-5" strokeWidth={1.5} />
                </span>
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-stone-300">
                    Belum ada rutinitas harian
                  </p>
                  <p className="text-[13px] text-stone-400 max-w-[220px] leading-relaxed">
                    Susun hingga 5 kebiasaan inti harianmu di tab Planner.
                  </p>
                </div>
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
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2.5 border transition-all duration-200 active:scale-[0.98] text-left ${
                        checked
                          ? "bg-amber-500/15 border-[#F59E0B]/50 text-amber-100"
                          : "bg-white/[0.04] border-white/10 text-stone-200 hover:border-amber-400/30 hover:bg-white/[0.07]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {checked ? (
                          <CheckCircle2 className="h-4 w-4 text-[#F59E0B] shrink-0" />
                        ) : (
                          <Circle className="h-4 w-4 text-stone-500 shrink-0" />
                        )}
                        <span className={`truncate ${checked ? "text-amber-100" : "text-stone-200"}`}>
                          {rt.title}
                        </span>
                      </span>
                      <span className="text-[12px] font-semibold text-stone-400 shrink-0">
                        {checked ? "Selesai" : "Belum"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#F59E0B] transition-all duration-500"
                style={{ width: `${routinePct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[13px] text-stone-400">
              <span>Konsistensi hari ini</span>
              <span className="font-semibold text-amber-300 tabular-nums">
                {routinePct}%
              </span>
            </div>
          </div>
        </section>

        {/* Column 3: Pengeluaran Cepat */}
        <QuickExpenseCard />
      </div>

      {/* Catatan Cepat / Brain Dump */}
      <QuickNotesCard />
    </div>
  );
}
