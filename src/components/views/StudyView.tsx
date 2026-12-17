"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Flame, Maximize2, Plus, Sparkles, X } from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { usePomodoro } from "@/lib/store/PomodoroProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { calculateStudyStreak } from "@/lib/streak";
import { formatDuration, getTodayISO } from "@/lib/format";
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
  CITY_SCENE_CHANGED_EVENT,
  CITY_SCENE_META,
  loadCityScene,
  saveCityScene,
  type CitySceneId,
} from "@/lib/cityScene";
import { PomodoroCard } from "@/components/study/PomodoroCard";
import { MissionAmbientCard } from "@/components/study/MissionAmbientCard";
import { StudySubjectsCard } from "@/components/study/StudySubjectsCard";
import { StudyProgressCard } from "@/components/study/StudyProgressCard";
import { ZenCityscapeModal } from "@/components/study/ZenCityscapeModal";
import { hapticSuccess, hapticTap } from "@/lib/haptics";

const QUICK_MINUTE_PRESETS = [15, 30, 45, 60, 90] as const;

type StudySubTab = "misi" | "materi" | "progres";

const STUDY_SUB_TABS: {
  id: StudySubTab;
  dot: string;
  activeCls: string;
  idleCls: string;
}[] = [
  {
    id: "misi",
    dot: "bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.9)]",
    activeCls:
      "bg-gradient-to-b from-amber-300/28 via-orange-400/20 to-black/60 border-amber-300/60 text-amber-100 shadow-[0_6px_18px_-6px_rgba(245,158,11,0.55),inset_0_1px_0_rgba(255,255,255,0.2)]",
    idleCls: "border-transparent text-stone-300 hover:text-amber-100",
  },
  {
    id: "materi",
    dot: "bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,0.9)]",
    activeCls:
      "bg-gradient-to-b from-sky-300/28 via-violet-400/20 to-black/60 border-sky-300/60 text-sky-100 shadow-[0_6px_18px_-6px_rgba(56,189,248,0.55),inset_0_1px_0_rgba(255,255,255,0.2)]",
    idleCls: "border-transparent text-stone-300 hover:text-sky-100",
  },
  {
    id: "progres",
    dot: "bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.9)]",
    activeCls:
      "bg-gradient-to-b from-emerald-300/28 via-teal-400/20 to-black/60 border-emerald-300/60 text-emerald-100 shadow-[0_6px_18px_-6px_rgba(52,211,153,0.55),inset_0_1px_0_rgba(255,255,255,0.2)]",
    idleCls: "border-transparent text-stone-300 hover:text-emerald-100",
  },
];

