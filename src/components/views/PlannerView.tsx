"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  Coffee,
  Plus,
  Trash2,
} from "lucide-react";
import { WeeklyReviewSection } from "@/components/planner/WeeklyReviewSection";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { getTodayISO, getWeekStartISO } from "@/lib/format";
import {
  MAX_DAILY_ROUTINES,
  MAX_DAILY_TOP_3,
  TIME_BLOCK_HOURS,
  formatHourSlot,
  formatRemainingHM,
  getActiveDayStatus,
  loadTimeBlocks,
  saveTimeBlocks,
  type TimeBlockCategory,
  type TimeBlockItem,
} from "@/lib/planner";
import type { TaskPriority } from "@/types/database";

const PRIORITY_META: Record<
  TaskPriority,
  { label: string; badgeClass: string; order: number }
> = {
  high: {
    label: "Tinggi",
    badgeClass: "bg-rose-500/15 text-rose-200 border-rose-400/35",
    order: 0,
  },
  medium: {
    label: "Sedang",
    badgeClass: "bg-amber-500/15 text-amber-200 border-amber-400/35",
    order: 1,
  },
  low: {
    label: "Santai",
    badgeClass: "bg-white/[0.06] text-stone-300 border-white/15",
    order: 2,
  },
};

const BLOCK_CATEGORY_META: Record<
  TimeBlockCategory,
  {
    label: string;
    shortLabel: string;
    spineColor: string;
    pillClass: string;
    cardClass: string;
  }
> = {
  study: {
    label: "Belajar",
    shortLabel: "Belajar",
    spineColor: "#F59E0B",
    pillClass: "bg-amber-500/20 text-amber-200 border-amber-400/35",
    cardClass: "bg-amber-500/10 border-amber-400/25",
  },
  personal: {
    label: "Santai / Pribadi",
    shortLabel: "Pribadi",
    spineColor: "#34D399",
    pillClass: "bg-emerald-500/20 text-emerald-200 border-emerald-400/30",
    cardClass: "bg-emerald-500/10 border-emerald-400/25",
  },
};

type TimelineViewMode = "upcoming" | "all" | "filled";

