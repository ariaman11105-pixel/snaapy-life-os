"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Target,
  Repeat,
  ListTodo,
  Sparkles,
  Clock,
  BookOpen,
  Coffee,
  CalendarClock,
  ClipboardCheck,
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
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    order: 0,
  },
  medium: {
    label: "Sedang",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    order: 1,
  },
  low: {
    label: "Rendah",
    badgeClass: "bg-white/10 text-stone-300 border-white/15",
    order: 2,
  },
};

const BLOCK_CATEGORY_META: Record<
  TimeBlockCategory,
  {
    label: string;
    badgeClass: string;
    cardClass: string;
    dotClass: string;
  }
> = {
  study: {
    label: "Belajar",
    badgeClass: "bg-amber-500/20 text-amber-200 border-amber-400/35",
    cardClass: "bg-amber-500/10 border-amber-400/30 border-l-4 border-l-[#F59E0B]",
    dotClass: "bg-[#F59E0B]",
  },
  personal: {
    label: "Santai / Pribadi",
    badgeClass: "bg-emerald-500/20 text-emerald-200 border-emerald-400/30",
    cardClass:
      "bg-emerald-500/10 border-emerald-400/25 border-l-4 border-l-emerald-400",
    dotClass: "bg-emerald-400",
  },
};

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
  const [blockHour, setBlockHour] = useState<number>(() => {
    const h = new Date().getHours();
    return h >= 4 && h <= 23 ? h : 8;
  });
  const [blockTitle, setBlockTitle] = useState("");
  const [blockCategory, setBlockCategory] =
    useState<TimeBlockCategory>("study");
  const blockInputRef = useRef<HTMLInputElement>(null);

  // Live active time indicator
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    setTimeBlocks(loadTimeBlocks(today));
    const onRestored = () => setTimeBlocks(loadTimeBlocks(today));
    window.addEventListener("snaapy:extras-restored", onRestored);
    return () => window.removeEventListener("snaapy:extras-restored", onRestored);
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
        return PRIORITY_META[a.priority].order - PRIORITY_META[b.priority].order;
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
      .sort((a, b) => (a.status === b.status ? 0 : a.status === "done" ? 1 : -1));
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

  const routinePercent =
    visibleRoutines.length > 0
      ? Math.round(
          (visibleRoutines.filter((r) => doneTodayRoutineIds.has(r.id)).length /
            visibleRoutines.length) *
            100
        )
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
      toast("Daily Top 3 sudah penuh (maks 3 tugas). Selesaikan atau hapus satu dulu.", "error");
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
        tab === "daily" ? "Ditambahkan ke Daily Top 3." : "Target mingguan ditambahkan.",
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
      `Terjadwal pukul ${formatHourSlot(blockHour)} (${BLOCK_CATEGORY_META[blockCategory].label}).`,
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
    toast("Tugas disalin ke form Time-Block. Pilih jam & kategori.", "info");
  }

  return (
    <div className="space-y-5">
      {/* Header + Active Time Indicator */}
      <div className="hero-header-glass rounded-[28px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent pb-0.5">
              Rencana Harian &amp; Mingguan
            </h1>
            <p className="text-xs text-stone-300/85 mt-0.5 tabular-nums">
              Prioritas Utama (Top 3), time-blocking 04:00–23:00, dan 5 rutinitas harian inti.
            </p>
          </div>

          <div className="inline-flex flex-wrap gap-1 rounded-2xl sm:rounded-full bg-black/40 border border-white/10 p-1 self-start">
            <button
              type="button"
              onClick={() => setTab("daily")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97] ${
                tab === "daily"
                  ? "bg-[#F59E0B] text-stone-950 font-bold shadow-sm shadow-amber-500/25"
                  : "text-stone-300 hover:text-amber-50"
              }`}
            >
              <ListTodo className="h-3.5 w-3.5" />
              Rencana Harian
            </button>
            <button
              type="button"
              onClick={() => setTab("weekly")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97] ${
                tab === "weekly"
                  ? "bg-[#F59E0B] text-stone-950 font-bold shadow-sm shadow-amber-500/25"
                  : "text-stone-300 hover:text-amber-50"
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              Target Mingguan
            </button>
            <button
              type="button"
              onClick={() => setTab("review")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97] ${
                tab === "review"
                  ? "bg-[#F59E0B] text-stone-950 font-bold shadow-sm shadow-amber-500/25"
                  : "text-stone-300 hover:text-amber-50"
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              Evaluasi Mingguan
            </button>
          </div>
        </div>

        {/* Live Active Time Indicator — Sleek Pill Strip */}
        <div className="rounded-2xl sm:rounded-full bg-black/35 border border-amber-300/20 px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <span className="h-9 w-9 rounded-full bg-amber-500/15 border border-amber-500/35 text-[#F59E0B] flex items-center justify-center shrink-0">
              <Clock className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-amber-100">
                  Waktu Aktif: <span className="tabular-nums text-[#F59E0B]">{activeDay.clockLabel}</span>
                </span>
                <span className="rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/35 px-2.5 py-0.5 text-[13px] font-semibold text-amber-200 tabular-nums">
                  {activeDay.remainingScheduleMinutes > 0
                    ? `Sisa ${formatRemainingHM(activeDay.remainingScheduleMinutes)} s/d 23:00`
                    : "Jendela jadwal selesai (lewat 23:00)"}
                </span>
              </div>
              <p className="text-[14px] text-stone-400 mt-0.5 tabular-nums">
                Sisa {formatRemainingHM(activeDay.remainingDayMinutes)} di hari ini •{" "}
                {activeDay.scheduleProgressPct}% waktu 04:00–23:00 telah berlalu
              </p>
            </div>
          </div>

          <div className="w-full sm:w-44 space-y-1">
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#F59E0B] transition-all duration-500"
                style={{ width: `${activeDay.scheduleProgressPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {tab === "daily" ? (
        <div className="space-y-5">
          {/* Top Row: Prioritas Utama (Left) + Rutinitas Harian max 5 (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            {/* Prioritas Utama (Top 3) */}
            <section className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-[26px] p-6 space-y-4 flex flex-col h-full">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
                    <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    Prioritas Utama (Top 3)
                  </h2>
                  <p className="text-[14px] text-stone-400 mt-1 tabular-nums">
                    Fokus pada 3 tugas terpenting hari ini ({dailyTop3.filter((t) => t.status === "done").length}/{MAX_DAILY_TOP_3} selesai)
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[14px] font-bold tabular-nums border ${
                    top3Full
                      ? "bg-[#F59E0B]/20 text-amber-200 border-[#F59E0B]/50"
                      : "bg-white/[0.06] text-stone-200 border-white/15"
                  }`}
                >
                  {allDailyTaskCount} / {MAX_DAILY_TOP_3}
                </span>
              </div>

              <form onSubmit={handleAddTask} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  disabled={top3Full}
                  placeholder={
                    top3Full
                      ? "Batas Top 3 tercapai (3/3)"
                      : "Tulis tugas wajib hari ini..."
                  }
                  className="flex-1 rounded-xl bg-black/30 border border-white/15 px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] disabled:opacity-50"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                    disabled={top3Full}
                    aria-label="Prioritas tugas"
                    className="rounded-xl bg-black/30 border border-white/15 px-2.5 py-2.5 text-xs text-amber-50 focus:outline-none focus:border-[#F59E0B] disabled:opacity-50 [color-scheme:dark]"
                  >
                    <option value="high" className="bg-[#1C1410]">Tinggi</option>
                    <option value="medium" className="bg-[#1C1410]">Sedang</option>
                    <option value="low" className="bg-[#1C1410]">Rendah</option>
                  </select>
                  <button
                    type="submit"
                    disabled={top3Full || !taskTitle.trim()}
                    className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] text-stone-950 disabled:opacity-45 disabled:hover:shadow-none px-4 py-2.5 text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97] shrink-0"
                  >
                    <Plus className="h-4 w-4 stroke-[2.5]" />
                    Tambah
                  </button>
                </div>
              </form>

              {dailyTop3.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 px-4 py-8 flex-1 flex flex-col items-center justify-center text-center gap-2">
                  <span className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-stone-500">
                    <ListTodo className="h-5 w-5" strokeWidth={1.5} />
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium text-stone-300">
                      Belum ada tugas Prioritas Utama
                    </p>
                    <p className="text-[14px] text-stone-400 max-w-[240px] leading-relaxed">
                      Tambahkan hingga 3 tugas paling penting hari ini lewat kolom di atas.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {dailyTop3.map((task, idx) => {
                    const done = task.status === "done";
                    const meta = PRIORITY_META[task.priority];
                    return (
                      <div
                        key={task.id}
                        className="rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-3 flex items-center justify-between gap-2.5 group hover:border-amber-400/30 transition-colors duration-200"
                      >
                        <button
                          type="button"
                          onClick={() => toggleTask(task.id)}
                          className="flex items-center gap-3 text-left flex-1 min-w-0"
                        >
                          <span className="h-6 w-6 rounded-full bg-[#F59E0B]/20 border border-amber-400/40 text-[#F59E0B] text-[14px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          {done ? (
                            <CheckCircle2 className="h-5 w-5 text-[#F59E0B] shrink-0" />
                          ) : (
                            <Circle className="h-5 w-5 text-stone-500 shrink-0" />
                          )}
                          <span
                            className={`text-sm truncate ${
                              done ? "line-through text-stone-500" : "text-stone-100 font-medium"
                            }`}
                          >
                            {task.title}
                          </span>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => sendTop3ToBlock(task.title)}
                            title="Jadwalkan ke Time Block"
                            className="rounded-lg bg-white/[0.06] border border-white/15 hover:border-amber-400/30 px-2 py-1 text-[13px] font-semibold text-stone-200 hover:text-amber-200 transition-all duration-150 active:scale-[0.97]"
                          >
                            Jadwalkan
                          </button>
                          <span
                            className={`rounded-lg border px-2 py-0.5 text-[13px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              deleteTask(task.id);
                              toast("Tugas dihapus.", "info");
                            }}
                            className="p-1 text-stone-400 hover:text-rose-400 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-colors duration-150"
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

            {/* Daily Routines (Max 5) */}
            <section className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-[26px] p-6 space-y-4 flex flex-col h-full">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
                    <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
                      <Repeat className="h-4 w-4" />
                    </span>
                    Rutinitas Harian
                  </h2>
                  <p className="text-[14px] text-stone-400 mt-1">
                    Maks {MAX_DAILY_ROUTINES} kebiasaan wajib tiap hari • reset otomatis harian
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-[#F59E0B] tabular-nums">
                    {routinePercent}%
                  </span>
                  <p className="text-[13px] text-stone-400 tabular-nums">
                    {visibleRoutines.length}/{MAX_DAILY_ROUTINES}
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleAddRoutine}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  value={routineTitle}
                  onChange={(e) => setRoutineTitle(e.target.value)}
                  disabled={routinesFull}
                  placeholder={
                    routinesFull
                      ? "Maksimal 5 rutinitas harian tercapai"
                      : "Tambah rutinitas harian..."
                  }
                  className="flex-1 rounded-xl bg-black/30 border border-white/15 px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B] disabled:opacity-50"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={routineSlot}
                    onChange={(e) => setRoutineSlot(e.target.value)}
                    disabled={routinesFull}
                    aria-label="Waktu rutinitas"
                    className="rounded-xl bg-black/30 border border-white/15 px-2.5 py-2.5 text-xs text-amber-50 focus:outline-none focus:border-[#F59E0B] disabled:opacity-50 [color-scheme:dark]"
                  >
                    <option value="Pagi" className="bg-[#1C1410]">Pagi</option>
                    <option value="Siang" className="bg-[#1C1410]">Siang</option>
                    <option value="Sore" className="bg-[#1C1410]">Sore</option>
                    <option value="Malam" className="bg-[#1C1410]">Malam</option>
                  </select>
                  <button
                    type="submit"
                    disabled={routinesFull || !routineTitle.trim()}
                    className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] text-stone-950 disabled:opacity-45 disabled:hover:shadow-none px-4 py-2.5 text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97] shrink-0"
                  >
                    <Plus className="h-4 w-4 stroke-[2.5]" />
                    Tambah
                  </button>
                </div>
              </form>

              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#F59E0B] transition-all duration-300"
                  style={{ width: `${routinePercent}%` }}
                />
              </div>

              <div className="space-y-2 flex-1 flex flex-col">
                {visibleRoutines.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 px-4 py-7 flex-1 flex flex-col items-center justify-center text-center gap-2">
                    <span className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-stone-500">
                      <Repeat className="h-5 w-5" strokeWidth={1.5} />
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium text-stone-300">
                        Belum ada rutinitas harian
                      </p>
                      <p className="text-[14px] text-stone-400 max-w-[240px] leading-relaxed">
                        Tambahkan hingga 5 kebiasaan harian yang ingin dijaga konsistensinya.
                      </p>
                    </div>
                  </div>
                ) : (
                  visibleRoutines.map((rt) => {
                    const checked = doneTodayRoutineIds.has(rt.id);
                    return (
                      <div
                        key={rt.id}
                        className="rounded-xl bg-white/[0.04] border border-white/10 hover:border-amber-400/30 px-3.5 py-2.5 flex items-center justify-between gap-2 group transition-colors duration-200"
                      >
                        <button
                          type="button"
                          onClick={() => toggleRoutineToday(rt.id, today)}
                          className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                        >
                          {checked ? (
                            <CheckCircle2 className="h-4 w-4 text-[#F59E0B] shrink-0" />
                          ) : (
                            <Circle className="h-4 w-4 text-stone-500 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p
                              className={`text-xs font-medium truncate ${
                                checked ? "line-through text-stone-500" : "text-stone-100"
                              }`}
                            >
                              {rt.title}
                            </p>
                            <p className="text-[13px] text-stone-400">{rt.time_slot}</p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            deleteRoutine(rt.id);
                            toast("Rutinitas dihapus.", "info");
                          }}
                          className="p-1 text-stone-400 hover:text-rose-400 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 transition-colors duration-150"
                          aria-label="Hapus rutinitas"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          {/* Time-Blocking Schedule (04:00 - 22:00) */}
          <section className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2 tabular-nums">
                  <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
                    <CalendarClock className="h-4 w-4" />
                  </span>
                  Jadwal Time-Blocking (04:00 – 23:00)
                </h2>
                <p className="text-[14px] text-stone-400 mt-0.5">
                  Petakan tugas ke slot jam nyata •{" "}
                  <span className="text-amber-300 font-semibold">Emas = Belajar</span>{" "}
                  •{" "}
                  <span className="text-emerald-300 font-semibold">
                    Hijau = Santai / Pribadi
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs tabular-nums">
                <span className="rounded-full bg-amber-500/15 border border-amber-400/35 px-2.5 py-1 font-semibold text-amber-200 flex items-center gap-1">
                  <BookOpen className="h-3 w-3" />
                  {timeBlocks.filter((b) => b.category === "study").length} Belajar
                </span>
                <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-1 font-semibold text-emerald-200 flex items-center gap-1">
                  <Coffee className="h-3 w-3" />
                  {timeBlocks.filter((b) => b.category === "personal").length} Pribadi
                </span>
              </div>
            </div>

            {/* Add Time Block Form */}
            <form
              onSubmit={handleAddTimeBlock}
              className="rounded-2xl bg-black/30 border border-white/10 p-3 flex flex-col md:flex-row gap-2.5"
            >
              <select
                value={blockHour}
                onChange={(e) => setBlockHour(Number(e.target.value))}
                aria-label="Slot jam"
                className="rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs font-semibold text-amber-50 tabular-nums focus:outline-none focus:border-[#F59E0B] [color-scheme:dark]"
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
                placeholder="Kegiatan apa di jam ini?"
                className="flex-1 rounded-xl bg-black/40 border border-white/15 px-3.5 py-2 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBlockCategory("study")}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold border transition-all duration-150 active:scale-[0.97] flex items-center gap-1.5 ${
                    blockCategory === "study"
                      ? "bg-[#F59E0B] text-stone-950 font-bold border-amber-400 shadow-sm"
                      : "bg-white/[0.05] text-amber-200 border-white/15 hover:bg-amber-500/15"
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Belajar
                </button>
                <button
                  type="button"
                  onClick={() => setBlockCategory("personal")}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold border transition-all duration-150 active:scale-[0.97] flex items-center gap-1.5 ${
                    blockCategory === "personal"
                      ? "bg-emerald-500 text-stone-950 font-bold border-emerald-400 shadow-sm"
                      : "bg-white/[0.05] text-emerald-200 border-white/15 hover:bg-emerald-500/15"
                  }`}
                >
                  <Coffee className="h-3.5 w-3.5" />
                  Santai / Pribadi
                </button>
                <button
                  type="submit"
                  disabled={!blockTitle.trim()}
                  className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] text-stone-950 disabled:opacity-45 disabled:hover:shadow-none px-4 py-2 text-xs font-bold flex items-center gap-1 shrink-0 transition-all duration-150 active:scale-[0.97]"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                  Jadwalkan
                </button>
              </div>
            </form>

            {/* Hourly Timeline 04:00 - 23:00 (2 Equal 10-Row Columns on Desktop) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {[TIME_BLOCK_HOURS.slice(0, 10), TIME_BLOCK_HOURS.slice(10)].map(
                (hourGroup, groupIdx) => (
                  <div
                    key={groupIdx}
                    className="divide-y divide-white/10 rounded-xl border border-white/10 bg-black/25 overflow-hidden"
                  >
                    {hourGroup.map((hour) => {
                      const slotBlocks = blocksByHour.get(hour) ?? [];
                      const isCurrentHour = activeDay.currentHour === hour;
                      const isPastHour = activeDay.currentHour > hour;

                      return (
                        <div
                          key={hour}
                          className={`px-3 py-1.5 flex items-center gap-2 transition-colors duration-150 ${
                            isCurrentHour
                              ? "bg-[#F59E0B]/15 ring-1 ring-inset ring-[#F59E0B]/50"
                              : isPastHour
                                ? "bg-black/20"
                                : "hover:bg-white/[0.04]"
                          }`}
                        >
                          {/* Hour Column */}
                          <div className="w-24 sm:w-28 shrink-0 flex items-center gap-1.5">
                            <span
                              className={`text-xs font-bold tabular-nums ${
                                isCurrentHour
                                  ? "text-[#F59E0B]"
                                  : isPastHour
                                    ? "text-stone-500"
                                    : "text-stone-200"
                              }`}
                            >
                              {formatHourSlot(hour)}
                            </span>
                            {isCurrentHour && (
                              <span className="rounded-full bg-[#F59E0B] text-stone-950 px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider">
                                SEKARANG
                              </span>
                            )}
                          </div>

                          {/* Blocks in this hour */}
                          <div className="flex-1 flex flex-wrap items-center gap-1.5 min-h-[26px]">
                            {slotBlocks.length === 0 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setBlockHour(hour);
                                  blockInputRef.current?.focus();
                                }}
                                className="text-[14px] text-stone-500 hover:text-[#F59E0B] transition-colors duration-150"
                              >
                                + Isi slot
                              </button>
                            ) : (
                              slotBlocks.map((block) => {
                                const catMeta = BLOCK_CATEGORY_META[block.category];
                                return (
                                  <div
                                    key={block.id}
                                    className={`flex-1 min-w-[160px] rounded-lg border px-2.5 py-1 flex items-center justify-between gap-1.5 group transition-colors duration-200 ${catMeta.cardClass}`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => handleToggleTimeBlock(block.id)}
                                      className="flex items-center gap-1.5 text-left min-w-0 flex-1"
                                    >
                                      {block.completed ? (
                                        <CheckCircle2 className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                                      ) : (
                                        <Circle className="h-3.5 w-3.5 text-stone-400 shrink-0" />
                                      )}
                                      <span
                                        className={`text-xs font-medium truncate ${
                                          block.completed
                                            ? "line-through text-stone-500"
                                            : "text-stone-100"
                                        }`}
                                      >
                                        {block.title}
                                      </span>
                                    </button>

                                    <div className="flex items-center gap-1 shrink-0">
                                      <span
                                        className={`rounded px-1.5 py-0.5 text-[13px] font-semibold border ${catMeta.badgeClass}`}
                                      >
                                        {catMeta.label}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteTimeBlock(block.id)}
                                        className="p-0.5 text-stone-400 hover:text-rose-400 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-colors duration-150"
                                        aria-label="Hapus time block"
                                      >
                                        <Trash2 className="h-3 w-3" />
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
                )
              )}
            </div>
          </section>
        </div>
      ) : tab === "weekly" ? (
        <section className="night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] hover:border-amber-400/30 transition-colors duration-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-amber-50 flex items-center gap-2">
                <span className="h-7 w-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[#F59E0B] flex items-center justify-center shrink-0">
                  <Sparkles className="h-4 w-4" />
                </span>
                Target Mingguan
              </h2>
              <p className="text-xs text-stone-400 mt-0.5 tabular-nums">
                Minggu mulai {weekStart} • {weeklyDoneCount} dari {weeklyGoals.length} tercapai
              </p>
            </div>
            <span className="text-xl font-bold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent tabular-nums">
              {weeklyPercent}%
            </span>
          </div>

          <form onSubmit={handleAddTask} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Tulis target utama minggu ini..."
              className="flex-1 rounded-xl bg-black/30 border border-white/15 px-4 py-2.5 text-sm text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
            />
            <div className="flex items-center gap-2">
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                aria-label="Prioritas target mingguan"
                className="rounded-xl bg-black/30 border border-white/15 px-3 py-2.5 text-xs text-amber-50 focus:outline-none focus:border-[#F59E0B] [color-scheme:dark]"
              >
                <option value="high" className="bg-[#1C1410]">Prioritas Tinggi</option>
                <option value="medium" className="bg-[#1C1410]">Prioritas Sedang</option>
                <option value="low" className="bg-[#1C1410]">Prioritas Rendah</option>
              </select>
              <button
                type="submit"
                className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] text-stone-950 px-4 py-2.5 text-xs font-bold flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97] shrink-0"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
                Tambah
              </button>
            </div>
          </form>

          <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#F59E0B] transition-all duration-300"
              style={{ width: `${weeklyPercent}%` }}
            />
          </div>

          {weeklyGoals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 px-4 py-10 flex flex-col items-center justify-center text-center gap-2">
              <span className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-stone-500">
                <Target className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-stone-300">
                  Belum ada target mingguan
                </p>
                <p className="text-[14px] text-stone-400 max-w-[260px] leading-relaxed">
                  Tentukan 2–3 pencapaian utama minggu ini melalui formulir di atas.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {weeklyGoals.map((goal) => {
                const done = goal.status === "done";
                const meta = PRIORITY_META[goal.priority];
                return (
                  <div
                    key={goal.id}
                    className="rounded-xl bg-white/[0.04] border border-white/10 hover:border-amber-400/30 px-4 py-3.5 flex items-center justify-between gap-3 group transition-colors duration-200"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask(goal.id)}
                      className="flex items-center gap-3 text-left flex-1 min-w-0"
                    >
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 text-[#F59E0B] shrink-0" />
                      ) : (
                        <Circle className="h-5 w-5 text-stone-500 shrink-0" />
                      )}
                      <span
                        className={`text-sm font-medium ${
                          done ? "line-through text-stone-500" : "text-stone-100"
                        }`}
                      >
                        {goal.title}
                      </span>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`rounded-lg border px-2 py-0.5 text-[13px] font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteTask(goal.id)}
                        className="p-1 text-stone-400 hover:text-rose-400 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-colors duration-150"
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
