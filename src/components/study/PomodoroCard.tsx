"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  Coffee,
  Flame,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from "lucide-react";
import { usePomodoro } from "@/lib/store/PomodoroProvider";
import {
  POMODORO_MODE_CONFIG,
  formatTimerMMSS,
  getActivePomodoroConfig,
} from "@/lib/pomodoro";

interface PomodoroCardProps {
  minimized: boolean;
  onToggleMinimize: () => void;
}

export function PomodoroCard({
  minimized,
  onToggleMinimize,
}: PomodoroCardProps) {
  const {
    pomoMode,
    pomoPhase,
    secondsLeft,
    isRunning,
    customStudyMins,
    customBreakMins,
    chimeMuted,
    missions,
    activeMissionId,
    toggleRunning,
    switchPomodoroMode,
    applyCustomPomodoro,
    toggleChimeMute,
  } = usePomodoro();

  const [customStudyDraft, setCustomStudyDraft] = useState(String(customStudyMins));
  const [customBreakDraft, setCustomBreakDraft] = useState(String(customBreakMins));

  useEffect(() => {
    setCustomStudyDraft(String(customStudyMins));
    setCustomBreakDraft(String(customBreakMins));
  }, [customStudyMins, customBreakMins]);

  const { mm, ss } = formatTimerMMSS(secondsLeft);
  const activeMission = missions.find((m) => m.id === activeMissionId);
  const activeConfig = getActivePomodoroConfig(pomoMode, {
    studyMins: customStudyMins,
    breakMins: customBreakMins,
  });
  const totalPhaseSeconds = Math.max(
    1,
    (pomoPhase === "study" ? activeConfig.studyMins : activeConfig.breakMins) * 60
  );
  const phaseProgressPct = Math.max(
    0,
    Math.min(
      100,
      Math.round(((totalPhaseSeconds - secondsLeft) / totalPhaseSeconds) * 100)
    )
  );

  function handleApplyCustom(e: React.FormEvent) {
    e.preventDefault();
    const studyMins = Number.parseInt(customStudyDraft, 10) || 30;
    const breakMins = Number.parseInt(customBreakDraft, 10) || 5;
    applyCustomPomodoro(studyMins, breakMins);
  }

  return (
    <section
      className={`night-glass-card backdrop-blur-md border-t-amber-200/25 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_12px_32px_-8px_rgba(0,0,0,0.65)] rounded-2xl p-6 flex flex-col justify-between gap-5 h-full transition-all duration-200 ${
        isRunning ? "pomodoro-active-glow" : "hover:border-amber-400/30"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors duration-200 ${
              isRunning
                ? "bg-[#F59E0B]/25 text-amber-300 border-amber-400/50"
                : "bg-amber-500/15 text-[#F59E0B] border-amber-500/30"
            }`}
          >
            <Timer className="h-4 w-4" />
          </span>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-bold text-amber-50 leading-snug">
                Pomodoro
              </h2>
              {isRunning && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Aktif
                </span>
              )}
            </div>
            <p className="text-[11px] text-stone-400 leading-relaxed tabular-nums">
              {pomoMode === "custom"
                ? `Mode Kustom (${customStudyMins}m / ${customBreakMins}m) • ${pomoPhase === "study" ? "Fase Belajar" : "Fase Istirahat"}`
                : `${POMODORO_MODE_CONFIG[pomoMode].label} • ${pomoPhase === "study" ? "Fase Belajar" : "Fase Istirahat"}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleChimeMute}
            className={`rounded-xl border p-1.5 transition-all duration-150 active:scale-[0.97] ${
              chimeMuted
                ? "bg-white/[0.04] border-white/10 text-stone-500 hover:text-stone-300 hover:border-white/20"
                : "bg-amber-500/15 border-amber-400/35 text-amber-300 hover:bg-amber-500/25"
            }`}
            title={
              chimeMuted
                ? "Suara lonceng dibisukan — klik untuk aktifkan"
                : "Suara lonceng aktif — klik untuk bisukan"
            }
            aria-label={
              chimeMuted
                ? "Aktifkan suara notifikasi Pomodoro"
                : "Bisukan suara notifikasi Pomodoro"
            }
          >
            {chimeMuted ? (
              <BellOff className="h-3.5 w-3.5" />
            ) : (
              <Bell className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleMinimize}
            className="rounded-xl bg-white/[0.06] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/30 px-2.5 py-1.5 text-xs font-semibold text-stone-200 hover:text-amber-200 flex items-center gap-1 transition-all duration-150 active:scale-[0.97] shrink-0"
            title={minimized ? "Perbesar Pomodoro" : "Kecilkan Pomodoro"}
          >
            {minimized ? (
              <Maximize2 className="h-3.5 w-3.5" />
            ) : (
              <Minimize2 className="h-3.5 w-3.5" />
            )}
            <span>{minimized ? "Perbesar" : "Kecilkan"}</span>
          </button>
        </div>
      </div>

      {minimized ? (
        <div
          className={`rounded-2xl bg-black/40 border p-4 flex items-center justify-between gap-3 transition-colors duration-200 ${
            isRunning ? "border-amber-400/40" : "border-white/10"
          }`}
        >
          <div>
            <p className="text-2xl font-extrabold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent tabular-nums leading-none">
              {mm}:{ss}
            </p>
            <p className="text-[11px] text-stone-400 mt-1.5 truncate max-w-[180px]">
              {activeMission ? `Fokus: ${activeMission.title}` : "1 siklus = 1 sesi"}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleRunning}
              className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_20px_-3px_rgba(245,158,11,0.55)] text-stone-950 px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97]"
            >
              {isRunning ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              {isRunning ? "Jeda" : "Mulai"}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 flex-1 flex flex-col justify-between">
          <div className="space-y-3">
            {/* Mode Selector */}
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-black/35 p-1 border border-white/10">
              <button
                type="button"
                onClick={() => switchPomodoroMode("santai")}
                className={`rounded-xl py-2 px-2 text-center transition-all duration-150 active:scale-[0.97] ${
                  pomoMode === "santai"
                    ? "bg-[#F59E0B]/20 text-amber-200 font-bold border border-[#F59E0B]/50 shadow-xs"
                    : "text-stone-400 hover:text-stone-200 font-medium border border-transparent"
                }`}
              >
                <p className="text-[11px] leading-snug">Mode Santai</p>
                <p className="text-[9px] text-stone-400 mt-0.5 tabular-nums">(25m / 5m)</p>
              </button>

              <button
                type="button"
                onClick={() => switchPomodoroMode("bantai")}
                className={`rounded-xl py-2 px-2 text-center transition-all duration-150 active:scale-[0.97] ${
                  pomoMode === "bantai"
                    ? "bg-rose-500/20 text-rose-200 font-bold border border-rose-400/50 shadow-xs"
                    : "text-stone-400 hover:text-stone-200 font-medium border border-transparent"
                }`}
              >
                <p className="text-[11px] leading-snug">Mode Fokus</p>
                <p className="text-[9px] text-stone-400 mt-0.5 tabular-nums">(50m / 10m)</p>
              </button>

              <button
                type="button"
                onClick={() => switchPomodoroMode("custom")}
                className={`rounded-xl py-2 px-2 text-center transition-all duration-150 active:scale-[0.97] ${
                  pomoMode === "custom"
                    ? "bg-[#F59E0B]/20 text-amber-200 font-bold border border-[#F59E0B]/50 shadow-xs"
                    : "text-stone-400 hover:text-stone-200 font-medium border border-transparent"
                }`}
              >
                <p className="text-[11px] leading-snug">Mode Kustom</p>
                <p className="text-[9px] text-stone-400 mt-0.5 tabular-nums">
                  ({customStudyMins}m / {customBreakMins}m)
                </p>
              </button>
            </div>

            {/* Custom Mode Duration Settings */}
            {pomoMode === "custom" && (
              <form
                onSubmit={handleApplyCustom}
                className="rounded-xl bg-black/35 border border-[#F59E0B]/30 p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
              >
                <div className="sm:col-span-4 space-y-1">
                  <label className="text-[10px] font-medium text-stone-300 block">
                    Durasi Belajar (Menit)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={customStudyDraft}
                    onChange={(e) => setCustomStudyDraft(e.target.value)}
                    className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-1.5 text-xs font-bold text-amber-50 tabular-nums focus:outline-none focus:border-[#F59E0B]"
                  />
                </div>
                <div className="sm:col-span-4 space-y-1">
                  <label className="text-[10px] font-medium text-stone-300 block">
                    Durasi Istirahat (Menit)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={customBreakDraft}
                    onChange={(e) => setCustomBreakDraft(e.target.value)}
                    className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-1.5 text-xs font-bold text-amber-50 tabular-nums focus:outline-none focus:border-[#F59E0B]"
                  />
                </div>
                <div className="sm:col-span-4">
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_18px_-3px_rgba(245,158,11,0.5)] text-stone-950 py-1.5 px-3 text-xs font-bold transition-all duration-150 active:scale-[0.97]"
                  >
                    Terapkan
                  </button>
                </div>
              </form>
            )}

            {/* Active Mission Indicator */}
            {activeMission && (
              <div className="rounded-xl bg-amber-500/10 border border-[#F59E0B]/30 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-amber-100 truncate">
                  Misi Aktif: <strong className="text-[#F59E0B]">{activeMission.title}</strong>
                </span>
                <span className="rounded-lg bg-black/40 border border-[#F59E0B]/30 px-2 py-0.5 text-[10px] font-bold text-amber-300 tabular-nums shrink-0">
                  {activeMission.completedSessions}/{activeMission.targetSessions}
                </span>
              </div>
            )}
          </div>

          {/* Big Clock Display */}
          <div
            className={`rounded-2xl bg-black/40 border p-5 text-center space-y-4 transition-colors duration-200 ${
              isRunning
                ? "border-amber-400/40 shadow-[inset_0_1px_0_0_rgba(253,230,138,0.16)]"
                : "border-white/10"
            }`}
          >
            <div className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold bg-white/[0.06] border border-white/10 text-stone-200">
              {pomoPhase === "study" ? (
                <>
                  <Flame className="h-3.5 w-3.5 text-[#F59E0B]" />
                  Fokus Belajar
                </>
              ) : (
                <>
                  <Coffee className="h-3.5 w-3.5 text-emerald-400" />
                  Waktu Istirahat
                </>
              )}
            </div>

            <div className="space-y-3">
              <p className="text-5xl font-extrabold tracking-wider bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent tabular-nums">
                {mm}:{ss}
              </p>

              {/* Slim Phase Flow Progress Bar */}
              <div className="max-w-[220px] mx-auto space-y-1">
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      pomoPhase === "study"
                        ? "bg-gradient-to-r from-amber-300 to-[#F59E0B]"
                        : "bg-gradient-to-r from-emerald-300 to-teal-400"
                    }`}
                    style={{ width: `${phaseProgressPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={toggleRunning}
                className="rounded-xl bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_22px_-3px_rgba(245,158,11,0.55)] text-stone-950 px-5 py-2.5 text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all duration-150 active:scale-[0.97]"
              >
                {isRunning ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                {isRunning ? "Jeda" : "Mulai"}
              </button>

              <button
                type="button"
                onClick={() => switchPomodoroMode(pomoMode)}
                className="rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/15 hover:border-amber-400/30 p-2.5 text-stone-200 transition-all duration-150 active:scale-[0.97]"
                aria-label="Reset timer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            <p className="text-[11px] text-stone-400">
              1 siklus Belajar + Istirahat ={" "}
              <strong className="text-amber-200">1 sesi selesai</strong>
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