export function StudyView() {
  const { studySubjects, studySessions, addStudySession, syncCloudPreferences } =
    useLifeOS();
  const { missions } = usePomodoro();
  const { toast } = useToast();

  const [zenMode, setZenMode] = useState(false);
  const [subTab, setSubTab] = useState<StudySubTab>("misi");
  const [openAddSubjectSignal, setOpenAddSubjectSignal] = useState(0);
  const [cityScene, setCityScene] = useState<CitySceneId>("night");
  const [showManualLog, setShowManualLog] = useState(false);
  const [manualSubjectId, setManualSubjectId] = useState("");
  const [manualMinutes, setManualMinutes] = useState("30");
  const [manualNotes, setManualNotes] = useState("");
  const [savingManual, setSavingManual] = useState(false);
  const [dailyGoalHours, setDailyGoalHours] = useState(2);
  const [rewardMode, setRewardMode] = useState<StudyRewardMode>("missions");

  const loadPrefs = useCallback(() => {
    setCityScene(loadCityScene());
    try {
      const raw = localStorage.getItem(DAILY_GOAL_STORAGE_KEY);
      if (raw) {
        setDailyGoalHours(Math.max(0.5, Number(raw) || 2));
      }
      const modeRaw = localStorage.getItem(STUDY_REWARD_MODE_KEY);
      if (modeRaw === "missions" || modeRaw === "hours") {
        setRewardMode(modeRaw);
      }
    } catch {
      // Abaikan
    }
  }, []);

  useEffect(() => {
    loadPrefs();
    const handleOpenSubject = () => {
      setSubTab("materi");
      setOpenAddSubjectSignal((c) => c + 1);
      setTimeout(() => {
        document
          .getElementById("study-syllabus")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    };
    window.addEventListener("snaapy:extras-restored", loadPrefs);
    window.addEventListener(DAILY_GOAL_UPDATED_EVENT, loadPrefs);
    window.addEventListener(STUDY_REWARD_MODE_EVENT, loadPrefs);
    window.addEventListener(CITY_SCENE_CHANGED_EVENT, loadPrefs);
    window.addEventListener("snaapy:open-add-subject", handleOpenSubject);
    return () => {
      window.removeEventListener("snaapy:extras-restored", loadPrefs);
      window.removeEventListener(DAILY_GOAL_UPDATED_EVENT, loadPrefs);
      window.removeEventListener(STUDY_REWARD_MODE_EVENT, loadPrefs);
      window.removeEventListener(CITY_SCENE_CHANGED_EVENT, loadPrefs);
      window.removeEventListener("snaapy:open-add-subject", handleOpenSubject);
    };
  }, [loadPrefs]);

  useEffect(() => {
    if (!manualSubjectId && studySubjects.length > 0) {
      setManualSubjectId(studySubjects[0].id);
    }
  }, [studySubjects, manualSubjectId]);

  const todayISO = getTodayISO();
  const todayMinutes = useMemo(
    () =>
      studySessions
        .filter((s) => s.session_date.slice(0, 10) === todayISO)
        .reduce((sum, s) => sum + s.duration_minutes, 0),
    [studySessions, todayISO]
  );
  const streak = useMemo(
    () => calculateStudyStreak(studySessions, todayISO),
    [studySessions, todayISO]
  );

  const completedMissions = missions.filter(
    (m) => m.completedSessions >= m.targetSessions
  ).length;
  const missionsPct =
    missions.length > 0
      ? Math.min(100, Math.round((completedMissions / missions.length) * 100))
      : 0;
  const dailyGoalMinutes = Math.max(30, Math.round(dailyGoalHours * 60));
  const hoursPct = Math.min(
    100,
    Math.round((todayMinutes / dailyGoalMinutes) * 100)
  );
  const dailyPct = rewardMode === "missions" ? missionsPct : hoursPct;
  const miniRingR = 8;
  const miniRingCirc = 2 * Math.PI * miniRingR;
  const miniRingOffset = miniRingCirc * (1 - dailyPct / 100);

  function handleSelectScene(next: CitySceneId) {
    hapticTap();
    setCityScene(next);
    saveCityScene(next);
    void syncCloudPreferences({ city_scene: next });
  }

  async function handleSaveManualSession(e: React.FormEvent) {
    e.preventDefault();
    const targetSubjectId = manualSubjectId || studySubjects[0]?.id;
    if (!targetSubjectId) {
      toast("Tambahkan minimal 1 Materi di Rak Materi dulu ya.", "info");
      setSubTab("materi");
      setOpenAddSubjectSignal((c) => c + 1);
      return;
    }
    const mins = Math.max(
      5,
      Math.min(480, Number.parseInt(manualMinutes, 10) || 30)
    );
    setSavingManual(true);
    const ok = await addStudySession({
      subject_id: targetSubjectId,
      duration_minutes: mins,
      notes: manualNotes.trim() || "Sesi belajar mandiri",
    });
    setSavingManual(false);
    if (ok) {
      hapticSuccess();
      setManualNotes("");
      setShowManualLog(false);
      toast(`+${mins} menit belajar berhasil dicatat!`, "success");
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6 stagger-children">
      {/* Clean Luxury Masthead (Tanpa Subjudul Berulang) + City Scene Jewel Switcher + Zen CTA */}
      <header className="space-y-3 pb-3.5 border-b border-violet-200/18">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap min-w-0">
            <h1 className="font-display text-2xl sm:text-[31px] font-bold bg-gradient-to-r from-violet-100 via-sky-100 to-amber-200 bg-clip-text text-transparent drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)] leading-tight">
              Yuuk Belajar!
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 border border-sky-300/35 px-2.5 py-0.5 text-[12px] font-bold text-sky-100 tabular-nums shadow-[0_0_16px_-6px_rgba(56,189,248,0.45)]">
              <svg
                className="h-4.5 w-4.5 -rotate-90 shrink-0"
                viewBox="0 0 22 22"
              >
                <circle
                  cx="11"
                  cy="11"
                  r={miniRingR}
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="11"
                  cy="11"
                  r={miniRingR}
                  fill="none"
                  stroke={dailyPct >= 100 ? "#34D399" : "#38BDF8"}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={miniRingCirc}
                  strokeDashoffset={miniRingOffset}
                />
              </svg>
              <span>
                {rewardMode === "missions"
                  ? `${completedMissions}/${missions.length} misi`
                  : formatDuration(todayMinutes)}
              </span>
              <span className="text-sky-200/40">•</span>
              <span className="inline-flex items-center gap-0.5 text-amber-200">
                <Flame className="h-3 w-3 text-amber-300" />
                {streak.currentStreak}h
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              hapticTap();
              setZenMode(true);
              setShowManualLog(false);
            }}
            className="rounded-full bg-gradient-to-b from-amber-200 via-[#F59E0B] to-orange-500 hover:brightness-110 px-4 py-2 text-xs font-bold text-stone-950 flex items-center gap-1.5 shadow-[0_8px_22px_-6px_rgba(245,158,11,0.7),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all active:scale-[0.96] shrink-0"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Mode Zen</span>
          </button>
        </div>

        {/* City Ambiance Jewel Switcher + Quick Manual Session Log Pill */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex items-center gap-1 rounded-full bg-black/55 border border-violet-200/20 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] max-w-full overflow-x-auto">
            {CITY_SCENE_META.map((opt) => {
              const active = cityScene === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectScene(opt.id)}
                  className={`rounded-full px-3 py-1 text-[11.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all active:scale-[0.96] ${
                    active
                      ? "bg-gradient-to-b from-violet-300/28 via-sky-400/20 to-black/60 border border-violet-300/55 text-violet-100 font-bold shadow-[0_4px_14px_-4px_rgba(167,139,250,0.5)]"
                      : "text-stone-300 hover:text-sky-100 border border-transparent"
                  }`}
                >
                  {active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-violet-300 shadow-[0_0_8px_rgba(196,181,253,0.9)]" />
                  )}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              hapticTap();
              setShowManualLog((prev) => !prev);
            }}
            className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold flex items-center gap-1 border transition-all active:scale-[0.96] ${
              showManualLog
                ? "bg-sky-400/22 border-sky-300/55 text-sky-100 shadow-[0_0_16px_-4px_rgba(56,189,248,0.45)]"
                : "bg-black/52 hover:bg-sky-400/15 border-sky-200/25 hover:border-sky-300/45 text-sky-100"
            }`}
          >
            {showManualLog ? (
              <X className="h-3.5 w-3.5 text-sky-300" />
            ) : (
              <Plus className="h-3.5 w-3.5 text-sky-300" />
            )}
            <span>Catat Offline</span>
          </button>
        </div>
      </header>

      {/* Expandable Pill Composer: Quick Manual Study Session Log */}
      {showManualLog && (
        <form
          onSubmit={handleSaveManualSession}
          className="rounded-[28px] bg-black/45 border border-white/15 border-t-amber-200/25 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] p-4 sm:p-5 space-y-3.5 animate-drawer-unfold max-w-2xl mx-auto"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-xs font-semibold text-amber-100 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
              Catat Belajar Offline (Tanpa Timer)
            </p>
            <div className="flex items-center gap-1.5 flex-wrap">
              {QUICK_MINUTE_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setManualMinutes(String(m))}
                  className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold border tabular-nums transition-colors ${
                    manualMinutes === String(m)
                      ? "bg-[#F59E0B] border-[#F59E0B] text-stone-950"
                      : "bg-white/[0.05] border-white/10 text-stone-300 hover:border-amber-400/40"
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <div className="sm:col-span-4">
              <select
                value={manualSubjectId}
                onChange={(e) => setManualSubjectId(e.target.value)}
                aria-label="Pilih materi belajar"
                className="w-full rounded-full bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-amber-50 focus:outline-none focus:border-[#F59E0B] [color-scheme:dark]"
              >
                {studySubjects.length === 0 ? (
                  <option value="" className="bg-[#1C1410]">
                    Belum ada materi — isi di Rak Materi
                  </option>
                ) : (
                  studySubjects.map((s) => (
                    <option key={s.id} value={s.id} className="bg-[#1C1410]">
                      {s.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center rounded-full bg-black/45 border border-white/15 px-3.5 py-2 gap-1">
                <input
                  type="number"
                  min={5}
                  max={480}
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(e.target.value)}
                  aria-label="Durasi belajar menit"
                  className="w-full bg-transparent text-xs font-bold text-amber-50 tabular-nums focus:outline-none"
                />
                <span className="text-[12px] text-stone-400 shrink-0">mnt</span>
              </div>
            </div>

            <div className="sm:col-span-4">
              <input
                type="text"
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                placeholder="Catatan singkat (opsional)..."
                className="w-full rounded-full bg-black/45 border border-white/15 px-3.5 py-2 text-xs text-amber-50 placeholder:text-stone-500 focus:outline-none focus:border-[#F59E0B]"
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={savingManual || studySubjects.length === 0}
                className="w-full rounded-full bg-[#F59E0B] hover:bg-amber-400 disabled:opacity-50 text-stone-950 py-2 px-3 text-xs font-bold flex items-center justify-center gap-1 transition-all active:scale-[0.97]"
              >
                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                {savingManual ? "..." : "Simpan"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Stage 1 & 2: Mobile 1-Col + 3-Sub-Tab Studio | Laptop Full Split-Screen Study Command Center */}
      <div className="space-y-5 lg:space-y-7">
        {/* Top Row: Mobile Chronograph on top -> Misi | Laptop Sticky Chronograph (5) + Live Antrean Misi (7) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start">
          {/* Left Sticky Column on Laptop: Floating Zen Chronograph */}
          <div className="lg:col-span-5 lg:sticky lg:top-20">
            <PomodoroCard />
          </div>

          {/* Right Column on Laptop: Mobile Sub-Tab Switcher (hidden on lg) + Antrean Misi (always visible on lg) */}
          <div className="lg:col-span-7 space-y-5">
            {/* Mobile-Only 3-Panel Jewel-Glass Switcher (Hidden on Desktop where all panels open!) */}
            <div className="flex justify-center lg:hidden">
              <div className="w-full max-w-md grid grid-cols-3 gap-1.5 rounded-full bg-black/58 border border-white/15 p-1 shadow-[0_12px_28px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)]">
                {STUDY_SUB_TABS.map((item) => {
                  const active = subTab === item.id;
                  const label =
                    item.id === "misi"
                      ? `Misi (${missions.length})`
                      : item.id === "materi"
                        ? `Materi (${studySubjects.length})`
                        : "Progres";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setSubTab(item.id);
                      }}
                      className={`rounded-full py-2 px-2 text-xs font-bold border inline-flex items-center justify-center gap-1.5 tabular-nums transition-all active:scale-[0.97] ${
                        active ? item.activeCls : item.idleCls
                      }`}
                    >
                      {active && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full shrink-0 ${item.dot}`}
                        />
                      )}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Antrean Misi: Active sub-tab on Mobile, ALWAYS open beside Stopwatch on Laptop */}
            <div
              className={
                subTab === "misi"
                  ? "block max-w-2xl mx-auto lg:max-w-none animate-tab-enter"
                  : "hidden lg:block"
              }
            >
              <MissionAmbientCard />
            </div>
          </div>
        </div>

        {/* Rak Materi Belajar: Sub-tab "materi" on Mobile, ALWAYS open full-width below on Laptop */}
        <div
          className={
            subTab === "materi"
              ? "block animate-tab-enter"
              : "hidden lg:block"
          }
        >
          <StudySubjectsCard openAddSignal={openAddSubjectSignal} />
        </div>

        {/* Progres & Self-Reward: Sub-tab "progres" on Mobile, ALWAYS open full-width below on Laptop */}
        <div
          className={
            subTab === "progres"
              ? "block animate-tab-enter"
              : "hidden lg:block"
          }
        >
          <StudyProgressCard />
        </div>
      </div>

      {/* Fullscreen Cityscape Desk Clock Mode Zen (with Screen Wake Lock!) */}
      <ZenCityscapeModal open={zenMode} onClose={() => setZenMode(false)} />
    </div>
  );
}
