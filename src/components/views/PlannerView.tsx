"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookHeart,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  Coffee,
  Compass,
  Plus,
  Repeat,
  Target,
  Trash2,
} from "lucide-react";
import { WeeklyReviewSection } from "@/components/planner/WeeklyReviewSection";
import { ZEN_CELEBRATE_EVENT } from "@/components/ui/ZenCelebrationOverlay";
import { hapticTap } from "@/lib/haptics";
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
    pillClass: "bg-amber-500/20 text-amber-200 border-amber-300/40",
    cardClass: "bg-black/30 border-amber-300/25",
  },
  personal: {
    label: "Santai / Pribadi",
    shortLabel: "Pribadi",
    spineColor: "#34D399",
    pillClass: "bg-emerald-500/20 text-emerald-200 border-emerald-300/35",
    cardClass: "bg-black/30 border-emerald-300/25",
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
    hapticTap();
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

          {/* Single-Row Mobile Segmented Capsule Tabs with Icons */}
          <div className="grid grid-cols-3 sm:inline-flex gap-1 rounded-full bg-black/40 border border-white/14 p-1">
            {(
              [
                {
                  id: "daily",
                  label: "Harian",
                  icon: CalendarClock,
                },
                {
                  id: "weekly",
                  label: "Mingguan",
                  icon: Compass,
                },
                {
                  id: "review",
                  label: "Evaluasi",
                  icon: BookHeart,
                },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-[0.96] ${
                    active
                      ? "bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 text-stone-950 font-bold shadow-[0_4px_14px_-4px_rgba(245,158,11,0.6)]"
                      : "text-stone-200 hover:text-amber-100"
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active ? "text-stone-950" : "text-amber-300/85"
                    }`}
                  />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {tab === "daily" ? (
        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-6 items-start">
          {/* Mobile: Below Time-Blocking | Laptop: Sticky Right Sidebar (Top 3 + Rutinitas) */}
          <div className="order-2 lg:col-span-5 lg:sticky lg:top-20 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-5 items-start w-full">
            {/* Prioritas Utama (Top 3) — Sleek Zen Glass Clipboard */}
            <section className="relative pt-2.5">
              {/* Minimal Metallic Clipboard Clip */}
              <div
                aria-hidden="true"
                className="mx-auto -mb-3 relative z-10 h-5 w-20 rounded-full bg-gradient-to-b from-amber-200/35 via-black/85 to-black/90 border border-amber-200/45 shadow-[0_6px_14px_rgba(0,0,0,0.6)] flex items-center justify-center"
              >
                <span className="h-1.5 w-8 rounded-full bg-amber-200/45" />
              </div>

              <div className="rounded-[26px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] pt-6 pb-4 px-4 sm:px-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-9 w-9 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
                      <Target className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-200/80">
                        Papan Prioritas
                      </p>
                      <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-tight truncate">
                        Prioritas Utama (Top 3)
                      </h2>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums border shrink-0 ${
                      top3Full
                        ? "bg-amber-500/20 text-amber-200 border-amber-300/45"
                        : "bg-black/35 text-stone-200 border-white/14"
                    }`}
                  >
                    {dailyTop3.filter((t) => t.status === "done").length}/
                    {MAX_DAILY_TOP_3} selesai
                  </span>
                </div>

                {/* Translucent Zen Pill Composer */}
                <form
                  onSubmit={handleAddTask}
                  className="rounded-full bg-black/35 border border-white/14 focus-within:border-amber-300/45 p-1 pl-3.5 flex items-center gap-1.5 transition-colors"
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
                    className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder:text-stone-400 focus:outline-none disabled:opacity-50"
                  />
                  <select
                    value={taskPriority}
                    onChange={(e) =>
                      setTaskPriority(e.target.value as TaskPriority)
                    }
                    disabled={top3Full}
                    aria-label="Prioritas tugas"
                    className="rounded-full bg-black/45 border border-white/12 px-2.5 py-1 text-[11.5px] font-semibold text-amber-100 focus:outline-none disabled:opacity-50 [color-scheme:dark]"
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
                    className="h-8 w-8 rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 disabled:opacity-45 text-stone-950 flex items-center justify-center shrink-0 transition-transform active:scale-[0.93]"
                  >
                    <Plus className="h-4 w-4 stroke-[2.75]" />
                  </button>
                </form>

                {/* Floating Translucent Priority Rows */}
                {dailyTop3.length === 0 ? (
                  <div className="rounded-[22px] border border-dashed border-amber-200/20 bg-black/22 px-4 py-7 flex flex-col items-center justify-center text-center gap-1.5">
                    <p className="text-xs font-semibold text-white">
                      Tentukan 3 prioritas utama hari ini
                    </p>
                    <p className="text-[12px] text-stone-300/80 max-w-[260px] leading-relaxed">
                      Fokus pada maksimal 3 tugas paling berdampak — otomatis dikirim di Ringkasan Pagi Telegram pukul 07:00.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {dailyTop3.map((task, idx) => {
                      const done = task.status === "done";
                      const meta = PRIORITY_META[task.priority];
                      return (
                        <div
                          key={task.id}
                          className={`rounded-[20px] bg-black/26 border px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-all ${
                            done
                              ? "opacity-75 border-emerald-300/25"
                              : "border-white/12 hover:border-amber-300/40"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              const doneNow = dailyTop3.filter(
                                (t) => t.status === "done"
                              ).length;
                              if (
                                !done &&
                                dailyTop3.length > 0 &&
                                doneNow + 1 >= dailyTop3.length
                              ) {
                                window.dispatchEvent(
                                  new Event(ZEN_CELEBRATE_EVENT)
                                );
                              }
                              hapticTap();
                              void toggleTask(task.id);
                            }}
                            className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                          >
                            <span
                              className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 border transition-all tabular-nums ${
                                done
                                  ? "bg-emerald-500/20 border-emerald-300/50 text-emerald-300"
                                  : "bg-amber-500/20 border-amber-300/45 text-amber-200"
                              }`}
                            >
                              {done ? (
                                <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                              ) : (
                                idx + 1
                              )}
                            </span>
                            <div className="min-w-0">
                              <p
                                className={`text-xs sm:text-sm font-semibold truncate leading-snug ${
                                  done
                                    ? "line-through text-stone-400"
                                    : "text-white"
                                }`}
                              >
                                {task.title}
                              </p>
                              <span
                                className={`inline-block mt-0.5 rounded-full border px-2 py-0.2 text-[10.5px] font-semibold ${meta.badgeClass}`}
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
                              className="h-7 px-2.5 rounded-full bg-black/35 hover:bg-amber-500/20 border border-white/14 hover:border-amber-300/40 text-[11px] font-semibold text-amber-100 inline-flex items-center gap-1 transition-all active:scale-[0.95]"
                            >
                              <CalendarClock className="h-3 w-3 text-[#F59E0B]" />
                              <span className="hidden sm:inline">Jadwalkan</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteTask(task.id);
                                toast("Tugas dihapus.", "info");
                              }}
                              className="h-7 w-7 rounded-full flex items-center justify-center text-stone-300/75 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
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
              </div>
            </section>

            {/* Rutinitas Harian — Featherlight Zen Ritual Journal */}
            <section className="pt-2.5 lg:pt-0">
              <div className="relative overflow-hidden rounded-tl-[12px] rounded-bl-[12px] rounded-tr-[26px] rounded-br-[26px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] p-4 sm:p-5 pl-5 sm:pl-6 space-y-3.5">
                {/* Glowing Amber-Emerald Bookmark Spine */}
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-amber-300 via-[#F59E0B] to-emerald-400/70 shadow-[0_0_12px_rgba(245,158,11,0.5)]"
                />

                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-9 w-9 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
                      <Repeat className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-200/80">
                        Jurnal Ritual
                      </p>
                      <h2 className="font-display text-lg font-bold text-white leading-tight truncate">
                        Rutinitas Harian
                      </h2>
                      <p className="text-[11px] text-stone-300/80 tabular-nums">
                        {routineDoneCount}/{visibleRoutines.length || MAX_DAILY_ROUTINES} tuntas • reset harian
                      </p>
                    </div>
                  </div>

                  {/* Custom Circular Habit Progress Medallion */}
                  <div className="relative h-13 w-13 shrink-0 flex items-center justify-center">
                    <svg className="h-13 w-13 -rotate-90" viewBox="0 0 48 48">
                      <circle
                        cx="24"
                        cy="24"
                        r={habitRingR}
                        fill="rgba(12,8,6,0.45)"
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth="3.2"
                      />
                      <circle
                        cx="24"
                        cy="24"
                        r={habitRingR}
                        fill="none"
                        stroke={routinePercent === 100 ? "#34D399" : "#F59E0B"}
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeDasharray={habitRingCirc}
                        strokeDashoffset={habitRingOffset}
                        className="transition-all duration-500"
                      />
                    </svg>
                    <span className="absolute text-[11px] font-extrabold text-white tabular-nums">
                      {routinePercent}%
                    </span>
                  </div>
                </div>

                {/* Compact Capsule Habit Composer */}
                <form
                  onSubmit={handleAddRoutine}
                  className="rounded-full bg-black/35 border border-white/14 focus-within:border-amber-300/45 p-1 pl-3.5 flex items-center gap-1.5 transition-colors"
                >
                  <input
                    type="text"
                    value={routineTitle}
                    onChange={(e) => setRoutineTitle(e.target.value)}
                    disabled={routinesFull}
                    placeholder={
                      routinesFull ? "Maks 5 rutinitas tercapai" : "Kebiasaan harian..."
                    }
                    className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder:text-stone-400 focus:outline-none disabled:opacity-50"
                  />
                  <select
                    value={routineSlot}
                    onChange={(e) => setRoutineSlot(e.target.value)}
                    disabled={routinesFull}
                    aria-label="Waktu rutinitas"
                    className="rounded-full bg-black/45 border border-white/12 px-2.5 py-1 text-[11px] text-amber-100 focus:outline-none disabled:opacity-50 [color-scheme:dark]"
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
                    className="h-8 w-8 rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 disabled:opacity-45 text-stone-950 flex items-center justify-center shrink-0 transition-transform active:scale-[0.93]"
                  >
                    <Plus className="h-4 w-4 stroke-[2.75]" />
                  </button>
                </form>

                {/* Pill Habit Rows */}
                {visibleRoutines.length === 0 ? (
                  <div className="rounded-[20px] border border-dashed border-white/15 bg-black/22 px-4 py-6 text-center">
                    <p className="text-xs font-medium text-stone-200/85">
                      Tambahkan hingga 5 kebiasaan inti harianmu.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {visibleRoutines.map((rt) => {
                      const checked = doneTodayRoutineIds.has(rt.id);
                      return (
                        <div
                          key={rt.id}
                          className={`rounded-full border pl-3 pr-1.5 py-1.5 flex items-center justify-between gap-2 transition-all ${
                            checked
                              ? "bg-emerald-500/15 border-emerald-300/35"
                              : "bg-black/26 border-white/12 hover:border-amber-300/35"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                !checked &&
                                visibleRoutines.length > 0 &&
                                routineDoneCount + 1 >= visibleRoutines.length
                              ) {
                                window.dispatchEvent(
                                  new Event(ZEN_CELEBRATE_EVENT)
                                );
                              }
                              hapticTap();
                              void toggleRoutineToday(rt.id, today);
                            }}
                            className="flex items-center gap-2 text-left flex-1 min-w-0"
                          >
                            {checked ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                            ) : (
                              <Circle className="h-4 w-4 text-stone-400 shrink-0" />
                            )}
                            <span
                              className={`text-xs font-medium truncate ${
                                checked
                                  ? "line-through text-stone-400"
                                  : "text-white"
                              }`}
                            >
                              {rt.title}
                            </span>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <span className="rounded-full bg-black/35 border border-white/10 px-2 py-0.5 text-[10.5px] text-stone-200/90">
                              {rt.time_slot}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                deleteRoutine(rt.id);
                                toast("Rutinitas dihapus.", "info");
                              }}
                              className="h-7 w-7 rounded-full flex items-center justify-center text-stone-300/75 hover:text-rose-300 transition-colors"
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
              </div>
            </section>
          </div>

          {/* Mobile: FIRST on top | Laptop: Left 7-Column Desk Calendar Studio */}
          <section
            id="planner-timeblock"
            className="order-1 lg:col-span-7 w-full space-y-3.5 scroll-mt-20"
          >
            {/* Open Zen Header + Smart Timeline View Pills */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="h-9 w-9 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
                  <CalendarClock className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-200/80">
                    Agenda Harian • 04:00 – 23:00
                  </p>
                  <div className="flex items-center gap-2 flex-wrap mt-0.5">
                    <h2 className="font-display text-lg sm:text-xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
                      Jadwal Time-Blocking
                    </h2>
                    <span className="rounded-full bg-black/40 border border-amber-300/35 px-2 py-0.5 text-[11px] font-semibold text-amber-200 tabular-nums">
                      {timeBlocks.filter((b) => b.category === "study").length}{" "}
                      Belajar
                    </span>
                    <span className="rounded-full bg-black/40 border border-emerald-300/35 px-2 py-0.5 text-[11px] font-semibold text-emerald-200 tabular-nums">
                      {timeBlocks.filter((b) => b.category === "personal").length}{" "}
                      Pribadi
                    </span>
                  </div>
                </div>
              </div>

              {/* Mobile-Saving Timeline Filter Pills */}
              <div className="inline-flex items-center gap-1 rounded-full bg-black/40 border border-white/14 p-1 self-start sm:self-auto">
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
                        ? "bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 text-stone-950 font-bold"
                        : "text-stone-200 hover:text-amber-100"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Featherlight Translucent Time-Block Composer */}
            <form
              onSubmit={handleAddTimeBlock}
              className="rounded-[24px] bg-black/32 border border-white/14 border-t-amber-200/25 shadow-[0_14px_36px_-18px_rgba(0,0,0,0.8)] p-3 sm:p-3.5 flex flex-col md:flex-row gap-2 items-stretch md:items-center"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <select
                  value={blockHour}
                  onChange={(e) => setBlockHour(Number(e.target.value))}
                  aria-label="Slot jam"
                  className="rounded-full bg-black/45 border border-white/15 px-3 py-2 text-xs font-bold text-amber-200 tabular-nums focus:outline-none focus:border-[#F59E0B] [color-scheme:dark] shrink-0"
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
                  className="flex-1 min-w-0 rounded-full bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-[#F59E0B]"
                />
              </div>

              <div className="flex items-center gap-2 justify-between md:justify-end">
                <div className="inline-flex rounded-full bg-black/45 border border-white/14 p-0.5">
                  <button
                    type="button"
                    onClick={() => setBlockCategory("study")}
                    className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold flex items-center gap-1 transition-all ${
                      blockCategory === "study"
                        ? "bg-[#F59E0B] text-stone-950 font-bold"
                        : "text-stone-200 hover:text-amber-200"
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Belajar
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlockCategory("personal")}
                    className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold flex items-center gap-1 transition-all ${
                      blockCategory === "personal"
                        ? "bg-emerald-400 text-stone-950 font-bold"
                        : "text-stone-200 hover:text-emerald-200"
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

            {/* Tactile Zen Desk Calendar Timeline */}
            {displayedHours.length === 0 ? (
              <div className="rounded-[26px] border border-dashed border-amber-200/25 bg-black/25 px-5 py-8 text-center space-y-1.5">
                <p className="text-sm font-semibold text-white">
                  Belum ada jadwal yang terisi hari ini
                </p>
                <p className="text-[12.5px] text-stone-300/80">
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
              <div className="relative mt-2.5 rounded-[26px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] pt-5 pb-3 px-3 sm:px-4">
                {/* Minimalist Desk Calendar Wire-Ring Binder Loops */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2.5 inset-x-8 sm:inset-x-14 flex items-center justify-between"
                >
                  {[0, 1, 2, 3, 4, 5].map((ring) => (
                    <span key={ring} className="flex flex-col items-center">
                      <span className="h-3.5 w-1.5 rounded-full bg-gradient-to-b from-amber-200/70 via-amber-400/40 to-black/80 border border-amber-200/45" />
                      <span className="-mt-1 h-1.5 w-1.5 rounded-full bg-black/85 border border-white/20" />
                    </span>
                  ))}
                </div>

                {/* Subtle Perforated Calendar Header Tear Line */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none mb-2 border-t border-dashed border-amber-200/18"
                />

                <div className="divide-y divide-white/[0.08]">
                  {displayedHours.map((hour) => {
                    const slotBlocks = blocksByHour.get(hour) ?? [];
                    const isCurrentHour = activeDay.currentHour === hour;
                    const isPastHour = activeDay.currentHour > hour;

                    return (
                      <div
                        key={hour}
                        className={`py-2 px-2 sm:px-3 flex items-start sm:items-center gap-3 rounded-2xl transition-colors ${
                          isCurrentHour
                            ? "bg-amber-500/14 ring-1 ring-inset ring-amber-300/45"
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
                          className="w-15 sm:w-18 shrink-0 text-left flex flex-col items-start pt-0.5 sm:pt-0 group"
                          title={`Isi jadwal jam ${formatHourSlot(hour)}`}
                        >
                          <span
                            className={`text-xs font-bold tabular-nums ${
                              isCurrentHour
                                ? "text-[#F59E0B]"
                                : isPastHour
                                  ? "text-stone-400/80"
                                  : "text-white group-hover:text-[#F59E0B]"
                            }`}
                          >
                            {formatHourSlot(hour)}
                          </span>
                          {isCurrentHour && (
                            <span className="mt-0.5 rounded-full bg-[#F59E0B] text-stone-950 px-1.5 py-0.2 text-[9px] font-extrabold uppercase tracking-wider">
                              NOW
                            </span>
                          )}
                        </button>

                        {/* Events or Subtle Tap-to-Add Trigger */}
                        <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:flex-wrap gap-1.5">
                          {slotBlocks.length === 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setBlockHour(hour);
                                blockInputRef.current?.focus();
                              }}
                              className="text-left text-[12px] text-stone-400/85 hover:text-amber-200 py-0.5 transition-colors"
                            >
                              + Tambah kegiatan
                            </button>
                          ) : (
                            slotBlocks.map((block) => {
                              const catMeta =
                                BLOCK_CATEGORY_META[block.category];
                              return (
                                <div
                                  key={block.id}
                                  className={`relative overflow-hidden flex-1 min-w-0 sm:min-w-[200px] rounded-tl-[8px] rounded-bl-[8px] rounded-tr-[18px] rounded-br-[18px] border pl-3.5 pr-1.5 py-1.5 flex items-center justify-between gap-2 ${catMeta.cardClass}`}
                                >
                                  <span
                                    aria-hidden="true"
                                    className="absolute inset-y-0 left-0 w-1"
                                    style={{
                                      backgroundColor: catMeta.spineColor,
                                      boxShadow: `0 0 8px ${catMeta.spineColor}88`,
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
                                          ? "line-through text-stone-400"
                                          : "text-white"
                                      }`}
                                    >
                                      {block.title}
                                    </span>
                                  </button>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <span
                                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border ${catMeta.pillClass}`}
                                    >
                                      {catMeta.shortLabel}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteTimeBlock(block.id)
                                      }
                                      className="h-7 w-7 rounded-full flex items-center justify-center text-stone-300/75 hover:text-rose-300 transition-colors"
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
              </div>
            )}
          </section>
        </div>
      ) : tab === "weekly" ? (
        /* Target Mingguan — Mobile 1-Col | Laptop 2-Column Split (Summary+Form Left, Goals Right) */
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-4">
          <div className="rounded-[26px] bg-black/28 border border-white/14 border-t-amber-200/25 shadow-[0_16px_42px_-20px_rgba(0,0,0,0.8)] p-4 sm:p-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="h-10 w-10 rounded-full bg-amber-500/18 border border-amber-300/35 text-amber-200 flex items-center justify-center shrink-0">
                <Compass className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-amber-200/80">
                  Misi Mingguan • {weekStart}
                </p>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white leading-tight truncate">
                  Target Mingguan
                </h2>
                <p className="text-[12px] text-stone-300/85 tabular-nums">
                  {weeklyDoneCount} dari {weeklyGoals.length} target tercapai
                </p>
              </div>
            </div>

            {/* Circular Weekly Progress Medallion */}
            <div className="relative h-15 w-15 shrink-0 flex items-center justify-center">
              <svg className="h-15 w-15 -rotate-90" viewBox="0 0 56 56">
                <circle
                  cx="28"
                  cy="28"
                  r={weeklyRingR}
                  fill="rgba(12,8,6,0.45)"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="3.8"
                />
                <circle
                  cx="28"
                  cy="28"
                  r={weeklyRingR}
                  fill="none"
                  stroke={weeklyPercent === 100 ? "#34D399" : "#F59E0B"}
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  strokeDasharray={weeklyRingCirc}
                  strokeDashoffset={weeklyRingOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute text-xs font-extrabold text-white tabular-nums">
                {weeklyPercent}%
              </span>
            </div>
          </div>

          <form
            onSubmit={handleAddTask}
            className="rounded-full bg-black/35 border border-white/14 border-t-amber-200/25 focus-within:border-amber-300/45 p-1.5 pl-4 flex items-center gap-2 transition-colors"
          >
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Tulis pencapaian utama minggu ini..."
              className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder:text-stone-400 focus:outline-none"
            />
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
              aria-label="Prioritas target mingguan"
              className="rounded-full bg-black/45 border border-white/12 px-2.5 py-1.5 text-[11.5px] font-semibold text-amber-100 [color-scheme:dark]"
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
          </div>

          <div className="lg:col-span-7">
          {weeklyGoals.length === 0 ? (
            <div className="rounded-[26px] border border-dashed border-amber-200/25 bg-black/25 px-5 py-9 text-center space-y-1.5">
              <p className="text-sm font-semibold text-white">
                Belum ada target mingguan
              </p>
              <p className="text-[12.5px] text-stone-300/80 max-w-[260px] mx-auto">
                Tentukan 2–3 pencapaian utama yang ingin kamu tuntaskan minggu ini.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {weeklyGoals.map((goal) => {
                const done = goal.status === "done";
                const meta = PRIORITY_META[goal.priority];
                return (
                  <div
                    key={goal.id}
                    className={`rounded-[22px] bg-black/28 border px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                      done
                        ? "opacity-75 border-emerald-300/25"
                        : "border-white/14 hover:border-amber-300/40"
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
                        <Circle className="h-5 w-5 text-stone-400 shrink-0" />
                      )}
                      <span
                        className={`text-sm font-semibold truncate ${
                          done ? "line-through text-stone-400" : "text-white"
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
                        className="h-8 w-8 rounded-full flex items-center justify-center text-stone-300/75 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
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
          </div>
        </section>
      ) : (
        <WeeklyReviewSection weekStart={weekStart} />
      )}
    </div>
  );
}
