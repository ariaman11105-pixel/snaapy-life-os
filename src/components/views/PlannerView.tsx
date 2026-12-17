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
    spineColor: "#FBBF24",
    pillClass: "bg-amber-400/20 text-amber-100 border-amber-300/45",
    cardClass:
      "bg-gradient-to-r from-amber-950/48 via-black/52 to-orange-950/32 border-amber-300/35",
  },
  personal: {
    label: "Santai / Pribadi",
    shortLabel: "Pribadi",
    spineColor: "#34D399",
    pillClass: "bg-emerald-400/20 text-emerald-100 border-emerald-300/45",
    cardClass:
      "bg-gradient-to-r from-emerald-950/46 via-black/52 to-teal-950/32 border-emerald-300/35",
  },
};

const ROUTINE_SLOT_STYLES: Record<string, string> = {
  Pagi: "bg-amber-400/20 border-amber-300/45 text-amber-100",
  Siang: "bg-sky-400/20 border-sky-300/45 text-sky-100",
  Sore: "bg-orange-400/20 border-orange-300/45 text-orange-100",
  Malam: "bg-violet-400/20 border-violet-300/45 text-violet-100",
};

const ROMAN_RANKS = ["I", "II", "III"] as const;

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
    <div className="space-y-6 sm:space-y-7 stagger-children">
      {/* Open Editorial Masthead — Clean & Bright Sky-Gold (tanpa subtitle "Prioritas inti...") */}
      <header className="space-y-4 pb-4 border-b border-sky-200/18">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-2xl sm:text-[30px] font-bold bg-gradient-to-r from-sky-200 via-cyan-100 to-amber-200 bg-clip-text text-transparent drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)] leading-tight">
              Rencana &amp; Jadwal
            </h1>
            {/* Live Active Time Horology Telemetry Pill */}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-950/55 via-black/55 to-amber-950/40 border border-sky-300/35 px-3 py-1 text-[12px] font-semibold text-sky-100 tabular-nums shadow-[0_6px_18px_-8px_rgba(56,189,248,0.45)]">
              <svg className="h-5 w-5 -rotate-90 shrink-0" viewBox="0 0 22 22">
                <circle
                  cx="11"
                  cy="11"
                  r={dayRingR}
                  fill="none"
                  stroke="rgba(186,230,253,0.18)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="11"
                  cy="11"
                  r={dayRingR}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={dayRingCirc}
                  strokeDashoffset={dayRingOffset}
                />
              </svg>
              <span className="text-sky-200 font-extrabold">
                {activeDay.clockLabel}
              </span>
              <span className="text-sky-300/45">•</span>
              <span className="text-amber-100/90">
                {activeDay.remainingScheduleMinutes > 0
                  ? `Sisa ${formatRemainingHM(activeDay.remainingScheduleMinutes)}`
                  : "Selesai hari ini"}
              </span>
            </span>
          </div>

          {/* Executive Jewel-Glass Segmented Capsule Switcher (Harian • Mingguan • Evaluasi) */}
          <div className="grid grid-cols-3 sm:inline-flex gap-1 rounded-full bg-gradient-to-b from-white/[0.08] via-black/60 to-black/75 border border-t-amber-200/30 border-x-white/15 border-b-white/10 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_28px_-10px_rgba(0,0,0,0.85)]">
            {(
              [
                {
                  id: "daily",
                  label: "Harian",
                  icon: CalendarClock,
                  activeClass:
                    "bg-gradient-to-r from-sky-400/30 via-cyan-300/22 to-amber-300/25 border-sky-200/60 text-sky-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_0_18px_-4px_rgba(56,189,248,0.55)]",
                  iconActiveClass: "text-sky-200",
                  iconIdleClass: "text-sky-300/75",
                  dotClass: "bg-sky-300",
                },
                {
                  id: "weekly",
                  label: "Mingguan",
                  icon: Compass,
                  activeClass:
                    "bg-gradient-to-r from-violet-400/30 via-fuchsia-300/22 to-indigo-400/25 border-violet-200/60 text-violet-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_0_18px_-4px_rgba(167,139,250,0.55)]",
                  iconActiveClass: "text-violet-200",
                  iconIdleClass: "text-violet-300/75",
                  dotClass: "bg-violet-300",
                },
                {
                  id: "review",
                  label: "Evaluasi",
                  icon: BookHeart,
                  activeClass:
                    "bg-gradient-to-r from-rose-400/30 via-pink-300/22 to-amber-300/25 border-rose-200/60 text-rose-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_0_18px_-4px_rgba(251,113,133,0.55)]",
                  iconActiveClass: "text-rose-200",
                  iconIdleClass: "text-rose-300/75",
                  dotClass: "bg-rose-300",
                },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setTab(t.id);
                  }}
                  className={`relative rounded-full px-3.5 py-2 text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all duration-200 active:scale-[0.96] ${
                    active
                      ? `${t.activeClass} font-bold`
                      : "border-transparent text-stone-300 hover:text-white hover:bg-white/[0.06]"
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active ? t.iconActiveClass : t.iconIdleClass
                    }`}
                  />
                  <span>{t.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${t.dotClass} shadow-[0_0_8px_currentColor]`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {tab === "daily" ? (
        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-7 items-start">
          {/* Mobile: Below Time-Blocking | Laptop: Sticky Right Open-Air Column (Top 3 + Rutinitas) */}
          <div className="order-2 lg:col-span-5 lg:sticky lg:top-20 lg:border-l lg:border-white/10 lg:pl-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-6 items-start w-full">
            {/* Top 3 Priority — Bespoke Luxury Coral-Gold Filigree Plaques (tanpa "Fokus Inti") */}
            <section className="space-y-3.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-9 w-9 rounded-full bg-gradient-to-br from-rose-400/28 to-amber-400/18 border border-rose-300/45 text-rose-200 flex items-center justify-center shrink-0 shadow-[0_0_16px_-4px_rgba(251,113,133,0.5)]">
                    <Target className="h-4 w-4" />
                  </span>
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className="font-display text-lg sm:text-xl font-bold bg-gradient-to-r from-rose-200 via-orange-200 to-amber-100 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] leading-tight truncate">
                      Top 3 Priority
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums border shrink-0 ${
                        top3Full
                          ? "bg-rose-500/25 text-rose-100 border-rose-300/50"
                          : "bg-rose-950/50 text-rose-200 border-rose-300/35"
                      }`}
                    >
                      {dailyTop3.filter((t) => t.status === "done").length}/
                      {MAX_DAILY_TOP_3}
                    </span>
                  </div>
                </div>
              </div>

              {/* Luxury Coral-Obsidian Capsule Composer */}
              <form
                onSubmit={handleAddTask}
                className="rounded-full bg-gradient-to-r from-rose-950/45 via-black/50 to-orange-950/32 border border-rose-300/30 focus-within:border-rose-200/65 p-1 pl-3.5 flex items-center gap-1.5 transition-colors shadow-[0_10px_26px_-14px_rgba(244,63,94,0.3)]"
              >
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  disabled={top3Full}
                  placeholder={
                    top3Full
                      ? "3/3 prioritas hari ini sudah terisi"
                      : "Tulis 1 dari 3 prioritas terpenting hari ini..."
                  }
                  className="flex-1 min-w-0 bg-transparent text-xs text-rose-50 placeholder:text-rose-200/45 focus:outline-none disabled:opacity-50"
                />
                <select
                  value={taskPriority}
                  onChange={(e) =>
                    setTaskPriority(e.target.value as TaskPriority)
                  }
                  disabled={top3Full}
                  aria-label="Prioritas tugas"
                  className="rounded-full bg-black/55 border border-rose-300/25 px-2.5 py-1 text-[11.5px] font-semibold text-rose-100 focus:outline-none disabled:opacity-50 [color-scheme:dark]"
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
                  className="h-8 w-8 rounded-full bg-gradient-to-b from-rose-200 via-orange-300 to-amber-400 hover:brightness-110 disabled:opacity-45 text-stone-950 flex items-center justify-center shrink-0 shadow-[0_4px_14px_-4px_rgba(251,113,133,0.65)] transition-transform active:scale-[0.93]"
                >
                  <Plus className="h-4 w-4 stroke-[2.75]" />
                </button>
              </form>

              {/* Rare Gilded-Filigree Priority Plaques */}
              {dailyTop3.length === 0 ? (
                <div className="relative overflow-hidden rounded-tr-[22px] rounded-bl-[22px] rounded-tl-[8px] rounded-br-[8px] border border-dashed border-rose-300/32 bg-gradient-to-r from-rose-950/32 via-black/40 to-orange-950/24 px-4 py-3.5 text-center">
                  <p className="font-display italic text-xs text-rose-100/90">
                    Tentukan 3 prioritas utama — otomatis ikut terkirim di Ringkasan Pagi 07:00.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {dailyTop3.map((task, idx) => {
                    const done = task.status === "done";
                    const meta = PRIORITY_META[task.priority];
                    const roman = ROMAN_RANKS[idx] ?? String(idx + 1);
                    return (
                      <div
                        key={task.id}
                        className={`relative overflow-hidden rounded-tr-[22px] rounded-bl-[22px] rounded-tl-[8px] rounded-br-[8px] border px-3.5 py-2.5 flex items-center justify-between gap-2 transition-all ${
                          done
                            ? "bg-gradient-to-r from-emerald-950/38 via-black/46 to-teal-950/28 opacity-80 border-emerald-300/35"
                            : "bg-gradient-to-r from-rose-950/46 via-black/52 to-orange-950/32 border-rose-200/30 hover:border-amber-200/55 shadow-[0_12px_28px_-16px_rgba(244,63,94,0.35)]"
                        }`}
                      >
                        {/* Delicate Gilded Foil Filigree Corner Accents */}
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute top-1.5 left-1.5 h-2 w-2 border-t border-l ${
                            done ? "border-emerald-300/60" : "border-amber-200/65"
                          }`}
                        />
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute bottom-1.5 right-1.5 h-2 w-2 border-b border-r ${
                            done ? "border-emerald-300/60" : "border-amber-200/65"
                          }`}
                        />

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
                          className="relative flex items-center gap-3 text-left flex-1 min-w-0"
                        >
                          {/* Double-Bezel Metallic Roman Crest Medallion */}
                          <span
                            className={`h-8 w-8 rounded-full flex items-center justify-center font-display text-xs font-extrabold shrink-0 border ring-1 ring-inset transition-all ${
                              done
                                ? "bg-emerald-500/25 border-emerald-300/55 ring-emerald-200/30 text-emerald-200 animate-check-pop"
                                : "bg-gradient-to-br from-rose-400/25 via-amber-400/20 to-black/50 border-amber-200/55 ring-white/15 text-amber-100 shadow-[0_0_12px_-3px_rgba(251,191,36,0.5)]"
                            }`}
                          >
                            {done ? (
                              <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                            ) : (
                              roman
                            )}
                          </span>
                          <div className="min-w-0 space-y-0.5">
                            <p
                              className={`text-xs sm:text-[13.5px] font-semibold truncate leading-snug ${
                                done
                                  ? "line-through text-stone-400"
                                  : "text-rose-50"
                              }`}
                            >
                              {task.title}
                            </p>
                            <span
                              className={`inline-block rounded-full border px-2 py-[1px] text-[9.5px] font-bold tracking-wide ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                        </button>

                        <div className="relative flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => sendTop3ToBlock(task.title)}
                            title="Jadwalkan ke Time-Block"
                            aria-label="Jadwalkan ke Time-Block"
                            className="h-7 px-2.5 rounded-full bg-sky-500/18 hover:bg-sky-400/28 border border-sky-300/40 text-[11px] font-semibold text-sky-100 inline-flex items-center gap-1 transition-all active:scale-[0.95]"
                          >
                            <CalendarClock className="h-3 w-3 text-sky-200" />
                            <span className="hidden sm:inline">Jadwalkan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteTask(task.id);
                              toast("Tugas dihapus.", "info");
                            }}
                            className="h-7 w-7 rounded-full flex items-center justify-center text-rose-200/70 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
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

            {/* Rutinitas Harian — Luxury Emerald-Jade Foil Ribbons (tanpa "Ritual Harian", 0/5 di samping judul) */}
            <section className="space-y-3.5 pt-2 lg:pt-4 lg:border-t lg:border-white/10">
              <div className="flex items-center justify-between gap-2.5 px-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-9 w-9 rounded-full bg-gradient-to-br from-emerald-400/28 to-cyan-400/18 border border-emerald-300/45 text-emerald-200 flex items-center justify-center shrink-0 shadow-[0_0_16px_-4px_rgba(52,211,153,0.5)]">
                    <Repeat className="h-4 w-4" />
                  </span>
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className="font-display text-lg sm:text-xl font-bold bg-gradient-to-r from-emerald-200 via-teal-100 to-cyan-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] leading-tight truncate">
                      Rutinitas Harian
                    </h2>
                    <span className="rounded-full bg-emerald-500/22 border border-emerald-300/45 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100 tabular-nums shrink-0">
                      {routineDoneCount}/
                      {visibleRoutines.length || MAX_DAILY_ROUTINES}
                    </span>
                  </div>
                </div>

                {/* Floating Circular Emerald-Cyan Progress Medallion */}
                <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
                  <svg
                    className="h-12 w-12 -rotate-90 drop-shadow-[0_0_14px_rgba(52,211,153,0.45)]"
                    viewBox="0 0 48 48"
                  >
                    <circle
                      cx="24"
                      cy="24"
                      r={habitRingR}
                      fill="rgba(6,24,18,0.65)"
                      stroke="rgba(167,243,208,0.18)"
                      strokeWidth="3.2"
                    />
                    <circle
                      cx="24"
                      cy="24"
                      r={habitRingR}
                      fill="none"
                      stroke={routinePercent === 100 ? "#6EE7B7" : "#2DD4BF"}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeDasharray={habitRingCirc}
                      strokeDashoffset={habitRingOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <span className="absolute text-[10.5px] font-extrabold text-emerald-100 tabular-nums">
                    {routinePercent}%
                  </span>
                </div>
              </div>

              {/* Luxury Emerald-Obsidian Capsule Composer */}
              <form
                onSubmit={handleAddRoutine}
                className="rounded-full bg-gradient-to-r from-emerald-950/45 via-black/50 to-teal-950/32 border border-emerald-300/30 focus-within:border-emerald-200/65 p-1 pl-3.5 flex items-center gap-1.5 transition-colors shadow-[0_10px_26px_-14px_rgba(16,185,129,0.3)]"
              >
                <input
                  type="text"
                  value={routineTitle}
                  onChange={(e) => setRoutineTitle(e.target.value)}
                  disabled={routinesFull}
                  placeholder={
                    routinesFull ? "Maks 5 rutinitas tercapai" : "Kebiasaan harian..."
                  }
                  className="flex-1 min-w-0 bg-transparent text-xs text-emerald-50 placeholder:text-emerald-200/45 focus:outline-none disabled:opacity-50"
                />
                <select
                  value={routineSlot}
                  onChange={(e) => setRoutineSlot(e.target.value)}
                  disabled={routinesFull}
                  aria-label="Waktu rutinitas"
                  className="rounded-full bg-black/55 border border-emerald-300/25 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 focus:outline-none disabled:opacity-50 [color-scheme:dark]"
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
                  className="h-8 w-8 rounded-full bg-gradient-to-b from-emerald-200 via-teal-300 to-cyan-400 hover:brightness-110 disabled:opacity-45 text-stone-950 flex items-center justify-center shrink-0 shadow-[0_4px_14px_-4px_rgba(52,211,153,0.65)] transition-transform active:scale-[0.93]"
                >
                  <Plus className="h-4 w-4 stroke-[2.75]" />
                </button>
              </form>

              {/* Rare Luxury Emerald-Jade Ribbon Strips */}
              {visibleRoutines.length === 0 ? (
                <div className="relative overflow-hidden rounded-tl-[22px] rounded-br-[22px] rounded-tr-[8px] rounded-bl-[8px] border border-dashed border-emerald-300/32 bg-gradient-to-r from-emerald-950/32 via-black/40 to-teal-950/24 px-4 py-3.5 text-center">
                  <p className="font-display italic text-xs text-emerald-100/90">
                    Tambahkan hingga 5 kebiasaan inti harianmu.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {visibleRoutines.map((rt) => {
                    const checked = doneTodayRoutineIds.has(rt.id);
                    const slotStyle =
                      ROUTINE_SLOT_STYLES[rt.time_slot] ??
                      "bg-teal-400/20 border-teal-300/40 text-teal-100";
                    return (
                      <div
                        key={rt.id}
                        className={`relative overflow-hidden rounded-tl-[22px] rounded-br-[22px] rounded-tr-[8px] rounded-bl-[8px] border pl-4 pr-2 py-2.5 flex items-center justify-between gap-2 transition-all ${
                          checked
                            ? "bg-gradient-to-r from-emerald-500/24 via-teal-950/45 to-black/50 border-emerald-300/50 shadow-[0_10px_26px_-14px_rgba(52,211,153,0.4)]"
                            : "bg-gradient-to-r from-emerald-950/44 via-black/52 to-teal-950/32 border-emerald-200/28 hover:border-teal-200/55 shadow-[0_10px_26px_-16px_rgba(20,184,166,0.3)]"
                        }`}
                      >
                        {/* Luminous Jade-Gold Left Ribbon Edge */}
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-y-2 left-1.5 w-[3px] rounded-full ${
                            checked
                              ? "bg-gradient-to-b from-emerald-200 via-emerald-400 to-teal-300 shadow-[0_0_8px_rgba(52,211,153,0.85)]"
                              : "bg-gradient-to-b from-teal-300/75 via-emerald-400/50 to-amber-300/55"
                          }`}
                        />
                        {/* Subtle Corner Foil Accent */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1.5 right-1.5 h-2 w-2 border-t border-r border-teal-200/55"
                        />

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
                          className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                        >
                          {checked ? (
                            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-300 shrink-0 drop-shadow-[0_0_8px_rgba(52,211,153,0.65)] animate-check-pop" />
                          ) : (
                            <Circle className="h-4.5 w-4.5 text-teal-300/80 shrink-0" />
                          )}
                          <span
                            className={`text-xs sm:text-[13px] font-semibold truncate ${
                              checked
                                ? "line-through text-stone-400"
                                : "text-emerald-50"
                            }`}
                          >
                            {rt.title}
                          </span>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${slotStyle}`}
                          >
                            {rt.time_slot}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              deleteRoutine(rt.id);
                              toast("Rutinitas dihapus.", "info");
                            }}
                            className="h-7 w-7 rounded-full flex items-center justify-center text-teal-200/70 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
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

          {/* Mobile: FIRST on top | Laptop: Left 7-Column Luxury Scrollable Horology Timeline */}
          <section
            id="planner-timeblock"
            className="order-1 lg:col-span-7 w-full space-y-3.5 scroll-mt-20"
          >
            {/* Open Editorial Header + Bright Sky-Gold Filter Pills */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="h-9 w-9 rounded-full bg-gradient-to-br from-sky-400/28 to-cyan-400/18 border border-sky-300/45 text-sky-200 flex items-center justify-center shrink-0 shadow-[0_0_16px_-4px_rgba(56,189,248,0.5)]">
                  <CalendarClock className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-lg sm:text-xl font-bold bg-gradient-to-r from-sky-200 via-cyan-100 to-indigo-200 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
                      Jadwal Time-Blocking
                    </h2>
                    <span className="rounded-full bg-amber-500/20 border border-amber-300/45 px-2 py-0.5 text-[10.5px] font-bold text-amber-100 tabular-nums">
                      {timeBlocks.filter((b) => b.category === "study").length}{" "}
                      Belajar
                    </span>
                    <span className="rounded-full bg-emerald-500/20 border border-emerald-300/45 px-2 py-0.5 text-[10.5px] font-bold text-emerald-100 tabular-nums">
                      {timeBlocks.filter((b) => b.category === "personal").length}{" "}
                      Pribadi
                    </span>
                  </div>
                </div>
              </div>

              {/* Jewel-Glass Timeline Filter Pills */}
              <div className="inline-flex items-center gap-1 rounded-full bg-black/50 border border-sky-300/25 p-1 self-start sm:self-auto">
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
                    onClick={() => {
                      hapticTap();
                      setTimelineMode(mode.id);
                    }}
                    className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-all active:scale-[0.96] ${
                      timelineMode === mode.id
                        ? "bg-gradient-to-r from-sky-300/35 via-cyan-300/25 to-amber-300/25 border border-sky-200/55 text-sky-100 font-bold shadow-[0_0_12px_-4px_rgba(56,189,248,0.55)]"
                        : "border border-transparent text-stone-300 hover:text-sky-100"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Luxury Sky-Obsidian Time-Block Composer */}
            <form
              onSubmit={handleAddTimeBlock}
              className="rounded-[24px] bg-gradient-to-r from-sky-950/42 via-black/48 to-indigo-950/32 border border-sky-300/28 border-t-sky-200/35 shadow-[0_14px_36px_-18px_rgba(56,189,248,0.28)] p-3 sm:p-3.5 flex flex-col md:flex-row gap-2 items-stretch md:items-center"
            >
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <select
                  value={blockHour}
                  onChange={(e) => setBlockHour(Number(e.target.value))}
                  aria-label="Slot jam"
                  className="rounded-full bg-black/55 border border-sky-300/35 px-3 py-2 text-xs font-bold text-sky-200 tabular-nums focus:outline-none focus:border-sky-300 [color-scheme:dark] shrink-0"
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
                  className="flex-1 min-w-0 rounded-full bg-black/50 border border-sky-200/20 px-3.5 py-2 text-xs text-sky-50 placeholder:text-sky-200/45 focus:outline-none focus:border-sky-300"
                />
              </div>

              <div className="flex items-center gap-2 justify-between md:justify-end">
                <div className="inline-flex rounded-full bg-black/50 border border-white/14 p-0.5">
                  <button
                    type="button"
                    onClick={() => setBlockCategory("study")}
                    className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold flex items-center gap-1 transition-all ${
                      blockCategory === "study"
                        ? "bg-gradient-to-b from-amber-200 to-[#F59E0B] text-stone-950 font-bold"
                        : "text-amber-100/80 hover:text-amber-200"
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
                        ? "bg-gradient-to-b from-emerald-200 to-emerald-400 text-stone-950 font-bold"
                        : "text-emerald-100/80 hover:text-emerald-200"
                    }`}
                  >
                    <Coffee className="h-3.5 w-3.5" />
                    Pribadi
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={!blockTitle.trim()}
                  className="rounded-full bg-gradient-to-b from-sky-200 via-cyan-300 to-sky-400 hover:brightness-110 disabled:opacity-45 text-stone-950 px-4 py-2 text-xs font-bold flex items-center gap-1 shrink-0 shadow-[0_4px_14px_-4px_rgba(56,189,248,0.65)] transition-all active:scale-[0.95]"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.75]" />
                  <span>Jadwalkan</span>
                </button>
              </div>
            </form>

            {/* Compact Scrollable Luxury Horology Meridian Timeline */}
            {displayedHours.length === 0 ? (
              <div className="rounded-full border border-dashed border-sky-300/30 bg-sky-950/25 px-5 py-4 text-center">
                <p className="text-xs text-sky-100/90">
                  Belum ada jadwal terisi — pilih jam di atas atau buka{" "}
                  <button
                    type="button"
                    onClick={() => setTimelineMode("all")}
                    className="text-sky-200 underline font-bold"
                  >
                    Semua 04–23
                  </button>
                  .
                </p>
              </div>
            ) : (
              <div className="relative">
                {/* Scrollable Timeline Viewport (Compact on Mobile, Tall on Desktop) */}
                <div className="relative max-h-[360px] sm:max-h-[420px] lg:max-h-[540px] overflow-y-auto pr-1.5 pl-6 py-1.5 space-y-2 scroll-smooth">
                  {/* Double-Gradient Luminous Horology Meridian Spine */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-[11px] top-3 bottom-3 w-[2px] rounded-full bg-gradient-to-b from-sky-300/75 via-amber-200/45 to-violet-300/25"
                  />

                  {displayedHours.map((hour) => {
                    const slotBlocks = blocksByHour.get(hour) ?? [];
                    const isCurrentHour = activeDay.currentHour === hour;
                    const isPastHour = activeDay.currentHour > hour;
                    const hasEvents = slotBlocks.length > 0;

                    return (
                      <div
                        key={hour}
                        className={`relative py-2 px-2.5 flex items-start sm:items-center gap-3 rounded-2xl transition-all ${
                          isCurrentHour
                            ? "bg-gradient-to-r from-sky-500/22 via-amber-500/14 to-transparent border border-sky-300/45 shadow-[0_0_22px_-8px_rgba(56,189,248,0.45)]"
                            : hasEvents
                              ? "bg-white/[0.025]"
                              : ""
                        }`}
                      >
                        {/* Diamond Horology Meridian Marker */}
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute -left-[18.5px] top-3.5 sm:top-1/2 sm:-translate-y-1/2 rotate-45 transition-all ${
                            isCurrentHour
                              ? "h-3 w-3 bg-gradient-to-br from-sky-200 via-amber-200 to-sky-400 border border-white/80 shadow-[0_0_12px_rgba(56,189,248,0.95)]"
                              : hasEvents
                                ? "h-2.5 w-2.5 bg-gradient-to-br from-amber-200 to-sky-300 border border-white/45 shadow-[0_0_8px_rgba(251,191,36,0.65)]"
                                : "h-1.5 w-1.5 bg-sky-200/35"
                          }`}
                        />

                        {/* Luxury Watch-Bezel Hour Plate */}
                        <button
                          type="button"
                          onClick={() => {
                            hapticTap();
                            setBlockHour(hour);
                            blockInputRef.current?.focus();
                          }}
                          className="shrink-0 text-left flex flex-col items-start gap-1 group"
                          title={`Isi jadwal jam ${formatHourSlot(hour)}`}
                        >
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums transition-colors ${
                              isCurrentHour
                                ? "bg-gradient-to-r from-sky-400/30 to-amber-400/25 border-sky-200/60 text-sky-100 shadow-[0_0_10px_-2px_rgba(56,189,248,0.5)]"
                                : hasEvents
                                  ? "bg-sky-950/55 border-sky-300/35 text-sky-200"
                                  : isPastHour
                                    ? "bg-black/35 border-white/10 text-stone-400/80"
                                    : "bg-black/45 border-sky-200/20 text-sky-100/90 group-hover:border-sky-300/50 group-hover:text-sky-200"
                            }`}
                          >
                            {formatHourSlot(hour)}
                          </span>
                          {isCurrentHour && (
                            <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-sky-300 to-amber-300 text-stone-950 px-1.5 py-[1px] text-[8.5px] font-extrabold uppercase tracking-wider">
                              <span className="h-1.5 w-1.5 rounded-full bg-stone-950 animate-pulse" />
                              NOW
                            </span>
                          )}
                        </button>

                        {/* Bespoke Asymmetrical Boarding-Pass Event Strips or Whisper Hairline */}
                        <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:flex-wrap gap-1.5">
                          {slotBlocks.length === 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setBlockHour(hour);
                                blockInputRef.current?.focus();
                              }}
                              className="text-left text-[11.5px] text-sky-100/55 hover:text-sky-200 py-1 transition-colors border-b border-dashed border-sky-200/15 hover:border-sky-300/45 w-full"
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
                                  className={`relative overflow-hidden flex-1 min-w-0 sm:min-w-[200px] rounded-tr-[18px] rounded-bl-[18px] rounded-tl-[6px] rounded-br-[6px] border pl-4 pr-1.5 py-2 flex items-center justify-between gap-2 shadow-[0_10px_24px_-14px_rgba(0,0,0,0.85)] ${catMeta.cardClass}`}
                                >
                                  {/* Luminous Foil Gemstone Spine */}
                                  <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-y-1.5 left-1.5 w-[3px] rounded-full"
                                    style={{
                                      backgroundColor: catMeta.spineColor,
                                      boxShadow: `0 0 10px ${catMeta.spineColor}`,
                                    }}
                                  />
                                  {/* Subtle Top-Right Corner Foil Bracket */}
                                  <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute top-1 right-1.5 h-1.5 w-1.5 border-t border-r border-white/30"
                                  />

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleTimeBlock(block.id)
                                    }
                                    className="flex items-center gap-2 text-left min-w-0 flex-1"
                                  >
                                    {block.completed ? (
                                      <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                                    ) : (
                                      <Circle className="h-4 w-4 text-sky-200/75 shrink-0" />
                                    )}
                                    <span
                                      className={`text-xs sm:text-[13px] font-semibold truncate ${
                                        block.completed
                                          ? "line-through text-stone-400"
                                          : block.category === "study"
                                            ? "text-amber-50"
                                            : "text-emerald-50"
                                      }`}
                                    >
                                      {block.title}
                                    </span>
                                  </button>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <span
                                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${catMeta.pillClass}`}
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

                {/* Subtle Bottom Scroll Indicator Hairline */}
                {displayedHours.length > 5 && (
                  <p className="mt-1.5 text-center text-[10.5px] font-medium text-sky-200/70 tracking-wide">
                    ↕ Geser di dalam daftar jam ({formatHourSlot(displayedHours[0])} – {formatHourSlot(displayedHours[displayedHours.length - 1])})
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      ) : tab === "weekly" ? (
        /* Target Mingguan — Bright Amethyst-Lavender Luxury Theme */
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-3 min-w-0">
              <span className="h-10 w-10 rounded-full bg-gradient-to-br from-violet-400/28 to-fuchsia-400/18 border border-violet-300/45 text-violet-200 flex items-center justify-center shrink-0 shadow-[0_0_16px_-4px_rgba(167,139,250,0.5)]">
                <Compass className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-xl sm:text-2xl font-bold bg-gradient-to-r from-violet-200 via-fuchsia-100 to-amber-100 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] leading-tight truncate">
                  Target Mingguan
                </h2>
                <p className="text-[12px] text-violet-200/85 tabular-nums">
                  {weeklyDoneCount}/{weeklyGoals.length} tercapai • {weekStart}
                </p>
              </div>
            </div>

            {/* Floating Circular Amethyst Progress Medallion */}
            <div className="relative h-15 w-15 shrink-0 flex items-center justify-center">
              <svg
                className="h-15 w-15 -rotate-90 drop-shadow-[0_0_14px_rgba(167,139,250,0.45)]"
                viewBox="0 0 56 56"
              >
                <circle
                  cx="28"
                  cy="28"
                  r={weeklyRingR}
                  fill="rgba(18,10,32,0.62)"
                  stroke="rgba(221,214,254,0.18)"
                  strokeWidth="3.8"
                />
                <circle
                  cx="28"
                  cy="28"
                  r={weeklyRingR}
                  fill="none"
                  stroke={weeklyPercent === 100 ? "#6EE7B7" : "#C084FC"}
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  strokeDasharray={weeklyRingCirc}
                  strokeDashoffset={weeklyRingOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute text-xs font-extrabold text-violet-100 tabular-nums">
                {weeklyPercent}%
              </span>
            </div>
          </div>

          <form
            onSubmit={handleAddTask}
            className="rounded-full bg-gradient-to-r from-violet-950/48 via-black/52 to-fuchsia-950/32 border border-violet-300/32 focus-within:border-violet-200/65 p-1.5 pl-4 flex items-center gap-2 transition-colors"
          >
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Tulis pencapaian utama minggu ini..."
              className="flex-1 min-w-0 bg-transparent text-xs text-violet-50 placeholder:text-violet-200/45 focus:outline-none"
            />
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
              aria-label="Prioritas target mingguan"
              className="rounded-full bg-black/55 border border-violet-300/25 px-2.5 py-1.5 text-[11.5px] font-semibold text-violet-100 [color-scheme:dark]"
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
              className="h-9 w-9 rounded-full bg-gradient-to-b from-violet-200 via-fuchsia-300 to-purple-400 disabled:opacity-45 text-stone-950 flex items-center justify-center shrink-0 shadow-[0_4px_14px_-4px_rgba(192,132,252,0.65)] transition-transform active:scale-[0.93]"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" />
            </button>
          </form>
          </div>

          <div className="lg:col-span-7 lg:border-l lg:border-white/10 lg:pl-6">
          {weeklyGoals.length === 0 ? (
            <div className="rounded-tr-[22px] rounded-bl-[22px] rounded-tl-[8px] rounded-br-[8px] border border-dashed border-violet-300/30 bg-violet-950/28 px-5 py-4 text-center">
              <p className="font-display italic text-xs text-violet-100/90">
                Belum ada target mingguan — tulis 2–3 pencapaian utama minggu ini.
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
                    className={`relative overflow-hidden rounded-tr-[22px] rounded-bl-[22px] rounded-tl-[8px] rounded-br-[8px] border pl-4 pr-2.5 py-2.5 flex items-center justify-between gap-3 transition-all ${
                      done
                        ? "bg-emerald-950/35 opacity-80 border-emerald-300/35"
                        : "bg-gradient-to-r from-violet-950/46 via-black/52 to-fuchsia-950/30 border-violet-200/30 hover:border-violet-200/55 shadow-[0_10px_26px_-16px_rgba(167,139,250,0.35)]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1.5 left-1.5 h-2 w-2 border-t border-l border-violet-200/60"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-1.5 right-1.5 h-2 w-2 border-b border-r border-amber-200/55"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap();
                        void toggleTask(goal.id);
                      }}
                      className="flex items-center gap-3 text-left flex-1 min-w-0"
                    >
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-300 shrink-0" />
                      ) : (
                        <Circle className="h-5 w-5 text-violet-300/80 shrink-0" />
                      )}
                      <span
                        className={`text-sm font-semibold truncate ${
                          done ? "line-through text-stone-400" : "text-violet-50"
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
