"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  Circle,
  Coffee,
  Flame,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
} from "lucide-react";
import { useLifeOS } from "@/lib/store/LifeOSProvider";
import { usePomodoro } from "@/lib/store/PomodoroProvider";
import {
  POMODORO_MODE_CONFIG,
  formatTimerMMSS,
  getActivePomodoroConfig,
} from "@/lib/pomodoro";

interface PomodoroCardProps {
  zenMode?: boolean;
}

const DIAL_SIZE = 236;
const DIAL_CENTER = DIAL_SIZE / 2;
const DIAL_RADIUS = 90;
const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;
const TICK_INDICES = Array.from({ length: 60 }, (_, i) => i);

const AMBIENT_PRESETS = [
  { id: "rain", label: "Hujan" },
  { id: "brown", label: "Fokus" },
  { id: "wind", label: "Angin" },
] as const;

export function PomodoroCard({ zenMode = false }: PomodoroCardProps) {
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
    skipCurrentPhase,
    switchPomodoroMode,
    applyCustomPomodoro,
    toggleChimeMute,
    ambientPlaying,
    ambientPreset,
    ambientVolume,
    toggleAmbientSound,
    changeAmbientPreset,
    setAmbientVolume,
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
  const activeSubject = activeMission?.subjectId
    ? studySubjects.find((s) => s.id === activeMission.subjectId) ??
      studySubjects[0]
    : studySubjects[0];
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

  function handleApplyCustom(e: React.FormEvent) {
    e.preventDefault();
    const studyMins = Number.parseInt(customStudyDraft, 10) || 30;
    const breakMins = Number.parseInt(customBreakDraft, 10) || 5;
    applyCustomPomodoro(studyMins, breakMins);
  }

  const isStudyPhase = pomoPhase === "study";

  return (
    <section
      className={`relative overflow-hidden night-glass-card border-t-amber-200/30 border-x-white/10 border-b-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_18px_44px_-12px_rgba(0,0,0,0.75)] rounded-[36px] sm:rounded-[42px] p-5 sm:p-7 flex flex-col justify-between gap-5 transition-all duration-300 ${
        isRunning ? "pomodoro-active-glow" : "hover:border-amber-400/35"
      }`}
    >
      {/* Subtle Warm Radial Aura Behind Chronograph */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 h-72 w-72 rounded-full blur-3xl transition-opacity duration-700 ${
          isStudyPhase ? "bg-[#F59E0B]/20" : "bg-emerald-400/20"
        } ${isRunning ? "opacity-90 scale-105" : "opacity-35 scale-95"}`}
      />

      {/* Top Row: Minimalist Horological Caption + Mode Pill + Chime Orb */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center justify-between sm:justify-start gap-2.5">
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isRunning
                  ? isStudyPhase
                    ? "bg-[#F59E0B] animate-pulse shadow-[0_0_10px_#F59E0B]"
                    : "bg-emerald-400 animate-pulse shadow-[0_0_10px_#34D399]"
                  : "bg-amber-200/45"
              }`}
            />
            <h2 className="font-display text-lg font-bold text-amber-50 leading-none">
              Chronograph Fokus
            </h2>
          </div>

          <button
            type="button"
            onClick={toggleChimeMute}
            className={`sm:hidden h-8 w-8 rounded-full border flex items-center justify-center transition-all active:scale-[0.94] ${
              chimeMuted
                ? "bg-white/[0.04] border-white/10 text-stone-500"
                : "bg-amber-500/15 border-amber-400/35 text-amber-300"
            }`}
            aria-label={
              chimeMuted ? "Aktifkan lonceng Pomodoro" : "Bisukan lonceng Pomodoro"
            }
          >
            {chimeMuted ? (
              <BellOff className="h-3.5 w-3.5" />
            ) : (
              <Bell className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Segmented Capsule Mode Switcher */}
          <div className="flex-1 sm:flex-initial grid grid-cols-3 gap-1 rounded-full bg-black/45 p-1 border border-white/10">
            {(
              [
                { id: "santai", label: "Santai", sub: "25/5" },
                { id: "bantai", label: "Fokus", sub: "50/10" },
                {
                  id: "custom",
                  label: "Kustom",
                  sub: `${customStudyMins}/${customBreakMins}`,
                },
              ] as const
            ).map((opt) => {
              const selected = pomoMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => switchPomodoroMode(opt.id)}
                  className={`rounded-full px-3 py-1 text-center transition-all duration-150 active:scale-[0.97] ${
                    selected
                      ? opt.id === "bantai"
                        ? "bg-gradient-to-b from-rose-400/25 to-rose-600/20 text-rose-100 font-bold border border-rose-400/45"
                        : "bg-gradient-to-b from-amber-400/25 to-amber-600/20 text-amber-100 font-bold border border-amber-300/45"
                      : "text-stone-400 hover:text-stone-200 font-medium border border-transparent"
                  }`}
                >
                  <span className="block text-[12px] leading-tight">
                    {opt.label}
                  </span>
                  <span className="block text-[10.5px] opacity-80 tabular-nums leading-tight">
                    {opt.sub}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={toggleChimeMute}
            className={`hidden sm:flex h-9 w-9 rounded-full border items-center justify-center transition-all active:scale-[0.94] shrink-0 ${
              chimeMuted
                ? "bg-white/[0.04] border-white/10 text-stone-500 hover:text-stone-300"
                : "bg-amber-500/15 border-amber-400/35 text-amber-300 hover:bg-amber-500/25"
            }`}
            title={
              chimeMuted
                ? "Lonceng dibisukan — klik untuk aktifkan"
                : "Lonceng aktif — klik untuk bisukan"
            }
            aria-label={
              chimeMuted ? "Aktifkan lonceng Pomodoro" : "Bisukan lonceng Pomodoro"
            }
          >
            {chimeMuted ? (
              <BellOff className="h-3.5 w-3.5" />
            ) : (
              <Bell className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Custom Mode Inline Pill Drawer */}
      {pomoMode === "custom" && (
        <form
          onSubmit={handleApplyCustom}
          className="relative z-10 rounded-[24px] bg-black/40 border border-[#F59E0B]/30 p-3 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
        >
          <div className="sm:col-span-4 space-y-1">
            <label className="text-[12px] font-medium text-stone-300 block">
              Belajar (mnt)
            </label>
            <input
              type="number"
              min={1}
              max={180}
              value={customStudyDraft}
              onChange={(e) => setCustomStudyDraft(e.target.value)}
              className="w-full rounded-full bg-black/45 border border-white/15 px-3 py-1.5 text-xs font-bold text-amber-50 tabular-nums focus:outline-none focus:border-[#F59E0B]"
            />
          </div>
          <div className="sm:col-span-4 space-y-1">
            <label className="text-[12px] font-medium text-stone-300 block">
              Istirahat (mnt)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={customBreakDraft}
              onChange={(e) => setCustomBreakDraft(e.target.value)}
              className="w-full rounded-full bg-black/45 border border-white/15 px-3 py-1.5 text-xs font-bold text-amber-50 tabular-nums focus:outline-none focus:border-[#F59E0B]"
            />
          </div>
          <div className="col-span-2 sm:col-span-4">
            <button
              type="submit"
              className="w-full rounded-full bg-[#F59E0B] hover:bg-amber-400 text-stone-950 py-1.5 px-3 text-xs font-bold transition-all active:scale-[0.97]"
            >
              Terapkan
            </button>
          </div>
        </form>
      )}

      {/* Active Mission Ribbon OR Pre-Start Checklist Pill */}
      <div className="relative z-10">
        {activeMission && hasSubject ? (
          <div className="rounded-full bg-gradient-to-r from-amber-500/15 via-amber-500/8 to-transparent border border-amber-300/30 px-4 py-2 flex items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {activeSubject && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold border shrink-0"
                  style={{
                    backgroundColor: `${activeSubject.color}22`,
                    borderColor: `${activeSubject.color}55`,
                    color: activeSubject.color,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: activeSubject.color }}
                  />
                  <span className="max-w-[90px] truncate">
                    {activeSubject.name}
                  </span>
                </span>
              )}
              <strong className="text-amber-100 truncate">
                {activeMission.title}
              </strong>
            </div>
            <span className="rounded-full bg-black/50 border border-amber-300/30 px-2.5 py-0.5 text-[12px] font-bold text-amber-200 tabular-nums shrink-0">
              {activeMission.completedSessions}/{activeMission.targetSessions} sesi
            </span>
          </div>
        ) : (
          <div className="rounded-[22px] bg-amber-500/10 border border-amber-400/25 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
            <span className="font-semibold text-amber-200">
              Siapkan sebelum mulai:
            </span>
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
              <button
                type="button"
                onClick={() => {
                  if (!hasSubject) {
                    window.dispatchEvent(new Event("snaapy:open-add-subject"));
                    document
                      .getElementById("study-syllabus")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
                className={`inline-flex items-center gap-1 ${
                  hasSubject
                    ? "text-emerald-300 cursor-default"
                    : "text-amber-200 underline underline-offset-2 hover:text-amber-100"
                }`}
              >
                {hasSubject ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Circle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                )}
                1. Isi Rak Materi
              </button>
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
                2. Pilih Misi (+ sesi)
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Centerpiece: Sculptural Chronograph Watch Dial */}
      <div className="relative z-10 flex flex-col items-center justify-center py-1 space-y-5">
        <div
          className={`relative flex items-center justify-center ${
            zenMode ? "h-64 w-64 sm:h-72 sm:w-72" : "h-56 w-56 sm:h-60 sm:w-60"
          }`}
        >
          <svg
            className="h-full w-full drop-shadow-[0_14px_30px_rgba(0,0,0,0.6)]"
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
              <radialGradient id="pomoFaceFill" cx="50%" cy="32%" r="68%">
                <stop offset="0%" stopColor="rgba(46, 31, 21, 0.94)" />
                <stop offset="100%" stopColor="rgba(15, 10, 7, 0.98)" />
              </radialGradient>
            </defs>

            {/* Outer Luxury Champagne Bezel */}
            <circle
              cx={DIAL_CENTER}
              cy={DIAL_CENTER}
              r={111}
              fill="rgba(14, 9, 6, 0.62)"
              stroke={
                isRunning
                  ? "rgba(253, 230, 138, 0.38)"
                  : "rgba(253, 230, 138, 0.18)"
              }
              strokeWidth="1.2"
            />

            {/* 60 Precision Chronograph Tick Marks */}
            {TICK_INDICES.map((tick) => {
              const isMajor = tick % 5 === 0;
              const angle = (tick * 6 - 90) * (Math.PI / 180);
              const rOuter = 107;
              const rInner = isMajor ? 100 : 103.5;
              return (
                <line
                  key={tick}
                  x1={DIAL_CENTER + rInner * Math.cos(angle)}
                  y1={DIAL_CENTER + rInner * Math.sin(angle)}
                  x2={DIAL_CENTER + rOuter * Math.cos(angle)}
                  y2={DIAL_CENTER + rOuter * Math.sin(angle)}
                  stroke={
                    isMajor
                      ? "rgba(253, 230, 138, 0.55)"
                      : "rgba(255, 255, 255, 0.14)"
                  }
                  strokeWidth={isMajor ? 1.6 : 0.9}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Inner Obsidian Watch Face */}
            <circle
              cx={DIAL_CENTER}
              cy={DIAL_CENTER}
              r={81}
              fill="url(#pomoFaceFill)"
              stroke="rgba(253,230,138,0.08)"
              strokeWidth="1"
            />

            {/* Base Track Ring */}
            <circle
              cx={DIAL_CENTER}
              cy={DIAL_CENTER}
              r={DIAL_RADIUS}
              fill="none"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="6.5"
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
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeDasharray={DIAL_CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
              transform={`rotate(-90 ${DIAL_CENTER} ${DIAL_CENTER})`}
              className="transition-all duration-700 ease-out"
            />

            {/* Orbiting Luminous Pearl at Arc Tip */}
            {(isRunning || phaseProgress > 0) && (
              <g>
                <circle
                  cx={tipCoords.x}
                  cy={tipCoords.y}
                  r={7.5}
                  fill={
                    isStudyPhase
                      ? "rgba(245, 158, 11, 0.34)"
                      : "rgba(52, 211, 153, 0.34)"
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
            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-semibold bg-white/[0.06] border border-white/10 text-stone-200 mb-1.5">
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

            <p className="text-4xl sm:text-[44px] font-extrabold tracking-wider bg-gradient-to-b from-white via-amber-50 to-amber-200/85 bg-clip-text text-transparent tabular-nums leading-none">
              {mm}:{ss}
            </p>

            <span className="text-[12.5px] font-semibold text-amber-200/90 tabular-nums mt-2">
              {phaseProgressPct}% •{" "}
              {pomoMode === "custom"
                ? `${customStudyMins}m`
                : `${POMODORO_MODE_CONFIG[pomoMode].studyMins}m`}
            </span>
          </div>
        </div>

        {/* Tactile Circular Orb Controls */}
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => switchPomodoroMode(pomoMode)}
            className="h-11 w-11 rounded-full bg-white/[0.06] hover:bg-white/12 border border-white/15 hover:border-amber-400/35 text-stone-300 hover:text-amber-100 flex items-center justify-center transition-all duration-150 active:scale-[0.93]"
            aria-label="Reset timer"
            title="Reset timer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleRunning}
            className={`h-12 px-7 rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 text-xs font-bold flex items-center gap-2 shadow-[0_0_28px_-4px_rgba(245,158,11,0.68)] transition-all duration-150 active:scale-[0.95] ${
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

          <button
            type="button"
            onClick={skipCurrentPhase}
            className="h-11 w-11 rounded-full bg-white/[0.06] hover:bg-amber-500/20 border border-white/15 hover:border-amber-400/40 text-stone-300 hover:text-amber-100 flex items-center justify-center transition-all duration-150 active:scale-[0.93]"
            aria-label={
              isStudyPhase
                ? "Selesaikan fase belajar lebih awal"
                : "Lewati istirahat & tuntaskan sesi"
            }
            title={
              isStudyPhase
                ? "Tugas beres lebih cepat? Selesaikan fase fokus & lanjut istirahat"
                : "Lewati istirahat & langsung tuntaskan +1 sesi"
            }
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Integrated Floating Soundscape Dock Pill (Custom Equalizer Bars!) */}
      <div className="relative z-10 rounded-full bg-black/45 border border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={toggleAmbientSound}
            className={`rounded-full px-3 py-1.5 text-[12.5px] font-semibold flex items-center gap-2 transition-all active:scale-[0.96] ${
              ambientPlaying
                ? "bg-emerald-400/20 border border-emerald-400/50 text-emerald-200"
                : "bg-white/[0.06] border border-white/10 text-stone-200 hover:border-amber-400/35"
            }`}
          >
            {/* Bespoke Animated Soundwave Bars Icon */}
            <span className="inline-flex items-end gap-[2.5px] h-3.5" aria-hidden="true">
              <span
                className={`w-[2.5px] rounded-full transition-all ${
                  ambientPlaying
                    ? "h-2.5 bg-emerald-300 animate-pulse"
                    : "h-1.5 bg-stone-400"
                }`}
              />
              <span
                className={`w-[2.5px] rounded-full transition-all ${
                  ambientPlaying
                    ? "h-3.5 bg-emerald-300 animate-pulse [animation-delay:150ms]"
                    : "h-2.5 bg-stone-400"
                }`}
              />
              <span
                className={`w-[2.5px] rounded-full transition-all ${
                  ambientPlaying
                    ? "h-2 bg-emerald-300 animate-pulse [animation-delay:300ms]"
                    : "h-1.5 bg-stone-400"
                }`}
              />
            </span>
            <span>{ambientPlaying ? "Suara Aktif" : "Suara Latar"}</span>
          </button>

          {AMBIENT_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => changeAmbientPreset(p.id)}
              className={`rounded-full px-2.5 py-1 text-[12px] font-medium border transition-all active:scale-[0.96] ${
                ambientPreset === p.id
                  ? "bg-[#F59E0B]/20 border-[#F59E0B]/55 text-amber-200 font-semibold"
                  : "bg-transparent border-transparent text-stone-400 hover:text-amber-100"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 pr-1 ml-auto">
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={ambientVolume}
            onChange={(e) => setAmbientVolume(Number(e.target.value))}
            aria-label="Volume suara latar"
            className="w-20 accent-[#F59E0B] cursor-pointer"
          />
        </div>
      </div>
    </section>
  );
}
