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
  isMissionCompleted,
} from "@/lib/pomodoro";

const DIAL_SIZE = 248;
const DIAL_CENTER = DIAL_SIZE / 2;
const DIAL_RADIUS = 96;
const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;
const TICK_INDICES = Array.from({ length: 60 }, (_, i) => i);

const AMBIENT_PRESETS = [
  { id: "rain", label: "Hujan" },
  { id: "brown", label: "Fokus" },
  { id: "wind", label: "Angin" },
] as const;

export function PomodoroCard() {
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
  const activeMission = missions.find(
    (m) => m.id === activeMissionId && !isMissionCompleted(m)
  );
  const allMissionsCompleted =
    missions.length > 0 && missions.every((m) => isMissionCompleted(m));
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
    /* Box-Free Breathable Floating Chronograph — Lets the Glowing Cityscape Shine Around the Dial! */
    <section className="relative py-2 sm:py-4 flex flex-col items-center gap-4 sm:gap-5 max-w-xl mx-auto">
      {/* Top Floating Mode Capsule + Chime Orb */}
      <div className="w-full flex items-center justify-center gap-2">
        <div className="grid grid-cols-3 gap-1 rounded-full bg-black/55 border border-white/15 p-1 flex-1 max-w-[320px]">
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
                className={`rounded-full px-2.5 py-1 text-center transition-all duration-150 active:scale-[0.97] ${
                  selected
                    ? opt.id === "bantai"
                      ? "bg-gradient-to-b from-rose-400/30 to-rose-600/20 text-rose-100 font-bold border border-rose-400/45"
                      : "bg-gradient-to-b from-amber-400/30 to-amber-600/20 text-amber-100 font-bold border border-amber-300/45"
                    : "text-stone-300 hover:text-amber-50 font-medium border border-transparent"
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
          className={`h-10 w-10 rounded-full border flex items-center justify-center transition-all active:scale-[0.94] shrink-0 ${
            chimeMuted
              ? "bg-black/55 border-white/15 text-stone-400 hover:text-stone-200"
              : "bg-amber-500/20 border-amber-300/45 text-amber-200 hover:bg-amber-500/30"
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
            <BellOff className="h-4 w-4" />
          ) : (
            <Bell className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Custom Mode Inline Pill Drawer */}
      {pomoMode === "custom" && (
        <form
          onSubmit={handleApplyCustom}
          className="w-full max-w-md rounded-[26px] bg-black/60 border border-amber-300/30 p-3.5 grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
        >
          <div className="sm:col-span-4 space-y-1">
            <label className="text-[11.5px] font-medium text-stone-300 block">
              Belajar (mnt)
            </label>
            <input
              type="number"
              min={1}
              max={180}
              value={customStudyDraft}
              onChange={(e) => setCustomStudyDraft(e.target.value)}
              className="w-full rounded-full bg-black/50 border border-white/15 px-3 py-1.5 text-xs font-bold text-amber-50 tabular-nums focus:outline-none focus:border-[#F59E0B]"
            />
          </div>
          <div className="sm:col-span-4 space-y-1">
            <label className="text-[11.5px] font-medium text-stone-300 block">
              Istirahat (mnt)
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={customBreakDraft}
              onChange={(e) => setCustomBreakDraft(e.target.value)}
              className="w-full rounded-full bg-black/50 border border-white/15 px-3 py-1.5 text-xs font-bold text-amber-50 tabular-nums focus:outline-none focus:border-[#F59E0B]"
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

      {/* Floating Active Mission Pill OR Subtle Setup Guide */}
      <div className="w-full flex justify-center">
        {activeMission && hasSubject ? (
          <div className="inline-flex items-center gap-2 rounded-full bg-black/55 border border-amber-300/35 px-4 py-1.5 max-w-full shadow-[0_8px_24px_-8px_rgba(0,0,0,0.75)]">
            {activeSubject && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold border shrink-0"
                style={{
                  backgroundColor: `${activeSubject.color}24`,
                  borderColor: `${activeSubject.color}55`,
                  color: activeSubject.color,
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: activeSubject.color }}
                />
                <span className="max-w-[95px] truncate">
                  {activeSubject.name}
                </span>
              </span>
            )}
            <strong className="text-xs text-amber-50 truncate max-w-[160px] sm:max-w-[240px]">
              {activeMission.title}
            </strong>
            <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[11.5px] font-bold text-amber-200 tabular-nums shrink-0">
              {activeMission.completedSessions}/{activeMission.targetSessions}
            </span>
          </div>
        ) : allMissionsCompleted && hasSubject ? (
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-300/40 px-4 py-1.5 text-[12px] font-semibold text-emerald-200 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.75)]">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span>Semua misi tuntas! Tambah misi baru untuk lanjut fokus</span>
          </div>
        ) : (
          <div className="rounded-full bg-black/55 border border-amber-300/30 px-4 py-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px]">
            <button
              type="button"
              onClick={() => {
                if (!hasSubject) {
                  window.dispatchEvent(new Event("snaapy:open-add-subject"));
                }
              }}
              className={`inline-flex items-center gap-1 font-semibold ${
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
            <span className="text-stone-500">→</span>
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                hasMission ? "text-emerald-300" : "text-stone-200"
              }`}
            >
              {hasMission ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              ) : (
                <Circle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              )}
              2. Pilih Misi
            </span>
          </div>
        )}
      </div>

      {/* Centerpiece: Floating Translucent Chronograph Dial (Zen Aesthetic!) */}
      <div className="relative h-60 w-60 sm:h-64 sm:w-64 flex items-center justify-center my-0.5">
        {/* Living AMOLED Breathing Halo while Timer Runs */}
        {isRunning && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-full animate-zen-breathe"
            style={{
              background: isStudyPhase
                ? "radial-gradient(circle, rgba(245,158,11,0.34) 0%, rgba(245,158,11,0.08) 54%, rgba(245,158,11,0) 74%)"
                : "radial-gradient(circle, rgba(52,211,153,0.32) 0%, rgba(52,211,153,0.08) 54%, rgba(52,211,153,0) 74%)",
            }}
          />
        )}
        <svg
          className="h-full w-full drop-shadow-[0_18px_36px_rgba(0,0,0,0.72)]"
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
          </defs>

          {/* Translucent Smoky Obsidian Dial Face (Lets City Lights Breathe!) */}
          <circle
            cx={DIAL_CENTER}
            cy={DIAL_CENTER}
            r={116}
            fill="rgba(16, 11, 8, 0.58)"
            stroke={
              isRunning
                ? "rgba(253, 230, 138, 0.45)"
                : "rgba(253, 230, 138, 0.24)"
            }
            strokeWidth="1.2"
          />

          {/* 60 Precision Chronograph Tick Marks */}
          {TICK_INDICES.map((tick) => {
            const isMajor = tick % 5 === 0;
            const angle = (tick * 6 - 90) * (Math.PI / 180);
            const rOuter = 111;
            const rInner = isMajor ? 104 : 107.5;
            return (
              <line
                key={tick}
                x1={DIAL_CENTER + rInner * Math.cos(angle)}
                y1={DIAL_CENTER + rInner * Math.sin(angle)}
                x2={DIAL_CENTER + rOuter * Math.cos(angle)}
                y2={DIAL_CENTER + rOuter * Math.sin(angle)}
                stroke={
                  isMajor
                    ? "rgba(253, 230, 138, 0.62)"
                    : "rgba(255, 255, 255, 0.18)"
                }
                strokeWidth={isMajor ? 1.6 : 0.9}
                strokeLinecap="round"
              />
            );
          })}

          {/* Track Ring */}
          <circle
            cx={DIAL_CENTER}
            cy={DIAL_CENTER}
            r={DIAL_RADIUS}
            fill="none"
            stroke="rgba(255, 255, 255, 0.12)"
            strokeWidth="6.5"
          />

          {/* Glowing Progress Arc */}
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

          {/* Orbiting Pearl */}
          {(isRunning || phaseProgress > 0) && (
            <g>
              <circle
                cx={tipCoords.x}
                cy={tipCoords.y}
                r={7.5}
                fill={
                  isStudyPhase
                    ? "rgba(245, 158, 11, 0.36)"
                    : "rgba(52, 211, 153, 0.36)"
                }
              />
              <circle
                cx={tipCoords.x}
                cy={tipCoords.y}
                r={3.6}
                fill={isStudyPhase ? "#FEF3C7" : "#A7F3D0"}
              />
            </g>
          )}
        </svg>

        {/* Center Crisp Readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-semibold bg-black/45 border border-white/15 text-amber-100 mb-1.5">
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

          <p className="text-[46px] sm:text-[50px] font-extrabold tracking-wider text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] tabular-nums leading-none">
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

      {/* Symmetrical 3-Orb Controls: Reset · Play/Pause · Skip */}
      <div className="flex items-center justify-center gap-3.5">
        <button
          type="button"
          onClick={() => switchPomodoroMode(pomoMode)}
          className="h-11 w-11 rounded-full bg-black/55 hover:bg-black/75 border border-white/20 hover:border-amber-300/45 text-stone-200 hover:text-amber-100 flex items-center justify-center transition-all active:scale-[0.93]"
          aria-label="Reset timer"
          title="Reset timer"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={toggleRunning}
          className={`h-12 px-7 rounded-full bg-gradient-to-b from-amber-300 via-[#F59E0B] to-amber-600 hover:brightness-110 text-stone-950 text-xs font-bold flex items-center gap-2 shadow-[0_0_28px_-4px_rgba(245,158,11,0.72)] transition-all active:scale-[0.95] ${
            !isRunning && !canStartPomodoro ? "opacity-75" : ""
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
          className="h-11 w-11 rounded-full bg-black/55 hover:bg-black/75 border border-white/20 hover:border-amber-300/45 text-stone-200 hover:text-amber-100 flex items-center justify-center transition-all active:scale-[0.93]"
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

      {/* Floating Translucent Soundscape Dock Pill */}
      <div className="w-full max-w-md rounded-full bg-black/55 border border-white/15 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={toggleAmbientSound}
            className={`rounded-full px-3 py-1 text-[12px] font-semibold flex items-center gap-1.5 transition-all active:scale-[0.96] ${
              ambientPlaying
                ? "bg-emerald-400/25 border border-emerald-400/50 text-emerald-200"
                : "bg-white/[0.06] border border-white/10 text-stone-200 hover:border-amber-300/40"
            }`}
          >
            <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
              <span
                className={`w-[2px] rounded-full ${
                  ambientPlaying
                    ? "h-2 bg-emerald-300 animate-pulse"
                    : "h-1 bg-stone-400"
                }`}
              />
              <span
                className={`w-[2px] rounded-full ${
                  ambientPlaying
                    ? "h-3 bg-emerald-300 animate-pulse [animation-delay:150ms]"
                    : "h-2 bg-stone-400"
                }`}
              />
              <span
                className={`w-[2px] rounded-full ${
                  ambientPlaying
                    ? "h-1.5 bg-emerald-300 animate-pulse [animation-delay:300ms]"
                    : "h-1 bg-stone-400"
                }`}
              />
            </span>
            <span>{ambientPlaying ? "ON" : "Suara"}</span>
          </button>

          {AMBIENT_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => changeAmbientPreset(p.id)}
              className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                ambientPreset === p.id
                  ? "bg-amber-500/20 text-amber-200 font-semibold"
                  : "text-stone-300 hover:text-amber-100"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <input
          type="range"
          min={0.05}
          max={1}
          step={0.05}
          value={ambientVolume}
          onChange={(e) => setAmbientVolume(Number(e.target.value))}
          aria-label="Volume suara latar"
          className="w-16 sm:w-20 accent-[#F59E0B] cursor-pointer mr-1"
        />
      </div>
    </section>
  );
}
