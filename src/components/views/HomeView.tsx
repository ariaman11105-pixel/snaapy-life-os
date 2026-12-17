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

// 12 sinar matahari berselang-seling (panjang & pendek) mengelilingi medali Pantauan Cepat
const SUN_RAYS = Array.from({ length: 12 }, (_, idx) => {
  const angle = (idx * 30 - 90) * (Math.PI / 180);
  const isLong = idx % 2 === 0;
  const rInner = 33.5;
  const rOuter = isLong ? 43 : 39;
  const cx = 46;
  const cy = 46;
  return {
    idx,
    isLong,
    x1: Number((cx + rInner * Math.cos(angle)).toFixed(2)),
    y1: Number((cy + rInner * Math.sin(angle)).toFixed(2)),
    x2: Number((cx + rOuter * Math.cos(angle)).toFixed(2)),
    y2: Number((cy + rOuter * Math.sin(angle)).toFixed(2)),
  };
});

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
      <div
        role="status"
        aria-live="polite"
        className="min-h-[56vh] flex flex-col items-center justify-center gap-4 text-center animate-tab-enter"
      >
        <div className="relative h-28 w-28 flex items-center justify-center">
          {/* Breathing Warm Gemstone Halo */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-full animate-zen-breathe"
            style={{
              background:
                "radial-gradient(circle, rgba(251,191,36,0.28) 0%, rgba(56,189,248,0.12) 48%, rgba(0,0,0,0) 74%)",
            }}
          />

          {/* Rotating Horology Sunburst Crest */}
          <svg
            aria-hidden="true"
            className="h-full w-full overflow-visible animate-orbit-slow drop-shadow-[0_0_18px_rgba(251,191,36,0.4)]"
            viewBox="0 0 92 92"
          >
            {SUN_RAYS.map((ray) => (
              <line
                key={`loader-ray-${ray.idx}`}
                x1={ray.x1}
                y1={ray.y1}
                x2={ray.x2}
                y2={ray.y2}
                stroke={ray.isLong ? "#FDE68A" : "#7DD3FC"}
                strokeWidth={ray.isLong ? "1.8" : "1.1"}
                strokeLinecap="round"
                opacity={ray.isLong ? 0.85 : 0.5}
              />
            ))}
            <circle
              cx="46"
              cy="46"
              r="30"
              fill="none"
              stroke="rgba(253,230,138,0.42)"
              strokeWidth="1.2"
              strokeDasharray="3 5"
            />
          </svg>

          {/* Center Emblem */}
          <span className="absolute h-12 w-12 rounded-full bg-black/65 border border-amber-300/50 shadow-[0_0_24px_-4px_rgba(251,191,36,0.65)] flex items-center justify-center">
            <span className="font-display text-lg font-extrabold bg-gradient-to-b from-amber-100 via-yellow-200 to-sky-200 bg-clip-text text-transparent">
              S
            </span>
          </span>
        </div>

        <div className="space-y-1">
          <p className="font-display text-base font-bold bg-gradient-to-r from-amber-100 via-yellow-100 to-sky-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
            Snaapy
          </p>
          <p className="text-[11.5px] font-medium text-amber-100/75 tracking-wide">
            Menyelaraskan harimu...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-7 stagger-children">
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
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-sky-200/95 truncate tabular-nums">
              {formatLongDateID(now)} • {activeDay.clockLabel}
            </p>
            <h1 className="font-display text-xl sm:text-[28px] font-bold bg-gradient-to-r from-amber-100 via-yellow-200 to-orange-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] leading-tight truncate mt-0.5">
              {getGreetingID(now)}
            </h1>
            <p className="text-xs sm:text-[14px] text-orange-100/95 truncate">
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

        {/* Middle & Right on Laptop: Box-Free Open-Air Prioritas (Coral) & Rutinitas (Mint) */}
        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Prioritas Hari Ini — Bright Peach/Coral Accents + Inline Counter */}
          <section className="space-y-3.5 lg:border-l lg:border-white/10 lg:pl-5">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-lg font-bold bg-gradient-to-r from-rose-200 via-orange-200 to-amber-100 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] leading-snug truncate">
                  Prioritas Hari Ini
                </h2>
                <span className="rounded-full bg-rose-500/22 border border-rose-300/45 px-2.5 py-0.5 text-[11.5px] font-bold text-rose-100 tabular-nums shrink-0">
                  {dailyDone}/{dailyTop3.length || MAX_DAILY_TOP_3}
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigateTab("planner")}
                className="rounded-full bg-rose-500/18 hover:bg-rose-500/28 border border-rose-300/35 px-3 py-1 text-[11.5px] font-semibold text-rose-100 inline-flex items-center gap-1 transition-colors shrink-0"
              >
                Planner <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            {dailyTop3.length === 0 ? (
              <div className="rounded-full border border-dashed border-rose-300/30 bg-rose-950/25 px-4 py-3 text-center">
                <p className="text-xs text-rose-100/90">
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
                          : "bg-gradient-to-r from-rose-950/42 via-black/44 to-orange-950/30 border-rose-300/30 hover:border-rose-200/55 shadow-[0_8px_22px_-12px_rgba(244,63,94,0.28)]"
                      }`}
                    >
                      <span
                        className={`h-6 w-6 rounded-full flex items-center justify-center text-[11.5px] font-bold shrink-0 tabular-nums ${
                          done
                            ? "bg-emerald-400/25 text-emerald-200 animate-check-pop"
                            : "bg-rose-400/25 text-rose-100 border border-rose-300/35"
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
                          done ? "line-through text-stone-400" : "text-rose-50"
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

          {/* Rutinitas Harian — Bright Mint-Emerald Accents + Inline Percentage */}
          <section className="space-y-3.5 md:border-l md:border-white/10 md:pl-5">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-lg font-bold bg-gradient-to-r from-emerald-200 via-teal-100 to-cyan-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] leading-snug truncate">
                  Rutinitas Harian
                </h2>
                <span className="rounded-full bg-emerald-500/22 border border-emerald-300/45 px-2.5 py-0.5 text-[11.5px] font-bold text-emerald-100 tabular-nums shrink-0">
                  {routinePct}%
                </span>
              </div>
              <span className="rounded-full bg-black/45 border border-emerald-300/35 px-2.5 py-0.5 text-[11.5px] font-bold text-emerald-200 tabular-nums shrink-0">
                {doneRoutinesCount}/{visibleRoutines.length}
              </span>
            </div>

            {visibleRoutines.length === 0 ? (
              <div className="rounded-full border border-dashed border-emerald-300/30 bg-emerald-950/25 px-4 py-3 text-center">
                <p className="text-xs text-emerald-100/90">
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
                          ? "bg-emerald-500/22 border-emerald-300/50 text-emerald-100"
                          : "bg-gradient-to-r from-emerald-950/38 via-black/44 to-teal-950/30 border-emerald-300/28 text-emerald-50 hover:border-emerald-200/55 shadow-[0_8px_22px_-12px_rgba(16,185,129,0.28)]"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {checked ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0 animate-check-pop" />
                        ) : (
                          <Circle className="h-4 w-4 text-teal-300/75 shrink-0" />
                        )}
                        <span
                          className={`truncate font-semibold ${
                            checked
                              ? "line-through text-stone-400"
                              : "text-emerald-50"
                          }`}
                        >
                          {rt.title}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-teal-200/90 shrink-0">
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
                <div className="h-1.5 w-full rounded-full bg-black/45 border border-emerald-300/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-300 via-teal-300 to-cyan-300 transition-all duration-500"
                    style={{ width: `${routinePct}%` }}
                  />
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* #2 & #3 Sunburst Medallion Dials (Pantauan Cepat) + Rare Luxury Stationery Catatan Cepat */}
      <div className="pt-2 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="font-display text-lg sm:text-xl font-bold bg-gradient-to-r from-amber-200 via-sky-200 to-emerald-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
              Pantauan Cepat
            </h2>
            <span className="text-[11px] font-medium text-sky-200/80">
              Ketuk matahari untuk buka tab
            </span>
          </div>

          {/* 3 Radiant Sunburst Medallion Dials — Efek Cipratan Matahari Mengelilingi Lingkaran! */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-4 py-1">
            {/* 1. Sisa Anggaran — Radiant Mint-Gold Sunburst */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                navigateTab("finance");
              }}
              className="flex flex-col items-center text-center gap-1.5 py-1.5 px-1 rounded-3xl hover:bg-emerald-500/[0.06] transition-all active:scale-[0.95] group"
            >
              <div className="relative h-[94px] w-[94px] sm:h-[104px] sm:w-[104px] flex items-center justify-center">
                <svg
                  className="h-full w-full drop-shadow-[0_0_16px_rgba(52,211,153,0.45)] group-hover:scale-105 transition-transform duration-300"
                  viewBox="0 0 92 92"
                >
                  {/* Efek Cipratan Sinar Matahari */}
                  {SUN_RAYS.map((ray) => (
                    <line
                      key={`fin-ray-${ray.idx}`}
                      x1={ray.x1}
                      y1={ray.y1}
                      x2={ray.x2}
                      y2={ray.y2}
                      stroke={
                        cycleReport.remainingBalance < 0
                          ? "#FDA4AF"
                          : ray.isLong
                            ? "#6EE7B7"
                            : "#FDE68A"
                      }
                      strokeWidth={ray.isLong ? "2.4" : "1.8"}
                      strokeLinecap="round"
                      opacity={ray.isLong ? "0.95" : "0.7"}
                    />
                  ))}
                  <circle
                    cx="46"
                    cy="46"
                    r={26}
                    fill="rgba(6, 24, 18, 0.72)"
                    stroke="rgba(110, 231, 183, 0.22)"
                    strokeWidth="3.2"
                  />
                  <circle
                    cx="46"
                    cy="46"
                    r={26}
                    fill="none"
                    stroke={
                      cycleReport.remainingBalance < 0
                        ? "#FB7185"
                        : budgetUsedPct >= 85
                          ? "#FDBA74"
                          : "#34D399"
                    }
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 26}
                    strokeDashoffset={
                      2 * Math.PI * 26 * (1 - budgetLeftPct / 100)
                    }
                    transform="rotate(-90 46 46)"
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <Coins className="h-3.5 w-3.5 text-emerald-300 mb-0.5" />
                  <span className="text-[11.5px] font-extrabold text-emerald-100 tabular-nums leading-none">
                    {budgetLeftPct}%
                  </span>
                </div>
              </div>
              <div className="min-w-0 w-full space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-200/90">
                  Anggaran
                </p>
                <p
                  className={`text-xs sm:text-sm font-extrabold tabular-nums truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)] ${
                    cycleReport.remainingBalance >= 0
                      ? "text-emerald-200"
                      : "text-rose-300"
                  }`}
                >
                  {formatMoney(cycleReport.remainingBalance, hideBalances)}
                </p>
                <p className="text-[10.5px] text-teal-100/80 truncate tabular-nums">
                  {activeCycle.label}
                </p>
              </div>
            </button>

            {/* 2. Belajar Hari Ini — Radiant Golden-Amber Sunburst */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                navigateTab("study");
              }}
              className="flex flex-col items-center text-center gap-1.5 py-1.5 px-1 rounded-3xl hover:bg-amber-500/[0.06] transition-all active:scale-[0.95] group"
            >
              <div className="relative h-[94px] w-[94px] sm:h-[104px] sm:w-[104px] flex items-center justify-center">
                <svg
                  className="h-full w-full drop-shadow-[0_0_16px_rgba(245,158,11,0.5)] group-hover:scale-105 transition-transform duration-300"
                  viewBox="0 0 92 92"
                >
                  {/* Efek Cipratan Sinar Matahari */}
                  {SUN_RAYS.map((ray) => (
                    <line
                      key={`std-ray-${ray.idx}`}
                      x1={ray.x1}
                      y1={ray.y1}
                      x2={ray.x2}
                      y2={ray.y2}
                      stroke={ray.isLong ? "#FCD34D" : "#FDBA74"}
                      strokeWidth={ray.isLong ? "2.4" : "1.8"}
                      strokeLinecap="round"
                      opacity={ray.isLong ? "0.95" : "0.7"}
                    />
                  ))}
                  <circle
                    cx="46"
                    cy="46"
                    r={26}
                    fill="rgba(26, 16, 6, 0.72)"
                    stroke="rgba(253, 224, 71, 0.22)"
                    strokeWidth="3.2"
                  />
                  <circle
                    cx="46"
                    cy="46"
                    r={26}
                    fill="none"
                    stroke={dailyStudyPct >= 100 ? "#34D399" : "#FBBF24"}
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 26}
                    strokeDashoffset={
                      2 * Math.PI * 26 * (1 - Math.min(100, dailyStudyPct) / 100)
                    }
                    transform="rotate(-90 46 46)"
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <Flame className="h-3.5 w-3.5 text-amber-300 mb-0.5" />
                  <span className="text-[11.5px] font-extrabold text-amber-100 tabular-nums leading-none">
                    {dailyStudyPct}%
                  </span>
                </div>
              </div>
              <div className="min-w-0 w-full space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/90">
                  Belajar
                </p>
                <p className="text-xs sm:text-sm font-extrabold text-amber-200 tabular-nums truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
                  {formatDuration(todayStudyMinutes)}
                </p>
                <p className="text-[10.5px] text-orange-200/85 truncate tabular-nums">
                  {rewardMode === "missions"
                    ? `${completedMissionsCount}/${missions.length} misi • ${streak.currentStreak}h`
                    : `${streak.currentStreak}h streak`}
                </p>
              </div>
            </button>

            {/* 3. Jadwal Hari Ini — Radiant Ice-Sky Sunburst */}
            <button
              type="button"
              onClick={() => {
                hapticTap();
                navigateTab("planner");
              }}
              className="flex flex-col items-center text-center gap-1.5 py-1.5 px-1 rounded-3xl hover:bg-sky-500/[0.06] transition-all active:scale-[0.95] group"
            >
              <div className="relative h-[94px] w-[94px] sm:h-[104px] sm:w-[104px] flex items-center justify-center">
                <svg
                  className="h-full w-full drop-shadow-[0_0_16px_rgba(56,189,248,0.45)] group-hover:scale-105 transition-transform duration-300"
                  viewBox="0 0 92 92"
                >
                  {/* Efek Cipratan Sinar Matahari */}
                  {SUN_RAYS.map((ray) => (
                    <line
                      key={`pln-ray-${ray.idx}`}
                      x1={ray.x1}
                      y1={ray.y1}
                      x2={ray.x2}
                      y2={ray.y2}
                      stroke={ray.isLong ? "#7DD3FC" : "#C4B5FD"}
                      strokeWidth={ray.isLong ? "2.4" : "1.8"}
                      strokeLinecap="round"
                      opacity={ray.isLong ? "0.95" : "0.7"}
                    />
                  ))}
                  <circle
                    cx="46"
                    cy="46"
                    r={26}
                    fill="rgba(8, 20, 32, 0.72)"
                    stroke="rgba(125, 211, 252, 0.22)"
                    strokeWidth="3.2"
                  />
                  <circle
                    cx="46"
                    cy="46"
                    r={26}
                    fill="none"
                    stroke={top3Pct >= 100 ? "#34D399" : "#38BDF8"}
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 26}
                    strokeDashoffset={
                      2 * Math.PI * 26 * (1 - Math.min(100, top3Pct) / 100)
                    }
                    transform="rotate(-90 46 46)"
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <CalendarCheck2 className="h-3.5 w-3.5 text-sky-300 mb-0.5" />
                  <span className="text-[11.5px] font-extrabold text-sky-100 tabular-nums leading-none">
                    {dailyDone}/{dailyTop3.length || MAX_DAILY_TOP_3}
                  </span>
                </div>
              </div>
              <div className="min-w-0 w-full space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-200/90">
                  Jadwal
                </p>
                <p className="text-xs sm:text-sm font-extrabold text-sky-200 tabular-nums truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
                  Blok {completedBlocksCount}/{timeBlocks.length}
                </p>
                <p className="text-[10.5px] text-indigo-200/85 truncate tabular-nums">
                  Ritual {doneRoutinesCount}/
                  {visibleRoutines.length || MAX_DAILY_ROUTINES}
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* #3 Catatan Cepat / Rare Luxury Atelier Notes — Right Column on Laptop, Below on Mobile */}
        <div className="lg:col-span-5 lg:border-l lg:border-white/10 lg:pl-6">
          <QuickNotesCard />
        </div>
      </div>
    </div>
  );
}
