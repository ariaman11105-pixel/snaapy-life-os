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

      {/* #1 MOST-USED AT THE VERY TOP: Mobile 1-Col Stack | Laptop 3-Column Executive Bento Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left (Top on Mobile): Dompet Zen Pengeluaran Cepat */}
        <div className="lg:col-span-4">
          <QuickExpenseCard />
        </div>

        {/* Middle & Right on Laptop: Papan Klip Prioritas Utama + Kartu Ritual Harian Zen */}
        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {/* Prioritas Utama Hari Ini — Sleek Glass Clipboard */}
          <section className="relative flex flex-col pt-2.5 h-full">
            {/* Minimal Metallic Clipboard Clip */}
            <div
              aria-hidden="true"
              className="mx-auto -mb-3 relative z-10 h-5 w-20 rounded-full bg-gradient-to-b from-amber-200/35 via-black/85 to-black/90 border border-amber-200/45 shadow-[0_6px_14px_rgba(0,0,0,0.6)] flex items-center justify-center"
            >
              <span className="h-1.5 w-8 rounded-full bg-amber-200/45" />
            </div>

            <div className="flex-1 rounded-[30px] bg-black/42 border border-white/15 border-t-amber-200/25 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] pt-6 pb-5 px-5 flex flex-col justify-between gap-4">
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
                      Papan Prioritas
                    </p>
                    <h2 className="font-display text-lg font-bold text-white drop-shadow-[0_1px_8px_rgba(0,0,0,0.6)] leading-snug mt-0.5">
                      Prioritas Hari Ini
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTab("planner")}
                    className="rounded-full bg-black/45 hover:bg-amber-500/20 border border-white/15 px-2.5 py-1 text-[11.5px] font-semibold text-amber-200 inline-flex items-center gap-1 transition-colors shrink-0"
                  >
                    Planner <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                {dailyTop3.length === 0 ? (
                  <div className="rounded-[22px] border border-dashed border-amber-200/20 bg-black/30 px-4 py-7 text-center space-y-1">
                    <p className="text-xs font-semibold text-white">
                      Belum ada prioritas
                    </p>
                    <p className="text-[12px] text-stone-300/80">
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
                          onClick={() => {
                            if (
                              !done &&
                              dailyTop3.length > 0 &&
                              dailyDone + 1 >= dailyTop3.length
                            ) {
                              window.dispatchEvent(
                                new Event(ZEN_CELEBRATE_EVENT)
                              );
                            }
                            hapticTap();
                            void toggleTask(task.id);
                          }}
                          className={`w-full rounded-full border pl-2.5 pr-3.5 py-2 flex items-center gap-2.5 text-left transition-all active:scale-[0.98] ${
                            done
                              ? "bg-emerald-500/15 border-emerald-300/35"
                              : "bg-black/35 border-white/12 hover:border-amber-300/40"
                          }`}
                        >
                          <span
                            className={`h-6 w-6 rounded-full flex items-center justify-center text-[11.5px] font-bold shrink-0 tabular-nums ${
                              done
                                ? "bg-emerald-400/25 text-emerald-300"
                                : "bg-amber-500/22 text-amber-200"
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
                                ? "line-through text-stone-400"
                                : "text-white"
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

              <div className="pt-2.5 border-t border-amber-200/14 flex items-center justify-between text-[12px] text-stone-300/85 tabular-nums">
                <span>Progres prioritas</span>
                <span className="font-bold text-amber-200">
                  {dailyDone}/{dailyTop3.length || MAX_DAILY_TOP_3} selesai
                </span>
              </div>
            </div>
          </section>

          {/* Rutinitas Harian — Sleek Zen Ritual Journal Card */}
          <section className="relative pt-2.5 flex flex-col h-full">
            <div className="relative overflow-hidden flex-1 rounded-tl-[12px] rounded-bl-[12px] rounded-tr-[30px] rounded-br-[30px] bg-black/42 border border-white/15 border-t-amber-200/25 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-5 pl-6 flex flex-col justify-between gap-4">
              {/* Soft Amber Bookmark Spine */}
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-amber-300 via-[#F59E0B] to-emerald-400/70 shadow-[0_0_12px_rgba(245,158,11,0.5)]"
              />

              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
                      Ritual Harian
                    </p>
                    <h2 className="font-display text-lg font-bold text-white drop-shadow-[0_1px_8px_rgba(0,0,0,0.6)] leading-snug mt-0.5">
                      Rutinitas Harian
                    </h2>
                  </div>
                  <span className="rounded-full bg-black/45 border border-amber-300/35 px-2.5 py-0.5 text-[11.5px] font-bold text-amber-200 tabular-nums shrink-0">
                    {doneRoutinesCount}/{visibleRoutines.length}
                  </span>
                </div>

                {visibleRoutines.length === 0 ? (
                  <div className="rounded-[22px] border border-dashed border-amber-200/20 bg-black/30 px-4 py-7 text-center space-y-1">
                    <p className="text-xs font-semibold text-white">
                      Belum ada rutinitas
                    </p>
                    <p className="text-[12px] text-stone-300/80">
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
                          onClick={() => {
                            if (
                              !checked &&
                              visibleRoutines.length > 0 &&
                              doneRoutinesCount + 1 >= visibleRoutines.length
                            ) {
                              window.dispatchEvent(
                                new Event(ZEN_CELEBRATE_EVENT)
                              );
                            }
                            hapticTap();
                            void toggleRoutineToday(rt.id, today);
                          }}
                          className={`w-full rounded-full px-3.5 py-2 text-xs font-medium flex items-center justify-between gap-2 border transition-all active:scale-[0.98] text-left ${
                            checked
                              ? "bg-emerald-500/15 border-emerald-300/35 text-emerald-100"
                              : "bg-black/35 border-white/12 text-stone-100 hover:border-amber-300/40"
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            {checked ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                            ) : (
                              <Circle className="h-4 w-4 text-stone-400 shrink-0" />
                            )}
                            <span
                              className={`truncate ${
                                checked
                                  ? "line-through text-stone-400"
                                  : "text-white"
                              }`}
                            >
                              {rt.title}
                            </span>
                          </span>
                          <span className="text-[11px] font-semibold text-stone-300/80 shrink-0">
                            {rt.time_slot}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-2.5 border-t border-amber-200/14 space-y-1.5">
                <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-200 via-[#F59E0B] to-emerald-400 transition-all duration-500"
                    style={{ width: `${routinePct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[12px] text-stone-300/85 tabular-nums">
                  <span>Konsistensi</span>
                  <span className="font-bold text-amber-200">{routinePct}%</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* #2 & #3 Bottom Bento Row on Laptop (Pantauan Cepat + Buku Memo side-by-side) | Stacked on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-end justify-between gap-2 px-1">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.26em] text-amber-200/80">
                Ringkasan Hari Ini
              </p>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] mt-0.5">
                Pantauan Cepat
              </h2>
            </div>
            <span className="text-[11.5px] text-stone-300/80">
              Ketuk kartu untuk buka tab
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {/* 1. Sisa Anggaran — Mini Zen Cash Envelope */}
          <button
            type="button"
            onClick={() => navigateTab("finance")}
            className="relative overflow-hidden rounded-[26px] bg-black/28 border border-white/14 border-t-amber-200/25 hover:border-amber-300/50 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] transition-all active:scale-[0.98] pt-6 pb-4 px-4 sm:px-5 text-left flex flex-col justify-between gap-3 group"
          >
            {/* Subtle Envelope V-Flap Seam */}
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 w-full h-8"
              viewBox="0 0 400 32"
              preserveAspectRatio="none"
            >
              <polygon
                points="0,0 400,0 200,24"
                fill="#F59E0B"
                fillOpacity="0.08"
              />
              <polyline
                points="0,1 200,24 400,1"
                fill="none"
                stroke="#F59E0B"
                strokeOpacity="0.42"
                strokeWidth="1.2"
              />
            </svg>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[20px] left-1/2 -translate-x-1/2 h-2 w-2 rounded-full bg-[#F59E0B] border border-white/40 shadow-[0_0_8px_rgba(245,158,11,0.85)]"
            />

            <div className="relative flex items-center justify-between gap-2 w-full pt-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-8 w-8 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
                  <Coins className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-200/80">
                    Keuangan
                  </p>
                  <span className="font-display text-base font-bold text-white leading-tight block truncate">
                    Sisa Anggaran
                  </span>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-amber-200/70 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </div>

            <div className="relative space-y-2 w-full">
              <p
                className={`font-display text-2xl sm:text-[26px] font-extrabold tabular-nums tracking-tight leading-none truncate drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] ${
                  cycleReport.remainingBalance >= 0
                    ? "bg-gradient-to-b from-white via-amber-50 to-amber-200/90 bg-clip-text text-transparent"
                    : "text-rose-400"
                }`}
              >
                {formatMoney(cycleReport.remainingBalance, hideBalances)}
              </p>

              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden flex gap-0.5">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      budgetUsedPct >= 90 ? "bg-rose-500" : "bg-[#F59E0B]"
                    }`}
                    style={{ width: `${budgetUsedPct}%` }}
                  />
                  <div
                    className="h-full rounded-full bg-emerald-400/60 transition-all duration-500"
                    style={{ width: `${budgetLeftPct}%` }}
                  />
                </div>
                <p className="text-[11.5px] text-stone-200/90 tabular-nums flex items-center justify-between gap-2">
                  <span className="truncate">
                    Terpakai{" "}
                    <strong className="text-amber-200">
                      {formatMoney(cycleReport.totalExpense, hideBalances)}
                    </strong>
                  </span>
                  <span className="text-stone-300/80 shrink-0">
                    {activeCycle.label}
                  </span>
                </p>
              </div>
            </div>
          </button>

          {/* 2. Belajar Hari Ini — Mini Zen Chronograph Dial */}
          <button
            type="button"
            onClick={() => navigateTab("study")}
            className="relative overflow-hidden rounded-[26px] bg-black/28 border border-white/14 border-t-amber-200/25 hover:border-amber-300/50 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] transition-all active:scale-[0.98] p-4 sm:p-5 text-left flex flex-col justify-between gap-3 group"
          >
            {/* Subtle Ambient Radial Glow Behind Watch Dial */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-6 -bottom-6 h-28 w-28 rounded-full opacity-25"
              style={{
                background:
                  "radial-gradient(circle, rgba(245,158,11,0.55) 0%, rgba(245,158,11,0) 70%)",
              }}
            />

            <div className="relative flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-8 w-8 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
                  <Flame className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-200/80">
                    Belajar Zen
                  </p>
                  <span className="font-display text-base font-bold text-white leading-tight block truncate">
                    Belajar Hari Ini
                  </span>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-amber-200/70 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </div>

            <div className="relative flex items-center justify-between gap-3 w-full">
              <div className="space-y-1.5 min-w-0">
                <p className="font-display text-2xl sm:text-[26px] font-extrabold bg-gradient-to-b from-white via-amber-50 to-amber-200/90 bg-clip-text text-transparent tabular-nums tracking-tight leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
                  {formatDuration(todayStudyMinutes)}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] tabular-nums">
                  <span className="rounded-full bg-black/40 border border-amber-300/35 px-2 py-0.5 font-semibold text-amber-200">
                    {streak.currentStreak}h streak
                  </span>
                  <span className="text-stone-200/85">
                    {rewardMode === "missions"
                      ? `${completedMissionsCount}/${missions.length} misi`
                      : `Target ${formatDuration(dailyStudyTarget)}`}
                  </span>
                </div>
              </div>

              {/* Mini Chronograph Dial with Outer Watch Ticks */}
              <div className="relative h-15 w-15 shrink-0 flex items-center justify-center">
                <svg className="h-15 w-15 -rotate-90" viewBox="0 0 54 54">
                  <circle
                    cx="27"
                    cy="27"
                    r={studyRingRadius + 4.5}
                    fill="none"
                    stroke="rgba(253,230,138,0.22)"
                    strokeWidth="1.2"
                    strokeDasharray="1.8 4.2"
                  />
                  <circle
                    cx="27"
                    cy="27"
                    r={studyRingRadius}
                    fill="rgba(12,8,6,0.48)"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="3"
                  />
                  <circle
                    cx="27"
                    cy="27"
                    r={studyRingRadius}
                    fill="none"
                    stroke={dailyStudyPct >= 100 ? "#34D399" : "#F59E0B"}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={studyRingCirc}
                    strokeDashoffset={studyRingOffset}
                    className="transition-all duration-700 ease-out"
                  />
                </svg>
                <span className="absolute text-[11px] font-extrabold text-white tabular-nums">
                  {dailyStudyPct}%
                </span>
              </div>
            </div>
          </button>

          {/* 3. Jadwal Hari Ini — Mini Zen Desk Calendar */}
          <button
            type="button"
            onClick={() => navigateTab("planner")}
            className="relative mt-1.5 md:mt-0 rounded-[26px] bg-black/28 border border-white/14 border-t-amber-200/25 hover:border-amber-300/50 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] transition-all active:scale-[0.98] pt-5 pb-4 px-4 sm:px-5 text-left flex flex-col justify-between gap-3 group"
          >
            {/* Mini Desk Calendar Wire-Ring Loops */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-2 inset-x-8 flex items-center justify-between"
            >
              {[0, 1, 2, 3].map((ring) => (
                <span key={ring} className="flex flex-col items-center">
                  <span className="h-3 w-1.5 rounded-full bg-gradient-to-b from-amber-200/70 via-amber-400/40 to-black/80 border border-amber-200/45" />
                  <span className="-mt-1 h-1.5 w-1.5 rounded-full bg-black/85 border border-white/20" />
                </span>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 w-full pt-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-8 w-8 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
                  <CalendarCheck2 className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-200/80">
                    Planner
                  </p>
                  <span className="font-display text-base font-bold text-white leading-tight block truncate">
                    Jadwal Hari Ini
                  </span>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-amber-200/70 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </div>

            <div className="space-y-2 w-full">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-display text-2xl sm:text-[26px] font-extrabold bg-gradient-to-b from-white via-amber-50 to-amber-200/90 bg-clip-text text-transparent tabular-nums tracking-tight leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
                  {dailyDone}/{dailyTop3.length || MAX_DAILY_TOP_3}
                </p>
                <span className="rounded-full bg-black/40 border border-white/12 px-2 py-0.5 text-[11px] font-semibold text-stone-200 tabular-nums">
                  Blok {completedBlocksCount}/{timeBlocks.length}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] text-stone-300/85">Prioritas</span>
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: top3Slots }, (_, idx) => (
                      <span
                        key={`p-${idx}`}
                        className={`h-1.5 w-6 rounded-full transition-all ${
                          idx < dailyDone
                            ? "bg-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.7)]"
                            : "bg-white/14"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] text-stone-300/85">Rutinitas</span>
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: routineSlots }, (_, idx) => (
                      <span
                        key={`r-${idx}`}
                        className={`h-2 w-2 rounded-full transition-all ${
                          idx < doneRoutinesCount
                            ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]"
                            : "bg-white/14"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </button>
        </div>
        </div>

        {/* #3 Catatan Cepat / Brain Dump — Right Column on Laptop, Below on Mobile */}
        <div className="lg:col-span-4">
          <QuickNotesCard />
        </div>
      </div>
    </div>
  );
}
