"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Circle,
  Coins,
  Eye,
  EyeOff,
  Flame,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { usePomodoro } from "@/lib/store/PomodoroProvider";
import {
  computeCycleFinanceReport,
  computeStudentDailyInsights,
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
import { EveningWrapUpCard } from "@/components/home/EveningWrapUpCard";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { ZEN_CELEBRATE_EVENT } from "@/components/ui/ZenCelebrationOverlay";
import { hapticTap } from "@/lib/haptics";

const TOP3_PRIORITY_ORDER: Record<"high" | "medium" | "low", number> = {
  high: 0,
  medium: 1,
  low: 2,
};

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
  const { missions, clearCompletedMissions } = usePomodoro();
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
  const dailyInsights = useMemo(
    () =>
      computeStudentDailyInsights(
        cycleReport,
        transactions,
        financeCategories,
        today
      ),
    [cycleReport, transactions, financeCategories, today]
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
    () =>
      tasks
        .filter((t) => !t.is_weekly_goal)
        .sort((a, b) => {
          if (a.status !== b.status) return a.status === "done" ? 1 : -1;
          return (
            TOP3_PRIORITY_ORDER[a.priority] - TOP3_PRIORITY_ORDER[b.priority]
          );
        })
        .slice(0, MAX_DAILY_TOP_3),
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

  const budgetUsedPct =
    cycleReport.budgetBase > 0
      ? Math.min(
          100,
          Math.round((cycleReport.totalExpense / cycleReport.budgetBase) * 100)
        )
      : 0;
  const budgetLeftPct = Math.max(0, 100 - budgetUsedPct);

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

      {/* Evening Wrap-Up Ritual (Auto-opens 20:00–03:59, compact 1-line pill during day) */}
      <EveningWrapUpCard
        todayISO={today}
        currentHour={now.getHours()}
        username={username}
        hideBalances={hideBalances}
        completedMissionsCount={completedMissionsCount}
        totalMissionsCount={missions.length}
        todayStudyMinutes={todayStudyMinutes}
        spentToday={dailyInsights.spentToday}
        dailySafeLimit={dailyInsights.dailySafeLimit}
        dailyDone={dailyDone}
        dailyTop3Total={dailyTop3.length || MAX_DAILY_TOP_3}
        doneRoutinesCount={doneRoutinesCount}
        visibleRoutinesTotal={visibleRoutines.length || MAX_DAILY_ROUTINES}
        dailyFocusScore={dailyFocusScore}
        onClearCompletedMissions={clearCompletedMissions}
        onOpenPlanner={() => navigateTab("planner")}
        onOpenStudy={() => navigateTab("study")}
      />

      {/* #1 MOST-USED AT THE VERY TOP: Tactile Zen Wallet + Open-Air Floating Prioritas & Rutinitas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left (Top on Mobile): Dompet Zen Pengeluaran Cepat (Hero Physical Object) */}
        <div className="lg:col-span-4">
          <QuickExpenseCard />
        </div>

        {/* Middle & Right on Laptop: Box-Free Open-Air Prioritas & Rutinitas */}
        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Prioritas Utama Hari Ini — Box-Free Floating Pills */}
          <section className="space-y-3.5 lg:border-l lg:border-white/10 lg:pl-5">
            <div className="flex items-end justify-between gap-2 px-1">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
                  Fokus Inti • {dailyDone}/{dailyTop3.length || MAX_DAILY_TOP_3}
                </p>
                <h2 className="font-display text-lg font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] leading-snug mt-0.5">
                  Prioritas Hari Ini
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigateTab("planner")}
                className="rounded-full bg-black/45 hover:bg-amber-500/20 border border-white/15 px-3 py-1 text-[11.5px] font-semibold text-amber-200 inline-flex items-center gap-1 transition-colors shrink-0"
              >
                Planner <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            {dailyTop3.length === 0 ? (
              <div className="rounded-full border border-dashed border-amber-200/25 bg-black/28 px-4 py-3 text-center">
                <p className="text-xs text-stone-200/85">
                  Belum ada prioritas — isi 3 fokus utama di Planner.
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
                      onClick={() => {
                        if (
                          !done &&
                          dailyTop3.length > 0 &&
                          dailyDone + 1 >= dailyTop3.length
                        ) {
                          window.dispatchEvent(new Event(ZEN_CELEBRATE_EVENT));
                        }
                        hapticTap();
                        void toggleTask(task.id);
                      }}
                      className={`w-full rounded-full border pl-2.5 pr-4 py-2.5 flex items-center gap-2.5 text-left transition-all active:scale-[0.98] ${
                        done
                          ? "bg-emerald-500/18 border-emerald-300/40"
                          : "bg-black/40 border-white/15 hover:border-amber-300/45 shadow-[0_8px_22px_-12px_rgba(0,0,0,0.75)]"
                      }`}
                    >
                      <span
                        className={`h-6 w-6 rounded-full flex items-center justify-center text-[11.5px] font-bold shrink-0 tabular-nums ${
                          done
                            ? "bg-emerald-400/25 text-emerald-300"
                            : "bg-amber-500/25 text-amber-200"
                        }`}
                      >
                        {done ? (
                          <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                        ) : (
                          idx + 1
                        )}
                      </span>
                      <span
                        className={`text-xs font-semibold truncate flex-1 ${
                          done ? "line-through text-stone-400" : "text-white"
                        }`}
                      >
                        {task.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Rutinitas Harian — Box-Free Floating Ritual Pills */}
          <section className="space-y-3.5 md:border-l md:border-white/10 md:pl-5">
            <div className="flex items-end justify-between gap-2 px-1">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
                  Ritual Harian • {routinePct}%
                </p>
                <h2 className="font-display text-lg font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] leading-snug mt-0.5">
                  Rutinitas Harian
                </h2>
              </div>
              <span className="rounded-full bg-black/45 border border-amber-300/35 px-2.5 py-0.5 text-[11.5px] font-bold text-amber-200 tabular-nums shrink-0">
                {doneRoutinesCount}/{visibleRoutines.length}
              </span>
            </div>

            {visibleRoutines.length === 0 ? (
              <div className="rounded-full border border-dashed border-amber-200/25 bg-black/28 px-4 py-3 text-center">
                <p className="text-xs text-stone-200/85">
                  Atur hingga 5 kebiasaan harian di Planner.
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
                      onClick={() => {
                        if (
                          !checked &&
                          visibleRoutines.length > 0 &&
                          doneRoutinesCount + 1 >= visibleRoutines.length
                        ) {
                          window.dispatchEvent(new Event(ZEN_CELEBRATE_EVENT));
                        }
                        hapticTap();
                        void toggleRoutineToday(rt.id, today);
                      }}
                      className={`w-full rounded-full px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 border transition-all active:scale-[0.98] text-left ${
                        checked
                          ? "bg-emerald-500/18 border-emerald-300/40 text-emerald-100"
                          : "bg-black/40 border-white/15 text-stone-100 hover:border-amber-300/45 shadow-[0_8px_22px_-12px_rgba(0,0,0,0.75)]"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {checked ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="h-4 w-4 text-stone-400 shrink-0" />
                        )}
                        <span
                          className={`truncate font-semibold ${
                            checked ? "line-through text-stone-400" : "text-white"
                          }`}
                        >
                          {rt.title}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-stone-300/85 shrink-0">
                        {rt.time_slot}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Slim Floating Consistency Hairline */}
            {visibleRoutines.length > 0 && (
              <div className="px-1 pt-0.5">
                <div className="h-1.5 w-full rounded-full bg-black/45 border border-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-200 via-[#F59E0B] to-emerald-400 transition-all duration-500"
                    style={{ width: `${routinePct}%` }}
                  />
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* #2 & #3 Open-Air Floating Zen Medallion Dials (Pantauan Cepat) + Catatan Cepat */}
      <div className="pt-2 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-end justify-between gap-2 px-1">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
                Ringkasan Hari Ini
              </p>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] mt-0.5">
                Pantauan Cepat
              </h2>
            </div>
            <span className="text-[11.5px] text-stone-300/85">
              Ketuk lingkaran untuk buka tab
            </span>
          </div>

          {/* 3 Box-Free Floating Zen Circular Dials — Side-by-Side on BOTH Mobile & Laptop! */}
          <div className="grid grid-cols-3 gap-2 sm:gap-4 py-1">
            {/* 1. Sisa Anggaran — Floating Budget Ring Medallion */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                navigateTab("finance");
              }}
              className="flex flex-col items-center text-center gap-2 py-2 px-1 rounded-3xl hover:bg-white/[0.04] transition-all active:scale-[0.96] group"
            >
              <div className="relative h-[74px] w-[74px] sm:h-20 sm:w-20 flex items-center justify-center">
                <svg
                  className="h-full w-full -rotate-90 drop-shadow-[0_8px_18px_rgba(0,0,0,0.65)]"
                  viewBox="0 0 60 60"
                >
                  <circle
                    cx="30"
                    cy="30"
                    r={25}
                    fill="rgba(12,8,6,0.52)"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="3.2"
                  />
                  <circle
                    cx="30"
                    cy="30"
                    r={25}
                    fill="none"
                    stroke={
                      cycleReport.remainingBalance < 0
                        ? "#F43F5E"
                        : budgetUsedPct >= 85
                          ? "#FB923C"
                          : "#F59E0B"
                    }
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 25}
                    strokeDashoffset={
                      2 * Math.PI * 25 * (1 - budgetLeftPct / 100)
                    }
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <Coins className="h-3.5 w-3.5 text-amber-300 mb-0.5" />
                  <span className="text-[11px] font-extrabold text-white tabular-nums leading-none">
                    {budgetLeftPct}%
                  </span>
                </div>
              </div>
              <div className="min-w-0 w-full space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/80">
                  Anggaran
                </p>
                <p
                  className={`text-xs sm:text-sm font-extrabold tabular-nums truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)] ${
                    cycleReport.remainingBalance >= 0
                      ? "text-white"
                      : "text-rose-400"
                  }`}
                >
                  {formatMoney(cycleReport.remainingBalance, hideBalances)}
                </p>
                <p className="text-[10.5px] text-stone-300/80 truncate tabular-nums">
                  {activeCycle.label}
                </p>
              </div>
            </button>

            {/* 2. Belajar Hari Ini — Floating Mini Chronograph Dial */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                navigateTab("study");
              }}
              className="flex flex-col items-center text-center gap-2 py-2 px-1 rounded-3xl hover:bg-white/[0.04] transition-all active:scale-[0.96] group"
            >
              <div className="relative h-[74px] w-[74px] sm:h-20 sm:w-20 flex items-center justify-center">
                <svg
                  className="h-full w-full -rotate-90 drop-shadow-[0_8px_18px_rgba(0,0,0,0.65)]"
                  viewBox="0 0 60 60"
                >
                  <circle
                    cx="30"
                    cy="30"
                    r={28}
                    fill="none"
                    stroke="rgba(253,230,138,0.22)"
                    strokeWidth="1.2"
                    strokeDasharray="1.8 4.4"
                  />
                  <circle
                    cx="30"
                    cy="30"
                    r={studyRingRadius + 3}
                    fill="rgba(12,8,6,0.52)"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="3.2"
                  />
                  <circle
                    cx="30"
                    cy="30"
                    r={studyRingRadius + 3}
                    fill="none"
                    stroke={dailyStudyPct >= 100 ? "#34D399" : "#F59E0B"}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * (studyRingRadius + 3)}
                    strokeDashoffset={
                      2 *
                      Math.PI *
                      (studyRingRadius + 3) *
                      (1 - Math.min(100, dailyStudyPct) / 100)
                    }
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <Flame className="h-3.5 w-3.5 text-[#F59E0B] mb-0.5" />
                  <span className="text-[11px] font-extrabold text-white tabular-nums leading-none">
                    {dailyStudyPct}%
                  </span>
                </div>
              </div>
              <div className="min-w-0 w-full space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/80">
                  Belajar
                </p>
                <p className="text-xs sm:text-sm font-extrabold text-white tabular-nums truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
                  {formatDuration(todayStudyMinutes)}
                </p>
                <p className="text-[10.5px] text-amber-200/90 truncate tabular-nums">
                  {rewardMode === "missions"
                    ? `${completedMissionsCount}/${missions.length} misi • ${streak.currentStreak}h`
                    : `${streak.currentStreak}h streak`}
                </p>
              </div>
            </button>

            {/* 3. Jadwal Hari Ini — Floating Planner Ring Medallion */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                navigateTab("planner");
              }}
              className="flex flex-col items-center text-center gap-2 py-2 px-1 rounded-3xl hover:bg-white/[0.04] transition-all active:scale-[0.96] group"
            >
              <div className="relative h-[74px] w-[74px] sm:h-20 sm:w-20 flex items-center justify-center">
                <svg
                  className="h-full w-full -rotate-90 drop-shadow-[0_8px_18px_rgba(0,0,0,0.65)]"
                  viewBox="0 0 60 60"
                >
                  <circle
                    cx="30"
                    cy="30"
                    r={25}
                    fill="rgba(12,8,6,0.52)"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="3.2"
                  />
                  <circle
                    cx="30"
                    cy="30"
                    r={25}
                    fill="none"
                    stroke={top3Pct >= 100 ? "#34D399" : "#F59E0B"}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 25}
                    strokeDashoffset={
                      2 * Math.PI * 25 * (1 - Math.min(100, top3Pct) / 100)
                    }
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <CalendarCheck2 className="h-3.5 w-3.5 text-amber-300 mb-0.5" />
                  <span className="text-[11px] font-extrabold text-white tabular-nums leading-none">
                    {dailyDone}/{dailyTop3.length || MAX_DAILY_TOP_3}
                  </span>
                </div>
              </div>
              <div className="min-w-0 w-full space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/80">
                  Jadwal
                </p>
                <p className="text-xs sm:text-sm font-extrabold text-white tabular-nums truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
                  Blok {completedBlocksCount}/{timeBlocks.length}
                </p>
                <p className="text-[10.5px] text-stone-300/80 truncate tabular-nums">
                  Ritual {doneRoutinesCount}/{visibleRoutines.length || MAX_DAILY_ROUTINES}
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* #3 Catatan Cepat / Brain Dump — Right Open Column on Laptop, Below on Mobile */}
        <div className="lg:col-span-5 lg:border-l lg:border-white/10 lg:pl-6">
          <QuickNotesCard />
        </div>
      </div>
    </div>
  );
}
