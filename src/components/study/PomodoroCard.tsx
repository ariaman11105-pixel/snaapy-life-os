"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  Circle,
  Coffee,
  Flame,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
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

const DIAL_SIZE = 220;
const DIAL_CENTER = DIAL_SIZE / 2;
const DIAL_RADIUS = 84;
const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;
const TICK_INDICES = Array.from({ length: 60 }, (_, i) => i);

export function PomodoroCard({
  minimized,
  onToggleMinimize,
}: PomodoroCardProps) {
  const { studySubjects } = useLifeOS();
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

  const [customStudyDraft, setCustomStudyDraft] = useState(
    String(customStudyMins)
  );
  const [customBreakDraft, setCustomBreakDraft] = useState(
    String(customBreakMins)
  );

  useEffect(() => {
    setCustomStudyDraft(String(customStudyMins));
    setCustomBreakDraft(String(customBreakMins));
  }, [customStudyMins, customBreakMins]);

  const { mm, ss } = formatTimerMMSS(secondsLeft);
  const activeMission = missions.find((m) => m.id === activeMissionId);
  const hasSubject = studySubjects.length > 0;
  const hasMission = Boolean(activeMission);
  const canStartPomodoro = hasSubject && hasMission;
  const activeConfig = getActivePomodoroConfig(pomoMode, {
    studyMins: customStudyMins,
    breakMins: customBreakMins,
  });
  const totalPhaseSeconds = Math.max(
    1,
    (pomoPhase === "study" ? activeConfig.studyMins : activeConfig.breakMins) *
      60
  );
  const phaseProgress = Math.max(
    0,
    Math.min(1, (totalPhaseSeconds - secondsLeft) / totalPhaseSeconds)
  );
  const phaseProgressPct = Math.round(phaseProgress * 100);
  const strokeDashoffset = DIAL_CIRCUMFERENCE * (1 - phaseProgress);

  const tipCoords = useMemo(() => {
    const angleRad = (phaseProgress * 360 - 90) * (Math.PI / 180);
    return {
      x: DIAL_CENTER + DIAL_RADIUS * Math.cos(angleRad),
      y: DIAL_CENTER + DIAL_RADIUS * Math.sin(angleRad),
    };
  }, [phaseProgress]);

  // Mini dial geometry for minimized mode
  const miniRadius = 18;
  const miniCirc = 2 * Math.PI * miniRadius;
  const miniOffset = miniCirc * (1 - phaseProgress);

  function handleApplyCustom(e: React.FormEvent) {
    e.preventDefault();
    const studyMins = Number.parseInt(customStudyDraft, 10) || 30;
    const breakMins = Number.parseInt(customBreakDraft, 10) || 5;
    applyCustomPomodoro(studyMins, breakMins);
  }

  const isStudyPhase = pomoPhase === "study";

  return (
    <section
      className={`relative overflow-hidden night-glass-card backdrop-blur-md border-t-amber-200/30 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_16px_40px_-10px_rgba(0,0,0,0.72)] rounded-[32px] p-6 flex flex-col justify-between gap-5 h-full transition-all duration-300 ${
        isRunning ? "pomodoro-active-glow" : "hover:border-amber-400/35"
      }`}
    >
      {/* Subtle Ambient Radial Aura Behind Dial */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 h-64 w-64 rounded-full blur-3xl transition-opacity duration-700 ${
          isStudyPhase ? "bg-[#F59E0B]/20" : "bg-emerald-400/20"
        } ${isRunning ? "opacity-90 scale-105" : "opacity-35 scale-95"}`}
      />

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`h-9 w-9 rounded-full border flex items-center justify-center shrink-0 transition-colors duration-200 ${
              isRunning
                ? "bg-[#F59E0B]/25 text-amber-300 border-amber-400/50 shadow-[0_0_14px_-3px_rgba(245,158,11,0.55)]"
                : "bg-amber-500/15 text-[#F59E0B] border-amber-500/30"
            }`}
          >
            <Timer className="h-4 w-4" />
          </span>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-bold text-amber-50 leading-snug">
                Pomodoro
              </h2>
              {isRunning && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[13px] font-bold uppercase tracking-wider text-amber-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                  Aktif
                </span>
              )}
            </div>
            <p className="text-xs text-stone-300 leading-relaxed tabular-nums">
              {pomoMode === "custom"
                ? `Mode Kustom (${customStudyMins}m / ${customBreakMins}m)`
                : POMODORO_MODE_CONFIG[pomoMode].label}{" "}
              • {isStudyPhase ? "Fase Belajar" : "Fase Istirahat"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleChimeMute}
            className={`h-8 w-8 rounded-full border flex items-center justify-center transition-all duration-150 active:scale-[0.95] ${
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
            className="rounded-full bg-white/[0.06] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/30 px-3 py-1.5 text-xs font-semibold text-stone-200 hover:text-amber-200 flex items-center gap-1 transition-all duration-150 active:scale-[0.97] shrink-0"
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
          className={`relative z-10 rounded-full bg-black/40 border px-4 py-2.5 flex items-center justify-between gap-3 transition-colors duration-200 ${
            isRunning ? "border-amber-400/45" : "border-white/10"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
              <svg className="h-12 w-12 -rotate-90" viewBox="0 0 44 44">
                <circle
                  cx="22"
                  cy="22"
                  r={miniRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.10)"
                  strokeWidth="3"
                />
                <circle
                  cx="22"
                  cy="22"
                  r={miniRadius}
                  fill="none"
                  stroke={isStudyPhase ? "#F59E0B" : "#34D399"}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={miniCirc}
                  strokeDashoffset={miniOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute text-[11px] font-bold text-amber-100 tabular-nums">
                {phaseProgressPct}%
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-xl font-extrabold bg-gradient-to-b from-white via-amber-50 to-amber-200/80 bg-clip-text text-transparent tabular-nums leading-none">
                {mm}:{ss}
              </p>
              <p className="text-[14px] text-stone-400 mt-1 truncate max-w-[170px]">
                {activeMission
                  ? `Fokus: ${activeMission.title}`
                  : "1 siklus = 1 sesi"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleRunning}
            aria-label={isRunning ? "Jeda Pomodoro" : "Mulai Pomodoro"}
            className="h-10 w-10 rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 flex items-center justify-center shadow-[0_0_20px_-4px_rgba(245,158,11,0.6)] transition-all duration-150 active:scale-[0.94] shrink-0"
          >
            {isRunning ? (
              <Pause className="h-4 w-4 fill-stone-950" />
            ) : (
              <Play className="h-4 w-4 fill-stone-950 ml-0.5" />
            )}
          </button>
        </div>
      ) : (
        <div className="relative z-10 space-y-4 flex-1 flex flex-col justify-between">
          <div className="space-y-3">
            {/* Capsule Mode Selector */}
            <div className="grid grid-cols-3 gap-1 rounded-full bg-black/40 p-1 border border-white/10">
              <button
                type="button"
                onClick={() => switchPomodoroMode("santai")}
                className={`rounded-full py-1.5 px-2 text-center transition-all duration-150 active:scale-[0.97] ${
                  pomoMode === "santai"
                    ? "bg-gradient-to-b from-amber-400/25 to-amber-600/15 text-amber-100 font-bold border border-amber-300/45 shadow-[0_0_12px_-4px_rgba(245,158,11,0.45)]"
                    : "text-stone-400 hover:text-stone-200 font-medium border border-transparent"
                }`}
              >
                <p className="text-[13px] leading-snug">Santai</p>
                <p className="text-[11.5px] text-stone-300 tabular-nums">
                  25m / 5m
                </p>
              </button>

              <button
                type="button"
                onClick={() => switchPomodoroMode("bantai")}
                className={`rounded-full py-1.5 px-2 text-center transition-all duration-150 active:scale-[0.97] ${
                  pomoMode === "bantai"
                    ? "bg-gradient-to-b from-rose-400/25 to-rose-600/15 text-rose-100 font-bold border border-rose-400/45 shadow-[0_0_12px_-4px_rgba(244,63,94,0.4)]"
                    : "text-stone-300 hover:text-amber-50 font-medium border border-transparent"
                }`}
              >
                <p className="text-[13px] leading-snug">Fokus</p>
                <p className="text-[11.5px] text-stone-300 tabular-nums">
                  50m / 10m
                </p>
              </button>

              <button
                type="button"
                onClick={() => switchPomodoroMode("custom")}
                className={`rounded-full py-1.5 px-2 text-center transition-all duration-150 active:scale-[0.97] ${
                  pomoMode === "custom"
                    ? "bg-gradient-to-b from-amber-400/25 to-amber-600/15 text-amber-100 font-bold border border-amber-300/45 shadow-[0_0_12px_-4px_rgba(245,158,11,0.45)]"
                    : "text-stone-300 hover:text-amber-50 font-medium border border-transparent"
                }`}
              >
                <p className="text-[13px] leading-snug">Kustom</p>
                <p className="text-[11.5px] text-stone-300 tabular-nums">
                  {customStudyMins}m / {customBreakMins}m
                </p>
              </button>
            </div>

            {/* Custom Mode Duration Settings */}
            {pomoMode === "custom" && (
              <form
                onSubmit={handleApplyCustom}
                className="rounded-2xl bg-black/35 border border-[#F59E0B]/30 p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
              >
                <div className="sm:col-span-4 space-y-1">
                  <label className="text-[13px] font-medium text-stone-300 block">
                    Belajar (Menit)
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
                  <label className="text-[13px] font-medium text-stone-300 block">
                    Istirahat (Menit)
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
                    className="w-full rounded-full bg-[#F59E0B] hover:bg-amber-400 hover:shadow-[0_0_18px_-3px_rgba(245,158,11,0.5)] text-stone-950 py-1.5 px-3 text-xs font-bold transition-all duration-150 active:scale-[0.97]"
                  >
                    Terapkan
                  </button>
                </div>
              </form>
            )}

            {/* Active Mission Pill or Required Setup Checklist */}
            {activeMission && hasSubject ? (
              <div className="rounded-full bg-amber-500/10 border border-[#F59E0B]/30 px-4 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-amber-100 truncate">
                  Misi:{" "}
                  <strong className="text-[#F59E0B]">
                    {activeMission.title}
                  </strong>
                </span>
                <span className="rounded-full bg-black/45 border border-[#F59E0B]/30 px-2.5 py-0.5 text-[13px] font-bold text-amber-300 tabular-nums shrink-0">
                  {activeMission.completedSessions}/
                  {activeMission.targetSessions}
                </span>
              </div>
            ) : (
              <div className="rounded-2xl bg-amber-500/10 border border-amber-400/30 px-3.5 py-2.5 space-y-1.5">
                <p className="text-[12px] font-semibold text-amber-200">
                  Lengkapi dulu sebelum mulai Pomodoro:
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                  <span
                    className={`inline-flex items-center gap-1 ${
                      hasSubject ? "text-emerald-300" : "text-stone-300"
                    }`}
                  >
                    {hasSubject ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    )}
                    1. Tambah Materi Belajar
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      hasMission ? "text-emerald-300" : "text-stone-300"
                    }`}
                  >
                    {hasMission ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    )}
                    2. Buat &amp; Pilih Misi (+ sesi)
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Sculptural Chronograph Watch Dial */}
          <div className="flex flex-col items-center justify-center py-1 space-y-4">
            <div className="relative h-52 w-52 sm:h-56 sm:w-56 flex items-center justify-center">
              <svg
                className="h-full w-full drop-shadow-[0_12px_28px_rgba(0,0,0,0.55)]"
                viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
              >
                <defs>
                  <linearGradient
                    id="pomoStudyArc"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#FEF3C7" />
                    <stop offset="50%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#D97706" />
                  </linearGradient>
                  <linearGradient
                    id="pomoBreakArc"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#A7F3D0" />
                    <stop offset="100%" stopColor="#10B981" />
                  </linearGradient>
                  <radialGradient id="pomoFaceFill" cx="50%" cy="35%" r="65%">
                    <stop offset="0%" stopColor="rgba(42, 29, 20, 0.92)" />
                    <stop offset="100%" stopColor="rgba(16, 11, 8, 0.96)" />
                  </radialGradient>
                </defs>

                {/* Outer Luxury Bezel Ring */}
                <circle
                  cx={DIAL_CENTER}
                  cy={DIAL_CENTER}
                  r={104}
                  fill="rgba(14, 9, 6, 0.55)"
                  stroke={
                    isRunning
                      ? "rgba(253, 230, 138, 0.32)"
                      : "rgba(253, 230, 138, 0.16)"
                  }
                  strokeWidth="1"
                />

                {/* 60 Precision Chronograph Tick Marks */}
                {TICK_INDICES.map((tick) => {
                  const isMajor = tick % 5 === 0;
                  const angle = (tick * 6 - 90) * (Math.PI / 180);
                  const rOuter = 100;
                  const rInner = isMajor ? 94 : 96.5;
                  return (
                    <line
                      key={tick}
                      x1={DIAL_CENTER + rInner * Math.cos(angle)}
                      y1={DIAL_CENTER + rInner * Math.sin(angle)}
                      x2={DIAL_CENTER + rOuter * Math.cos(angle)}
                      y2={DIAL_CENTER + rOuter * Math.sin(angle)}
                      stroke={
                        isMajor
                          ? "rgba(253, 230, 138, 0.50)"
                          : "rgba(255, 255, 255, 0.14)"
                      }
                      strokeWidth={isMajor ? 1.5 : 0.9}
                      strokeLinecap="round"
                    />
                  );
                })}

                {/* Inner Obsidian Face */}
                <circle
                  cx={DIAL_CENTER}
                  cy={DIAL_CENTER}
                  r={76}
                  fill="url(#pomoFaceFill)"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                />

                {/* Base Track Ring */}
                <circle
                  cx={DIAL_CENTER}
                  cy={DIAL_CENTER}
                  r={DIAL_RADIUS}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.08)"
                  strokeWidth="6"
                />

                {/* Active Glowing Progress Arc */}
                <circle
                  cx={DIAL_CENTER}
                  cy={DIAL_CENTER}
                  r={DIAL_RADIUS}
                  fill="none"
                  stroke={
                    isStudyPhase ? "url(#pomoStudyArc)" : "url(#pomoBreakArc)"
                  }
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={DIAL_CIRCUMFERENCE}
                  strokeDashoffset={strokeDashoffset}
                  transform={`rotate(-90 ${DIAL_CENTER} ${DIAL_CENTER})`}
                  className="transition-all duration-700 ease-out"
                />

                {/* Orbiting Luminous Dot at Arc Tip */}
                {(isRunning || phaseProgress > 0) && (
                  <g>
                    <circle
                      cx={tipCoords.x}
                      cy={tipCoords.y}
                      r={7}
                      fill={
                        isStudyPhase
                          ? "rgba(245, 158, 11, 0.30)"
                          : "rgba(52, 211, 153, 0.30)"
                      }
                    />
                    <circle
                      cx={tipCoords.x}
                      cy={tipCoords.y}
                      r={3.5}
                      fill={isStudyPhase ? "#FEF3C7" : "#A7F3D0"}
                    />
                  </g>
                )}
              </svg>

              {/* Center Suspended Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-semibold bg-white/[0.06] border border-white/10 text-stone-200 mb-1.5">
                  {isStudyPhase ? (
                    <>
                      <Flame className="h-3 w-3 text-[#F59E0B]" />
                      Fokus
                    </>
                  ) : (
                    <>
                      <Coffee className="h-3 w-3 text-emerald-400" />
                      Istirahat
                    </>
                  )}
                </span>

                <p className="text-4xl sm:text-[42px] font-extrabold tracking-wider bg-gradient-to-b from-white via-amber-50 to-amber-200/85 bg-clip-text text-transparent tabular-nums leading-none">
                  {mm}:{ss}
                </p>

                <span className="text-[14px] font-semibold text-amber-200 tabular-nums mt-2">
                  {phaseProgressPct}% selesai
                </span>
              </div>
            </div>

            {/* Tactile Circular Orb Controls */}
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => switchPomodoroMode(pomoMode)}
                className="h-10 w-10 rounded-full bg-white/[0.06] hover:bg-white/12 border border-white/15 hover:border-amber-400/35 text-stone-300 hover:text-amber-100 flex items-center justify-center transition-all duration-150 active:scale-[0.93]"
                aria-label="Reset timer"
                title="Reset timer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={toggleRunning}
                className={`h-12 px-6 rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 text-xs font-bold flex items-center gap-2 shadow-[0_0_26px_-4px_rgba(245,158,11,0.65)] transition-all duration-150 active:scale-[0.95] ${
                  !isRunning && !canStartPomodoro ? "opacity-65" : ""
                }`}
              >
                {isRunning ? (
                  <Pause className="h-4 w-4 fill-stone-950" />
                ) : (
                  <Play className="h-4 w-4 fill-stone-950" />
                )}
                <span>{isRunning ? "Jeda Sesi" : "Mulai Fokus"}</span>
              </button>
            </div>

            <p className="text-[14px] text-stone-400 text-center">
              1 siklus Belajar + Istirahat ={" "}
              <strong className="text-amber-200">1 sesi selesai</strong>
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