export function PlannerView() {
  const {
    tasks,
    routines,
    routineLogs,
    addTask,
    toggleTask,
    deleteTask,
    addRoutine,
    deleteRoutine,
    toggleRoutineToday,
    syncCloudPreferences,
  } = useLifeOS();
  const { toast } = useToast();

  const today = getTodayISO();
  const weekStart = getWeekStartISO();

  const [tab, setTab] = useState<"daily" | "weekly" | "review">("daily");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("high");

  const [routineTitle, setRoutineTitle] = useState("");
  const [routineSlot, setRoutineSlot] = useState("Pagi");

  // Time-blocking state (04:00 - 23:00)
  const [timeBlocks, setTimeBlocks] = useState<TimeBlockItem[]>([]);
  const [timelineMode, setTimelineMode] =
    useState<TimelineViewMode>("upcoming");
  const [blockHour, setBlockHour] = useState<number>(() => {
    const h = new Date().getHours();
    return h >= 4 && h <= 23 ? h : 8;
  });
  const [blockTitle, setBlockTitle] = useState("");
  const [blockCategory, setBlockCategory] =
    useState<TimeBlockCategory>("study");
  const blockInputRef = useRef<HTMLInputElement>(null);

  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    setTimeBlocks(loadTimeBlocks(today));
    const onRestored = () => setTimeBlocks(loadTimeBlocks(today));
    window.addEventListener("snaapy:extras-restored", onRestored);
    return () =>
      window.removeEventListener("snaapy:extras-restored", onRestored);
  }, [today]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const activeDay = useMemo(() => getActiveDayStatus(now), [now]);

  const dailyTop3 = useMemo(() => {
    return tasks
      .filter((t) => !t.is_weekly_goal)
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === "done" ? 1 : -1;
        return (
          PRIORITY_META[a.priority].order - PRIORITY_META[b.priority].order
        );
      })
      .slice(0, MAX_DAILY_TOP_3);
  }, [tasks]);

  const allDailyTaskCount = useMemo(
    () => tasks.filter((t) => !t.is_weekly_goal).length,
    [tasks]
  );
  const top3Full = allDailyTaskCount >= MAX_DAILY_TOP_3;

  const weeklyGoals = useMemo(() => {
    return tasks
      .filter((t) => t.is_weekly_goal)
      .sort((a, b) =>
        a.status === b.status ? 0 : a.status === "done" ? 1 : -1
      );
  }, [tasks]);

  const doneTodayRoutineIds = useMemo(() => {
    return new Set(
      routineLogs
        .filter((l) => l.log_date.slice(0, 10) === today && l.completed)
        .map((l) => l.routine_id)
    );
  }, [routineLogs, today]);

  const visibleRoutines = useMemo(
    () => routines.slice(0, MAX_DAILY_ROUTINES),
    [routines]
  );
  const routinesFull = routines.length >= MAX_DAILY_ROUTINES;

  const routineDoneCount = visibleRoutines.filter((r) =>
    doneTodayRoutineIds.has(r.id)
  ).length;
  const routinePercent =
    visibleRoutines.length > 0
      ? Math.round((routineDoneCount / visibleRoutines.length) * 100)
      : 0;

  const weeklyDoneCount = weeklyGoals.filter((g) => g.status === "done").length;
  const weeklyPercent =
    weeklyGoals.length > 0
      ? Math.round((weeklyDoneCount / weeklyGoals.length) * 100)
      : 0;

  const blocksByHour = useMemo(() => {
    const map = new Map<number, TimeBlockItem[]>();
    for (const b of timeBlocks) {
      const list = map.get(b.hour) ?? [];
      list.push(b);
      map.set(b.hour, list);
    }
    return map;
  }, [timeBlocks]);

  const displayedHours = useMemo(() => {
    if (timelineMode === "filled") {
      return TIME_BLOCK_HOURS.filter((h) => (blocksByHour.get(h)?.length ?? 0) > 0);
    }
    if (timelineMode === "upcoming") {
      const startHour = Math.max(4, Math.min(20, activeDay.currentHour - 1));
      return TIME_BLOCK_HOURS.filter(
        (h) => h >= startHour || (blocksByHour.get(h)?.length ?? 0) > 0
      );
    }
    return TIME_BLOCK_HOURS;
  }, [timelineMode, blocksByHour, activeDay.currentHour]);

  function updateBlocks(next: TimeBlockItem[]) {
    setTimeBlocks(next);
    saveTimeBlocks(today, next);
    void syncCloudPreferences({
      time_blocks_date: { dateISO: today, items: next },
    });
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    if (tab === "daily" && top3Full) {
      toast(
        "Prioritas Utama (Top 3) sudah penuh. Selesaikan atau hapus satu dulu.",
        "error"
      );
      return;
    }

    const ok = await addTask({
      title: taskTitle,
      priority: taskPriority,
      due_date: tab === "daily" ? today : null,
      is_weekly_goal: tab === "weekly",
    });
    if (ok) {
      toast(
        tab === "daily"
          ? "Ditambahkan ke Prioritas Utama."
          : "Target mingguan ditambahkan.",
        "success"
      );
      setTaskTitle("");
    }
  }

  async function handleAddRoutine(e: React.FormEvent) {
    e.preventDefault();
    if (!routineTitle.trim()) return;
    if (routinesFull) {
      toast("Maksimal 5 Rutinitas Harian tercapai.", "error");
      return;
    }

    const ok = await addRoutine({
      title: routineTitle,
      time_slot: routineSlot,
    });
    if (ok) {
      toast("Rutinitas harian ditambahkan.", "success");
      setRoutineTitle("");
    }
  }

  function handleAddTimeBlock(e: React.FormEvent) {
    e.preventDefault();
    const title = blockTitle.trim();
    if (!title) return;
    const item: TimeBlockItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      hour: blockHour,
      title,
      category: blockCategory,
      completed: false,
    };
    updateBlocks([...timeBlocks, item]);
    setBlockTitle("");
    toast(
      `Terjadwal pukul ${formatHourSlot(blockHour)} (${BLOCK_CATEGORY_META[blockCategory].shortLabel}).`,
      "success"
    );
  }

  function handleToggleTimeBlock(id: string) {
    updateBlocks(
      timeBlocks.map((b) =>
        b.id === id ? { ...b, completed: !b.completed } : b
      )
    );
  }

  function handleDeleteTimeBlock(id: string) {
    updateBlocks(timeBlocks.filter((b) => b.id !== id));
    toast("Blok waktu dihapus.", "info");
  }

  function sendTop3ToBlock(title: string) {
    setBlockTitle(title);
    document
      .getElementById("planner-timeblock")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => blockInputRef.current?.focus(), 200);
    toast("Tugas disalin ke Time-Block. Pilih jam lalu klik Jadwalkan.", "info");
  }

  // Mini Ring Geometry for Active Day Clock & Habit Medallion
  const dayRingR = 8;
  const dayRingCirc = 2 * Math.PI * dayRingR;
  const dayRingOffset = dayRingCirc * (1 - activeDay.scheduleProgressPct / 100);

  const habitRingR = 20;
  const habitRingCirc = 2 * Math.PI * habitRingR;
  const habitRingOffset = habitRingCirc * (1 - routinePercent / 100);

  const weeklyRingR = 24;
  const weeklyRingCirc = 2 * Math.PI * weeklyRingR;
  const weeklyRingOffset = weeklyRingCirc * (1 - weeklyPercent / 100);

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Open Editorial Masthead — No Heavy Box */}
      <header className="space-y-4 pb-4 border-b border-amber-200/15">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-2xl sm:text-[30px] font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/85 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] leading-tight">
                Rencana &amp; Jadwal
              </h1>
              {/* Live Active Time Telemetry Pill */}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 border border-amber-300/25 px-3 py-1 text-[12px] font-semibold text-amber-100 tabular-nums">
                <svg className="h-5 w-5 -rotate-90 shrink-0" viewBox="0 0 22 22">
                  <circle
                    cx="11"
                    cy="11"
                    r={dayRingR}
                    fill="none"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="11"
                    cy="11"
                    r={dayRingR}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={dayRingCirc}
                    strokeDashoffset={dayRingOffset}
                  />
                </svg>
                <span className="text-[#F59E0B] font-bold">
                  {activeDay.clockLabel}
                </span>
                <span className="text-stone-500">•</span>
                <span>
                  {activeDay.remainingScheduleMinutes > 0
                    ? `Sisa ${formatRemainingHM(activeDay.remainingScheduleMinutes)}`
                    : "Selesai hari ini"}
                </span>
              </span>
            </div>
            <p className="text-xs sm:text-[14.5px] italic text-amber-100/75 drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)]">
              Prioritas inti, kebiasaan harian, dan jadwal 04:00–23:00
            </p>
          </div>

          {/* Single-Row Mobile Segmented Capsule Tabs */}
          <div className="grid grid-cols-3 sm:inline-flex gap-1 rounded-full bg-black/45 border border-white/12 p-1">
            {(
              [
                { id: "daily", label: "Harian" },
                { id: "weekly", label: "Mingguan" },
                { id: "review", label: "Evaluasi" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold text-center transition-all active:scale-[0.96] ${
                  tab === t.id
                    ? "bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 text-stone-950 font-bold shadow-[0_4px_14px_-4px_rgba(245,158,11,0.6)]"
                    : "text-stone-300 hover:text-amber-50"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {tab === "daily" ? (
        <div className="flex flex-col gap-7">
          {/* Row 2 (Below Time-Blocking): Floating Top 3 Medallion Tickets (7) + Habit Medallion Pod (5) */}
          <div className="order-2 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Prioritas Utama (Top 3) — Open Editorial Floating Tickets */}
            <section className="lg:col-span-7 space-y-4">
              <div className="flex items-end justify-between gap-2 px-1">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300/85">
                    Daily Top 3
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-amber-50 drop-shadow-[0_1px_8px_rgba(0,0,0,0.65)] mt-0.5">
                    Prioritas Utama
                  </h2>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-[12px] font-bold tabular-nums border ${
                    top3Full
                      ? "bg-[#F59E0B]/20 text-amber-200 border-[#F59E0B]/45"
                      : "bg-black/45 text-stone-200 border-white/15"
                  }`}
                >
                  {dailyTop3.filter((t) => t.status === "done").length}/
                  {MAX_DAILY_TOP_3} selesai
                </span>
              </div>

              {/* Floating Pill Composer */}
              <form
                onSubmit={handleAddTask}
                className="night-glass-card rounded-full p-1.5 pl-4 flex items-center gap-1.5 border-amber-200/20"
              >
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  disabled={top3Full}
                  placeholder={
                    top3Full
                      ? "3/3 prioritas hari ini sudah terisi"
                      : "Tulis 1 dari 3 tugas terpenting hari ini..."
                  }
                  className="flex-1 min-w-0 bg-transparent text-xs text-amber-50 placeholder:text-stone-400 focus:outline-none disabled:opacity-50"
                />
                <select
                  value={taskPriority}
                  onChange={(e) =>
                    setTaskPriority(e.target.value as TaskPriority)
                  }
                  disabled={top3Full}
                  aria-label="Prioritas tugas"
                  className="rounded-full bg-black/45 border border-white/10 px-2.5 py-1.5 text-[11.5px] font-semibold text-amber-100 focus:outline-none disabled:opacity-50 [color-scheme:dark]"
                >
                  <option value="high" className="bg-[#1C1410]">
                    Tinggi
                  </option>
                  <option value="medium" className="bg-[#1C1410]">
                    Sedang
                  </option>
                  <option value="low" className="bg-[#1C1410]">
                    Santai
                  </option>
                </select>
                <button
                  type="submit"
                  disabled={top3Full || !taskTitle.trim()}
                  aria-label="Tambah prioritas utama"
                  className="h-9 w-9 rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 disabled:opacity-45 text-stone-950 flex items-center justify-center shrink-0 transition-transform active:scale-[0.93]"
                >
                  <Plus className="h-4 w-4 stroke-[2.75]" />
                </button>
              </form>

              {/* Floating Medallion Tickets */}
              {dailyTop3.length === 0 ? (
                <div className="rounded-[28px] border border-dashed border-amber-200/20 bg-black/30 px-5 py-9 flex flex-col items-center justify-center text-center gap-2">
                  <p className="text-sm font-semibold text-amber-100">
                    Tentukan 3 prioritas utama hari ini
                  </p>
                  <p className="text-[13px] text-stone-300/80 max-w-[260px] leading-relaxed">
                    Fokus pada maksimal 3 tugas paling berdampak — otomatis dikirim juga di Ringkasan Pagi Telegram pukul 07:00.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {dailyTop3.map((task, idx) => {
                    const done = task.status === "done";
                    const meta = PRIORITY_META[task.priority];
                    return (
                      <div
                        key={task.id}
                        className={`night-glass-card rounded-[24px] px-4 py-3.5 flex items-center justify-between gap-2.5 transition-all ${
                          done ? "opacity-75" : "hover:border-amber-300/40"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleTask(task.id)}
                          className="flex items-center gap-3 text-left flex-1 min-w-0"
                        >
                          <span
                            className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 border transition-all tabular-nums ${
                              done
                                ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-300"
                                : "bg-gradient-to-b from-amber-300/25 to-amber-600/15 border-amber-300/45 text-amber-200"
                            }`}
                          >
                            {done ? (
                              <Check className="h-4 w-4 stroke-[2.75]" />
                            ) : (
                              idx + 1
                            )}
                          </span>
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-semibold truncate leading-snug ${
                                done
                                  ? "line-through text-stone-500"
                                  : "text-amber-50"
                              }`}
                            >
                              {task.title}
                            </p>
                            <span
                              className={`inline-block mt-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => sendTop3ToBlock(task.title)}
                            title="Jadwalkan ke Time-Block"
                            aria-label="Jadwalkan ke Time-Block"
                            className="h-8 px-2.5 rounded-full bg-white/[0.06] hover:bg-amber-500/20 border border-white/12 hover:border-amber-300/40 text-[11.5px] font-semibold text-amber-100 inline-flex items-center gap-1 transition-all active:scale-[0.95]"
                          >
                            <CalendarClock className="h-3.5 w-3.5 text-[#F59E0B]" />
                            <span className="hidden sm:inline">Jadwalkan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteTask(task.id);
                              toast("Tugas dihapus.", "info");
                            }}
                            className="h-8 w-8 rounded-full flex items-center justify-center text-stone-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
                            aria-label="Hapus tugas"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right: Sculptural Daily Habits Medallion Pod */}
            <section className="lg:col-span-5 night-glass-card rounded-[34px] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300/85">
                    Daily Rituals
                  </p>
                  <h2 className="font-display text-xl font-bold text-amber-50 mt-0.5">
                    Rutinitas Harian
                  </h2>
                  <p className="text-[12px] text-stone-400 mt-0.5 tabular-nums">
                    {routineDoneCount}/{visibleRoutines.length || MAX_DAILY_ROUTINES} tuntas • reset harian
                  </p>
                </div>

                {/* Custom Circular Habit Progress Medallion */}
                <div className="relative h-14 w-14 shrink-0 flex items-center justify-center">
                  <svg className="h-14 w-14 -rotate-90" viewBox="0 0 48 48">
                    <circle
                      cx="24"
                      cy="24"
                      r={habitRingR}
                      fill="rgba(0,0,0,0.35)"
                      stroke="rgba(255,255,255,0.10)"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="24"
                      cy="24"
                      r={habitRingR}
                      fill="none"
                      stroke={routinePercent === 100 ? "#34D399" : "#F59E0B"}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray={habitRingCirc}
                      strokeDashoffset={habitRingOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <span className="absolute text-[11.5px] font-extrabold text-amber-50 tabular-nums">
                    {routinePercent}%
                  </span>
                </div>
              </div>

              {/* Compact Capsule Habit Composer */}
              <form
                onSubmit={handleAddRoutine}
                className="rounded-full bg-black/40 border border-white/12 p-1 pl-3.5 flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={routineTitle}
                  onChange={(e) => setRoutineTitle(e.target.value)}
                  disabled={routinesFull}
                  placeholder={
                    routinesFull ? "Maks 5 rutinitas tercapai" : "Kebiasaan harian..."
                  }
                  className="flex-1 min-w-0 bg-transparent text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none disabled:opacity-50"
                />
                <select
                  value={routineSlot}
                  onChange={(e) => setRoutineSlot(e.target.value)}
                  disabled={routinesFull}
                  aria-label="Waktu rutinitas"
                  className="rounded-full bg-white/[0.06] border border-white/10 px-2.5 py-1 text-[11.5px] text-amber-100 focus:outline-none disabled:opacity-50 [color-scheme:dark]"
                >
                  <option value="Pagi" className="bg-[#1C1410]">
                    Pagi
                  </option>
                  <option value="Siang" className="bg-[#1C1410]">
                    Siang
                  </option>
                  <option value="Sore" className="bg-[#1C1410]">
                    Sore
                  </option>
                  <option value="Malam" className="bg-[#1C1410]">
                    Malam
                  </option>
                </select>
                <button
                  type="submit"
                  disabled={routinesFull || !routineTitle.trim()}
                  aria-label="Tambah rutinitas"
                  className="h-8 w-8 rounded-full bg-[#F59E0B] hover:bg-amber-400 disabled:opacity-45 text-stone-950 flex items-center justify-center shrink-0 transition-transform active:scale-[0.93]"
                >
                  <Plus className="h-4 w-4 stroke-[2.75]" />
                </button>
              </form>

              {/* Pill Habit Rows */}
              {visibleRoutines.length === 0 ? (
                <div className="rounded-[22px] border border-dashed border-white/12 bg-black/25 px-4 py-6 text-center">
                  <p className="text-xs font-medium text-stone-300">
                    Tambahkan hingga 5 kebiasaan inti harianmu.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleRoutines.map((rt) => {
                    const checked = doneTodayRoutineIds.has(rt.id);
                    return (
                      <div
                        key={rt.id}
                        className={`rounded-full border pl-3.5 pr-2 py-2 flex items-center justify-between gap-2 transition-all ${
                          checked
                            ? "bg-emerald-500/12 border-emerald-400/30"
                            : "bg-white/[0.04] border-white/[0.08] hover:border-amber-300/35"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleRoutineToday(rt.id, today)}
                          className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                        >
                          {checked ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle className="h-4 w-4 text-stone-500 shrink-0" />
                          )}
                          <span
                            className={`text-xs font-medium truncate ${
                              checked
                                ? "line-through text-stone-500"
                                : "text-amber-50"
                            }`}
                          >
                            {rt.title}
                          </span>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="rounded-full bg-black/35 border border-white/10 px-2 py-0.5 text-[11px] text-stone-300">
                            {rt.time_slot}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              deleteRoutine(rt.id);
                              toast("Rutinitas dihapus.", "info");
                            }}
                            className="h-7 w-7 rounded-full flex items-center justify-center text-stone-400 hover:text-rose-300 transition-colors"
                            aria-label="Hapus rutinitas"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Row 1 (MOST-USED FIRST!): Mobile-First Time-Blocking Studio (04:00 – 23:00) */}
          <section
            id="planner-timeblock"
            className="order-1 space-y-4 scroll-mt-20"
          >
            {/* Open Editorial Header + Smart Timeline View Pills */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300/85">
                  Hourly Schedule • 04:00 – 23:00
                </p>
                <div className="flex items-center gap-2 flex-wrap mt-0.5">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-amber-50 drop-shadow-[0_1px_8px_rgba(0,0,0,0.65)]">
                    Jadwal Time-Blocking
                  </h2>
                  <span className="rounded-full bg-amber-500/15 border border-amber-400/35 px-2.5 py-0.5 text-[11.5px] font-semibold text-amber-200 tabular-nums">
                    {timeBlocks.filter((b) => b.category === "study").length}{" "}
                    Belajar
                  </span>
                  <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[11.5px] font-semibold text-emerald-200 tabular-nums">
                    {timeBlocks.filter((b) => b.category === "personal").length}{" "}
                    Pribadi
                  </span>
                </div>
              </div>

              {/* Mobile-Saving Timeline Filter Pills */}
              <div className="inline-flex items-center gap-1 rounded-full bg-black/45 border border-white/12 p-1 self-start sm:self-auto">
                {(
                  [
                    { id: "upcoming", label: "Mendatang" },
                    { id: "all", label: "Semua 04–23" },
                    { id: "filled", label: "Terisi" },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setTimelineMode(mode.id)}
                    className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-all active:scale-[0.96] ${
                      timelineMode === mode.id
                        ? "bg-[#F59E0B] text-stone-950 font-bold"
                        : "text-stone-300 hover:text-amber-100"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sculpted Capsule Time-Block Composer */}
            <form
              onSubmit={handleAddTimeBlock}
              className="night-glass-card rounded-[28px] p-3.5 sm:p-4 flex flex-col md:flex-row gap-2.5 items-stretch md:items-center"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <select
                  value={blockHour}
                  onChange={(e) => setBlockHour(Number(e.target.value))}
                  aria-label="Slot jam"
                  className="rounded-full bg-black/45 border border-white/15 px-3.5 py-2 text-xs font-bold text-amber-200 tabular-nums focus:outline-none focus:border-[#F59E0B] [color-scheme:dark] shrink-0"
                >
                  {TIME_BLOCK_HOURS.map((h) => (
                    <option key={h} value={h} className="bg-[#1C1410]">
                      {formatHourSlot(h)}
                    </option>
                  ))}
                </select>

                <input
                  ref={blockInputRef}
                  type="text"
                  value={blockTitle}
                  onChange={(e) => setBlockTitle(e.target.value)}
                  placeholder="Kegiatan di jam ini (terkirim ke Telegram!)..."
                  className="flex-1 min-w-0 rounded-full bg-black/45 border border-white/15 px-4 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
                />
              </div>

              <div className="flex items-center gap-2 justify-between md:justify-end">
                <div className="inline-flex rounded-full bg-black/45 border border-white/12 p-0.5">
                  <button
                    type="button"
                    onClick={() => setBlockCategory("study")}
                    className={`rounded-full px-3 py-1.5 text-[12px] font-semibold flex items-center gap-1 transition-all ${
                      blockCategory === "study"
                        ? "bg-[#F59E0B] text-stone-950 font-bold"
                        : "text-stone-300 hover:text-amber-200"
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Belajar
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlockCategory("personal")}
                    className={`rounded-full px-3 py-1.5 text-[12px] font-semibold flex items-center gap-1 transition-all ${
                      blockCategory === "personal"
                        ? "bg-emerald-400 text-stone-950 font-bold"
                        : "text-stone-300 hover:text-emerald-200"
                    }`}
                  >
                    <Coffee className="h-3.5 w-3.5" />
                    Pribadi
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={!blockTitle.trim()}
                  className="rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 disabled:opacity-45 text-stone-950 px-4 py-2 text-xs font-bold flex items-center gap-1 shrink-0 transition-all active:scale-[0.95]"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.75]" />
                  <span>Jadwalkan</span>
                </button>
              </div>
            </form>

            {/* Clean Sculpted Timeline */}
            {displayedHours.length === 0 ? (
              <div className="rounded-[28px] border border-dashed border-amber-200/20 bg-black/30 px-5 py-9 text-center space-y-1.5">
                <p className="text-sm font-semibold text-amber-100">
                  Belum ada jadwal yang terisi hari ini
                </p>
                <p className="text-[13px] text-stone-400">
                  Pilih jam &amp; isi kegiatan di atas — atau pindah ke{" "}
                  <button
                    type="button"
                    onClick={() => setTimelineMode("all")}
                    className="text-amber-300 underline font-semibold"
                  >
                    Semua 04–23
                  </button>
                  .
                </p>
              </div>
            ) : (
              <div className="night-glass-card rounded-[32px] p-3 sm:p-4 divide-y divide-white/[0.07]">
                {displayedHours.map((hour) => {
                  const slotBlocks = blocksByHour.get(hour) ?? [];
                  const isCurrentHour = activeDay.currentHour === hour;
                  const isPastHour = activeDay.currentHour > hour;

                  return (
                    <div
                      key={hour}
                      className={`py-2.5 px-2 sm:px-3 flex items-start sm:items-center gap-3 rounded-2xl transition-colors ${
                        isCurrentHour
                          ? "bg-amber-500/12 ring-1 ring-inset ring-amber-400/40"
                          : ""
                      }`}
                    >
                      {/* Time Marker */}
                      <button
                        type="button"
                        onClick={() => {
                          setBlockHour(hour);
                          blockInputRef.current?.focus();
                        }}
                        className="w-16 sm:w-20 shrink-0 text-left flex flex-col items-start pt-0.5 sm:pt-0 group"
                        title={`Isi jadwal jam ${formatHourSlot(hour)}`}
                      >
                        <span
                          className={`text-xs font-bold tabular-nums ${
                            isCurrentHour
                              ? "text-[#F59E0B]"
                              : isPastHour
                                ? "text-stone-500"
                                : "text-amber-100 group-hover:text-[#F59E0B]"
                          }`}
                        >
                          {formatHourSlot(hour)}
                        </span>
                        {isCurrentHour && (
                          <span className="mt-0.5 rounded-full bg-[#F59E0B] text-stone-950 px-1.5 py-0.2 text-[9.5px] font-extrabold uppercase tracking-wider">
                            NOW
                          </span>
                        )}
                      </button>

                      {/* Events or Subtle Tap-to-Add Trigger */}
                      <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:flex-wrap gap-2">
                        {slotBlocks.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setBlockHour(hour);
                              blockInputRef.current?.focus();
                            }}
                            className="text-left text-[12.5px] text-stone-500 hover:text-amber-200 py-0.5 transition-colors"
                          >
                            + Tambah kegiatan
                          </button>
                        ) : (
                          slotBlocks.map((block) => {
                            const catMeta = BLOCK_CATEGORY_META[block.category];
                            return (
                              <div
                                key={block.id}
                                className={`relative overflow-hidden flex-1 min-w-0 sm:min-w-[200px] rounded-tl-[8px] rounded-bl-[8px] rounded-tr-[20px] rounded-br-[20px] border pl-3.5 pr-2 py-2 flex items-center justify-between gap-2 ${catMeta.cardClass}`}
                              >
                                <span
                                  aria-hidden="true"
                                  className="absolute inset-y-0 left-0 w-1"
                                  style={{
                                    backgroundColor: catMeta.spineColor,
                                  }}
                                />

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleTimeBlock(block.id)
                                  }
                                  className="flex items-center gap-2 text-left min-w-0 flex-1"
                                >
                                  {block.completed ? (
                                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                                  ) : (
                                    <Circle className="h-4 w-4 text-stone-300 shrink-0" />
                                  )}
                                  <span
                                    className={`text-xs font-semibold truncate ${
                                      block.completed
                                        ? "line-through text-stone-500"
                                        : "text-amber-50"
                                    }`}
                                  >
                                    {block.title}
                                  </span>
                                </button>

                                <div className="flex items-center gap-1 shrink-0">
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold border ${catMeta.pillClass}`}
                                  >
                                    {catMeta.shortLabel}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteTimeBlock(block.id)
                                    }
                                    className="h-7 w-7 rounded-full flex items-center justify-center text-stone-400 hover:text-rose-300 transition-colors"
                                    aria-label="Hapus time block"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : tab === "weekly" ? (
        /* Target Mingguan — Open Editorial + Medallion + Floating Tickets */
        <section className="space-y-5">
          <div className="flex items-center justify-between gap-3 px-1">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300/85">
                Weekly Milestones • {weekStart}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-amber-50 drop-shadow-[0_1px_8px_rgba(0,0,0,0.65)] mt-0.5">
                Target Mingguan
              </h2>
              <p className="text-[12.5px] text-stone-300/85 mt-0.5 tabular-nums">
                {weeklyDoneCount} dari {weeklyGoals.length} target tercapai
              </p>
            </div>

            {/* Circular Weekly Progress Medallion */}
            <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
              <svg className="h-16 w-16 -rotate-90" viewBox="0 0 56 56">
                <circle
                  cx="28"
                  cy="28"
                  r={weeklyRingR}
                  fill="rgba(0,0,0,0.4)"
                  stroke="rgba(255,255,255,0.10)"
                  strokeWidth="4"
                />
                <circle
                  cx="28"
                  cy="28"
                  r={weeklyRingR}
                  fill="none"
                  stroke={weeklyPercent === 100 ? "#34D399" : "#F59E0B"}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={weeklyRingCirc}
                  strokeDashoffset={weeklyRingOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute text-xs font-extrabold text-amber-50 tabular-nums">
                {weeklyPercent}%
              </span>
            </div>
          </div>

          <form
            onSubmit={handleAddTask}
            className="night-glass-card rounded-full p-1.5 pl-4 flex items-center gap-2 border-amber-200/20"
          >
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Tulis pencapaian utama minggu ini..."
              className="flex-1 min-w-0 bg-transparent text-xs text-amber-50 placeholder:text-stone-400 focus:outline-none"
            />
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
              aria-label="Prioritas target mingguan"
              className="rounded-full bg-black/45 border border-white/10 px-2.5 py-1.5 text-[11.5px] font-semibold text-amber-100 [color-scheme:dark]"
            >
              <option value="high" className="bg-[#1C1410]">
                Tinggi
              </option>
              <option value="medium" className="bg-[#1C1410]">
                Sedang
              </option>
              <option value="low" className="bg-[#1C1410]">
                Santai
              </option>
            </select>
            <button
              type="submit"
              disabled={!taskTitle.trim()}
              aria-label="Tambah target mingguan"
              className="h-9 w-9 rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 disabled:opacity-45 text-stone-950 flex items-center justify-center shrink-0 transition-transform active:scale-[0.93]"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" />
            </button>
          </form>

          {weeklyGoals.length === 0 ? (
            <div className="rounded-[28px] border border-dashed border-amber-200/20 bg-black/30 px-5 py-10 text-center space-y-1.5">
              <p className="text-sm font-semibold text-amber-100">
                Belum ada target mingguan
              </p>
              <p className="text-[13px] text-stone-300/80 max-w-[260px] mx-auto">
                Tentukan 2–3 pencapaian utama yang ingin kamu tuntaskan minggu ini.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {weeklyGoals.map((goal) => {
                const done = goal.status === "done";
                const meta = PRIORITY_META[goal.priority];
                return (
                  <div
                    key={goal.id}
                    className={`night-glass-card rounded-[24px] px-4 py-3.5 flex items-center justify-between gap-3 ${
                      done ? "opacity-75" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask(goal.id)}
                      className="flex items-center gap-3 text-left flex-1 min-w-0"
                    >
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="h-5 w-5 text-stone-500 shrink-0" />
                      )}
                      <span
                        className={`text-sm font-semibold truncate ${
                          done ? "line-through text-stone-500" : "text-amber-50"
                        }`}
                      >
                        {goal.title}
                      </span>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteTask(goal.id)}
                        className="h-8 w-8 rounded-full flex items-center justify-center text-stone-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
                        aria-label="Hapus target mingguan"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <WeeklyReviewSection weekStart={weekStart} />
      )}
    </div>
  );
}
